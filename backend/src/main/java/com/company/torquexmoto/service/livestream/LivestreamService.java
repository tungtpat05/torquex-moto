package com.company.torquexmoto.service.livestream;

import com.company.torquexmoto.dto.livestream.request.LivestreamBackupSourceDto;
import com.company.torquexmoto.dto.livestream.request.LivestreamBanRequest;
import com.company.torquexmoto.dto.livestream.request.LivestreamSessionCreateRequest;
import com.company.torquexmoto.dto.livestream.request.LivestreamSessionUpdateRequest;
import com.company.torquexmoto.dto.livestream.response.LiveChatMessageResponse;
import com.company.torquexmoto.dto.livestream.response.LiveRoomEventResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamBanResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamPublicResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamStaffResponse;
import com.company.torquexmoto.entity.common.enums.LivestreamSourceType;
import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import com.company.torquexmoto.entity.common.enums.Role;
import com.company.torquexmoto.entity.livestream.LivestreamBan;
import com.company.torquexmoto.entity.livestream.LivestreamChatMessage;
import com.company.torquexmoto.entity.livestream.LivestreamSession;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.exception.DuplicateResourceException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.mapper.livestream.LivestreamMapper;
import com.company.torquexmoto.repository.livestream.LivestreamBanRepository;
import com.company.torquexmoto.repository.livestream.LivestreamChatMessageRepository;
import com.company.torquexmoto.repository.livestream.LivestreamSessionRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.service.storage.ImageStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class LivestreamService {

    private static final String LIVESTREAM_TOPIC_PREFIX = "/topic/livestream.";
    private static final int RECENT_MESSAGES_LIMIT = 50;
    private static final Pattern HTTP_OR_HLS_URL_PATTERN = Pattern.compile("^(https?://.+|/hls/.+)$", Pattern.CASE_INSENSITIVE);

    private final LivestreamSessionRepository sessionRepository;
    private final LivestreamChatMessageRepository chatMessageRepository;
    private final LivestreamBanRepository banRepository;
    private final UserRepository userRepository;
    private final LivestreamMapper mapper;
    private final ImageStorageService imageStorageService;
    private final MediaRelayService mediaRelayService;
    private final LiveChatBatchWriter batchWriter;
    private final LiveChatRateLimiter rateLimiter;
    private final ViewerCountTracker viewerCountTracker;
    private final SimpMessagingTemplate messagingTemplate;

    public List<LivestreamPublicResponse> getPublicSessions() {
        List<LivestreamSession> sessions = sessionRepository.findPublicSessions(
                List.of(LivestreamStatus.LIVE, LivestreamStatus.SCHEDULED)
        );
        return sessions.stream()
                .map(s -> mapper.toPublicResponse(s, viewerCountTracker.getCurrentViewers(s.getId()), null, null))
                .toList();
    }

    public LivestreamPublicResponse getPublicSessionDetail(Long id) {
        batchWriter.flushNow();
        LivestreamSession session = getSessionEntity(id);
        List<LiveChatMessageResponse> recent = loadRecentMessages(id);
        LiveChatMessageResponse pinned = resolvePinnedMessage(session, recent);
        return mapper.toPublicResponse(
                session,
                viewerCountTracker.getCurrentViewers(id),
                pinned,
                recent
        );
    }

    public List<LivestreamStaffResponse> getAllForStaff() {
        return sessionRepository.findAllForStaff().stream()
                .map(s -> mapper.toStaffResponse(s, viewerCountTracker.getCurrentViewers(s.getId()), null, null))
                .toList();
    }

    public LivestreamStaffResponse getStaffSessionDetail(Long id) {
        batchWriter.flushNow();
        LivestreamSession session = getSessionEntity(id);
        List<LiveChatMessageResponse> recent = loadRecentMessages(id);
        LiveChatMessageResponse pinned = resolvePinnedMessage(session, recent);
        return mapper.toStaffResponse(
                session,
                viewerCountTracker.getCurrentViewers(id),
                pinned,
                recent
        );
    }

    @Transactional
    public LivestreamStaffResponse createSession(LivestreamSessionCreateRequest request, Principal principal) {
        User staff = requireUser(principal);
        String streamPath = resolveUniqueStreamPath(request.getStreamPath(), request.getTitle());
        validateSourceConfiguration(request.getSourceType(), request.getSourceIngestUrl(), request.getPlaybackUrl());

        String effectivePlaybackUrl = request.getSourceType() == LivestreamSourceType.RELAY_HLS
                ? mediaRelayService.buildPublicHlsUrl(streamPath)
                : trimToNull(request.getPlaybackUrl());

        LivestreamSession session = LivestreamSession.builder()
                .createdBy(staff)
                .title(request.getTitle().trim())
                .raceCategory(trimToNull(request.getRaceCategory()))
                .description(trimToNull(request.getDescription()))
                .thumbnailUrl(trimToNull(request.getThumbnailUrl()))
                .thumbnailPublicId(trimToNull(request.getThumbnailPublicId()))
                .sourceType(request.getSourceType())
                .sourceIngestUrl(trimToNull(request.getSourceIngestUrl()))
                .sourceHeadersJson(mapper.serializeSourceHeaders(request.getSourceHeaders()))
                .streamPath(streamPath)
                .playbackUrl(effectivePlaybackUrl)
                .backupUrlsJson(mapper.serializeBackupSources(request.getBackupSources()))
                .status(LivestreamStatus.SCHEDULED)
                .scheduledAt(request.getScheduledAt())
                .build();

        LivestreamSession saved = sessionRepository.save(session);
        return mapper.toStaffResponse(saved, 0, null, Collections.emptyList());
    }

    @Transactional
    public LivestreamStaffResponse updateSession(Long id, LivestreamSessionUpdateRequest request) {
        LivestreamSession session = getSessionEntity(id);
        validateSourceConfiguration(request.getSourceType(), request.getSourceIngestUrl(), request.getPlaybackUrl());

        String oldThumbPublicId = session.getThumbnailPublicId();
        String newThumbPublicId = trimToNull(request.getThumbnailPublicId());
        if (oldThumbPublicId != null && !oldThumbPublicId.equals(newThumbPublicId)) {
            imageStorageService.delete(oldThumbPublicId);
        }

        LivestreamSourceType previousSourceType = session.getSourceType();
        String previousIngestUrl = session.getSourceIngestUrl();
        String previousHeadersJson = session.getSourceHeadersJson();
        String previousPlaybackUrl = session.getPlaybackUrl();

        String newHeadersJson = mapper.serializeSourceHeaders(request.getSourceHeaders());
        String newBackupJson = mapper.serializeBackupSources(request.getBackupSources());
        String newIngestUrl = trimToNull(request.getSourceIngestUrl());
        String newPlaybackUrl = request.getSourceType() == LivestreamSourceType.RELAY_HLS
                ? mediaRelayService.buildPublicHlsUrl(session.getStreamPath())
                : trimToNull(request.getPlaybackUrl());

        session.setTitle(request.getTitle().trim());
        session.setRaceCategory(trimToNull(request.getRaceCategory()));
        session.setDescription(trimToNull(request.getDescription()));
        session.setThumbnailUrl(trimToNull(request.getThumbnailUrl()));
        session.setThumbnailPublicId(newThumbPublicId);
        session.setSourceType(request.getSourceType());
        session.setSourceIngestUrl(newIngestUrl);
        session.setSourceHeadersJson(newHeadersJson);
        session.setPlaybackUrl(newPlaybackUrl);
        session.setBackupUrlsJson(newBackupJson);
        session.setScheduledAt(request.getScheduledAt());

        LivestreamSession saved = sessionRepository.save(session);

        if (saved.getStatus() == LivestreamStatus.LIVE) {
            boolean relayChanged = previousSourceType != saved.getSourceType()
                    || !Objects.equals(previousIngestUrl, newIngestUrl)
                    || !Objects.equals(previousHeadersJson, newHeadersJson);

            if (relayChanged) {
                if (saved.getSourceType() == LivestreamSourceType.RELAY_HLS) {
                    mediaRelayService.startRelay(saved.getStreamPath(), newIngestUrl, request.getSourceHeaders());
                } else {
                    mediaRelayService.stopRelay(saved.getStreamPath());
                }
            }

            if (!Objects.equals(previousPlaybackUrl, newPlaybackUrl)) {
                Map<String, Object> sourcePayload = new HashMap<>();
                sourcePayload.put("playbackUrl", saved.getPlaybackUrl());
                broadcastRoomEvent(saved.getId(), "STREAM_SOURCE_UPDATED", sourcePayload);
            }
        }

        return getStaffSessionDetail(saved.getId());
    }

    @Transactional
    public LivestreamStaffResponse switchToBackupSource(Long id, int sourceIndex) {
        LivestreamSession session = getSessionEntity(id);
        List<LivestreamBackupSourceDto> backups = mapper.parseBackupSources(session.getBackupUrlsJson());
        if (sourceIndex < 0 || sourceIndex >= backups.size()) {
            throw new IllegalArgumentException("Invalid backup video source index");
        }

        LivestreamBackupSourceDto target = backups.get(sourceIndex);
        String targetUrl = trimToNull(target.getUrl());
        if (targetUrl == null) {
            throw new IllegalArgumentException("Selected backup video source URL is empty");
        }

        if (session.getSourceType() == LivestreamSourceType.RELAY_HLS) {
            session.setSourceIngestUrl(targetUrl);
            String relayPlayback = mediaRelayService.buildPublicHlsUrl(session.getStreamPath());
            session.setPlaybackUrl(relayPlayback);
            LivestreamSession saved = sessionRepository.save(session);
            if (saved.getStatus() == LivestreamStatus.LIVE) {
                mediaRelayService.startRelay(
                        saved.getStreamPath(),
                        targetUrl,
                        mapper.parseSourceHeaders(saved.getSourceHeadersJson())
                );
            }
            return getStaffSessionDetail(saved.getId());
        }

        session.setPlaybackUrl(targetUrl);
        LivestreamSession saved = sessionRepository.save(session);
        if (saved.getStatus() == LivestreamStatus.LIVE) {
            Map<String, Object> sourcePayload = new HashMap<>();
            sourcePayload.put("playbackUrl", saved.getPlaybackUrl());
            broadcastRoomEvent(saved.getId(), "STREAM_SOURCE_UPDATED", sourcePayload);
        }
        return getStaffSessionDetail(saved.getId());
    }

    @Transactional
    public LivestreamStaffResponse startSession(Long id) {
        LivestreamSession session = getSessionEntity(id);
        if (session.getStatus() == LivestreamStatus.ENDED) {
            throw new IllegalArgumentException("Ended livestream sessions cannot be restarted. Create or duplicate a new session.");
        }

        if (session.getSourceType() == LivestreamSourceType.RELAY_HLS) {
            mediaRelayService.startRelay(
                    session.getStreamPath(),
                    session.getSourceIngestUrl(),
                    mapper.parseSourceHeaders(session.getSourceHeadersJson())
            );
            session.setPlaybackUrl(mediaRelayService.buildPublicHlsUrl(session.getStreamPath()));
        }

        if (session.getStatus() != LivestreamStatus.LIVE) {
            session.setStatus(LivestreamStatus.LIVE);
            if (session.getStartedAt() == null) {
                session.setStartedAt(LocalDateTime.now());
            }
        }

        LivestreamSession saved = sessionRepository.save(session);
        broadcastRoomEvent(saved.getId(), "STREAM_STATUS_CHANGED", Map.of("status", saved.getStatus().name()));
        return getStaffSessionDetail(saved.getId());
    }

    @Transactional
    public LivestreamStaffResponse endSession(Long id) {
        LivestreamSession session = getSessionEntity(id);
        if (session.getSourceType() == LivestreamSourceType.RELAY_HLS) {
            mediaRelayService.stopRelay(session.getStreamPath());
        }
        session.setStatus(LivestreamStatus.ENDED);
        session.setEndedAt(LocalDateTime.now());
        LivestreamSession saved = sessionRepository.save(session);

        broadcastRoomEvent(saved.getId(), "STREAM_STATUS_CHANGED", Map.of("status", saved.getStatus().name()));
        return getStaffSessionDetail(saved.getId());
    }

    @Transactional
    public void deleteSession(Long id) {
        LivestreamSession session = getSessionEntity(id);
        if (session.getStatus() == LivestreamStatus.LIVE) {
            throw new IllegalArgumentException("End the live session before deleting it");
        }
        if (session.getSourceType() == LivestreamSourceType.RELAY_HLS) {
            mediaRelayService.stopRelay(session.getStreamPath());
        }
        if (session.getThumbnailPublicId() != null && !session.getThumbnailPublicId().isBlank()) {
            imageStorageService.delete(session.getThumbnailPublicId());
        }
        sessionRepository.delete(session);
    }

    public MediaRelayService.RelayStatus getRelayStatus(Long id) {
        LivestreamSession session = getSessionEntity(id);
        if (session.getSourceType() != LivestreamSourceType.RELAY_HLS) {
            return MediaRelayService.RelayStatus.builder()
                    .online(session.getStatus() == LivestreamStatus.LIVE)
                    .ready(session.getStatus() == LivestreamStatus.LIVE)
                    .tracks("DIRECT_HLS")
                    .build();
        }
        return mediaRelayService.getRelayStatus(session.getStreamPath());
    }

    @Transactional
    public LivestreamStaffResponse togglePinMessage(Long sessionId, Long messageId) {
        batchWriter.flushNow();
        LivestreamSession session = getSessionEntity(sessionId);

        if (Objects.equals(session.getPinnedMessageId(), messageId)) {
            session.setPinnedMessageId(null);
            sessionRepository.save(session);
            broadcastRoomEvent(sessionId, "UNPIN_MESSAGE", Map.of("messageId", messageId));
            return getStaffSessionDetail(sessionId);
        }

        LivestreamChatMessage message = chatMessageRepository.findActiveByIdAndSessionId(messageId, sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("LivestreamChatMessage", "id", messageId));

        session.setPinnedMessageId(message.getId());
        sessionRepository.save(session);

        LiveChatMessageResponse dto = mapper.toChatMessageResponse(message);
        broadcastRoomEvent(sessionId, "PIN_MESSAGE", dto);
        return getStaffSessionDetail(sessionId);
    }

    @Transactional
    public void deleteMessage(Long sessionId, Long messageId, Principal principal) {
        batchWriter.flushNow();
        User moderator = requireUser(principal);
        LivestreamSession session = getSessionEntity(sessionId);
        LivestreamChatMessage message = chatMessageRepository.findActiveByIdAndSessionId(messageId, sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("LivestreamChatMessage", "id", messageId));

        message.setIsDeleted(true);
        message.setDeletedBy(moderator);
        chatMessageRepository.save(message);

        if (Objects.equals(session.getPinnedMessageId(), messageId)) {
            session.setPinnedMessageId(null);
            sessionRepository.save(session);
            broadcastRoomEvent(sessionId, "UNPIN_MESSAGE", Map.of("messageId", messageId));
        }

        broadcastRoomEvent(sessionId, "MESSAGE_DELETED", Map.of("messageId", messageId));
    }

    public List<LivestreamBanResponse> getBans(Long sessionId) {
        getSessionEntity(sessionId);
        return banRepository.findAllBySessionId(sessionId).stream()
                .map(mapper::toBanResponse)
                .toList();
    }

    @Transactional
    public LivestreamBanResponse banUser(Long sessionId, LivestreamBanRequest request, Principal principal) {
        User moderator = requireUser(principal);
        LivestreamSession session = getSessionEntity(sessionId);
        User target = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", request.getUserId()));

        if (target.getRole() == Role.STAFF || target.getRole() == Role.ADMIN) {
            throw new IllegalArgumentException("Staff and Admin accounts cannot be banned from live chat");
        }

        LocalDateTime expiresAt = request.getDurationMinutes() != null
                ? LocalDateTime.now().plusMinutes(request.getDurationMinutes())
                : null;

        LivestreamBan ban = banRepository.findBySessionIdAndUserId(sessionId, target.getId())
                .orElseGet(() -> LivestreamBan.builder()
                        .session(session)
                        .user(target)
                        .build());
        ban.setBannedBy(moderator);
        ban.setReason(trimToNull(request.getReason()));
        ban.setExpiresAt(expiresAt);

        LivestreamBan saved = banRepository.save(ban);
        return mapper.toBanResponse(saved);
    }

    @Transactional
    public void unbanUser(Long sessionId, Integer userId) {
        LivestreamBan ban = banRepository.findBySessionIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("LivestreamBan", "userId", userId));
        banRepository.delete(ban);
    }

    public LiveChatMessageResponse processIncomingChat(Long sessionId, String rawContent, Principal principal) {
        User sender = requireUser(principal);
        if (!sender.isEnabled()) {
            throw new AccessDeniedException("Your account is disabled");
        }

        String content = rawContent == null ? "" : rawContent.trim();
        if (content.isEmpty() || content.length() > 500) {
            throw new IllegalArgumentException("Chat message must be between 1 and 500 characters");
        }

        LivestreamSession session = getSessionEntity(sessionId);
        if (session.getStatus() != LivestreamStatus.LIVE) {
            throw new IllegalArgumentException("Live chat is only open while the stream is LIVE");
        }

        if (banRepository.isUserBanned(sessionId, sender.getId(), LocalDateTime.now())) {
            throw new AccessDeniedException("You are banned from chatting in this livestream");
        }

        if (!rateLimiter.tryAcquire(sessionId, sender.getId())) {
            throw new IllegalArgumentException("You are sending messages too quickly. Please wait 2 seconds.");
        }

        long messageId = batchWriter.nextMessageId();
        LocalDateTime now = LocalDateTime.now();

        LiveChatMessageResponse dto = LiveChatMessageResponse.builder()
                .id(messageId)
                .sessionId(sessionId)
                .userId(sender.getId())
                .senderName(sender.getFullName())
                .senderRole(sender.getRole().name())
                .content(content)
                .createdAt(now)
                .build();

        broadcastRoomEvent(sessionId, "CHAT_MESSAGE", dto);
        batchWriter.enqueue(messageId, sessionId, sender.getId(), content, now);
        return dto;
    }

    private void broadcastRoomEvent(Long sessionId, String eventType, Object data) {
        messagingTemplate.convertAndSend(
                LIVESTREAM_TOPIC_PREFIX + sessionId,
                LiveRoomEventResponse.builder()
                        .eventType(eventType)
                        .sessionId(sessionId)
                        .timestamp(LocalDateTime.now())
                        .data(data)
                        .build()
        );
    }

    private List<LiveChatMessageResponse> loadRecentMessages(Long sessionId) {
        List<LivestreamChatMessage> desc = new ArrayList<>(
                chatMessageRepository.findRecentBySessionId(sessionId, PageRequest.of(0, RECENT_MESSAGES_LIMIT))
        );
        Collections.reverse(desc);
        return desc.stream().map(mapper::toChatMessageResponse).toList();
    }

    private LiveChatMessageResponse resolvePinnedMessage(LivestreamSession session, List<LiveChatMessageResponse> recent) {
        Long pinnedId = session.getPinnedMessageId();
        if (pinnedId == null) {
            return null;
        }
        return recent.stream()
                .filter(m -> Objects.equals(m.getId(), pinnedId))
                .findFirst()
                .orElseGet(() -> chatMessageRepository.findActiveByIdAndSessionId(pinnedId, session.getId())
                        .map(mapper::toChatMessageResponse)
                        .orElse(null));
    }

    private LivestreamSession getSessionEntity(Long id) {
        return sessionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("LivestreamSession", "id", id));
    }

    private User requireUser(Principal principal) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));
    }

    private void validateSourceConfiguration(LivestreamSourceType sourceType, String sourceIngestUrl, String playbackUrl) {
        if (sourceType == LivestreamSourceType.DIRECT_HLS) {
            String trimmedPlayback = trimToNull(playbackUrl);
            if (trimmedPlayback == null || !HTTP_OR_HLS_URL_PATTERN.matcher(trimmedPlayback).matches()) {
                throw new IllegalArgumentException("Playback HLS URL (.m3u8) is required for DIRECT_HLS mode");
            }
        } else if (sourceType == LivestreamSourceType.RELAY_HLS) {
            String trimmedIngest = trimToNull(sourceIngestUrl);
            if (trimmedIngest == null) {
                throw new IllegalArgumentException("Source ingest URL is required for RELAY_HLS mode");
            }
        }
    }

    private String resolveUniqueStreamPath(String requestedPath, String title) {
        String trimmed = trimToNull(requestedPath);
        if (trimmed != null) {
            if (sessionRepository.existsByStreamPath(trimmed)) {
                throw new DuplicateResourceException("LivestreamSession", "streamPath", trimmed);
            }
            return trimmed;
        }

        String baseSlug = slugify(title);
        if (baseSlug.isEmpty()) {
            baseSlug = "race-stream";
        }
        if (baseSlug.length() > 80) {
            baseSlug = baseSlug.substring(0, 80);
        }

        String candidate = baseSlug;
        int counter = 1;
        while (sessionRepository.existsByStreamPath(candidate)) {
            candidate = baseSlug + "-" + (++counter);
        }
        return candidate;
    }

    private String slugify(String input) {
        if (input == null) return "";
        String normalized = input.replace("đ", "d").replace("Đ", "D");
        normalized = Normalizer.normalize(normalized, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", "")
                .trim()
                .replaceAll("[\\s-]+", "-")
                .replaceAll("^-+|-+$", "");
        return normalized;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
