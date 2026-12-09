package com.company.torquexmoto.mapper.livestream;

import com.company.torquexmoto.dto.livestream.request.LivestreamBackupSourceDto;
import com.company.torquexmoto.dto.livestream.response.LiveChatMessageResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamBanResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamPublicResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamStaffResponse;
import com.company.torquexmoto.entity.livestream.LivestreamBan;
import com.company.torquexmoto.entity.livestream.LivestreamChatMessage;
import com.company.torquexmoto.entity.livestream.LivestreamSession;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class LivestreamMapper {

    private final ObjectMapper objectMapper;

    public LivestreamPublicResponse toPublicResponse(
            LivestreamSession session,
            int currentViewers,
            LiveChatMessageResponse pinnedMessage,
            List<LiveChatMessageResponse> recentMessages
    ) {
        return LivestreamPublicResponse.builder()
                .id(session.getId())
                .title(session.getTitle())
                .raceCategory(session.getRaceCategory())
                .description(session.getDescription())
                .thumbnailUrl(session.getThumbnailUrl())
                .playbackUrl(session.getPlaybackUrl())
                .status(session.getStatus())
                .pinnedMessageId(session.getPinnedMessageId())
                .pinnedMessage(pinnedMessage)
                .currentViewers(currentViewers)
                .peakViewers(session.getPeakViewers())
                .scheduledAt(session.getScheduledAt())
                .startedAt(session.getStartedAt())
                .endedAt(session.getEndedAt())
                .createdAt(session.getCreatedAt())
                .recentMessages(recentMessages)
                .build();
    }

    public LivestreamStaffResponse toStaffResponse(
            LivestreamSession session,
            int currentViewers,
            LiveChatMessageResponse pinnedMessage,
            List<LiveChatMessageResponse> recentMessages
    ) {
        return LivestreamStaffResponse.builder()
                .id(session.getId())
                .title(session.getTitle())
                .raceCategory(session.getRaceCategory())
                .description(session.getDescription())
                .thumbnailUrl(session.getThumbnailUrl())
                .thumbnailPublicId(session.getThumbnailPublicId())
                .sourceType(session.getSourceType())
                .sourceIngestUrl(session.getSourceIngestUrl())
                .sourceHeaders(parseSourceHeaders(session.getSourceHeadersJson()))
                .streamPath(session.getStreamPath())
                .playbackUrl(session.getPlaybackUrl())
                .backupSources(parseBackupSources(session.getBackupUrlsJson()))
                .status(session.getStatus())
                .pinnedMessageId(session.getPinnedMessageId())
                .pinnedMessage(pinnedMessage)
                .currentViewers(currentViewers)
                .peakViewers(session.getPeakViewers())
                .createdByName(session.getCreatedBy() != null ? session.getCreatedBy().getFullName() : null)
                .scheduledAt(session.getScheduledAt())
                .startedAt(session.getStartedAt())
                .endedAt(session.getEndedAt())
                .createdAt(session.getCreatedAt())
                .updatedAt(session.getUpdatedAt())
                .recentMessages(recentMessages)
                .build();
    }

    public LiveChatMessageResponse toChatMessageResponse(LivestreamChatMessage message) {
        return LiveChatMessageResponse.builder()
                .id(message.getId())
                .sessionId(message.getSession().getId())
                .userId(message.getUser().getId())
                .senderName(message.getUser().getFullName())
                .senderRole(message.getUser().getRole().name())
                .content(message.getContent())
                .createdAt(message.getCreatedAt())
                .build();
    }

    public LivestreamBanResponse toBanResponse(LivestreamBan ban) {
        return LivestreamBanResponse.builder()
                .id(ban.getId())
                .userId(ban.getUser().getId())
                .userName(ban.getUser().getFullName())
                .userEmail(ban.getUser().getEmail())
                .bannedByName(ban.getBannedBy().getFullName())
                .reason(ban.getReason())
                .expiresAt(ban.getExpiresAt())
                .createdAt(ban.getCreatedAt())
                .build();
    }

    public String serializeBackupSources(List<LivestreamBackupSourceDto> sources) {
        if (sources == null || sources.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(sources);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Invalid backup sources payload");
        }
    }

    public List<LivestreamBackupSourceDto> parseBackupSources(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return Collections.emptyList();
        }
    }

    public String serializeSourceHeaders(Map<String, String> headers) {
        if (headers == null || headers.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(headers);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Invalid source headers payload");
        }
    }

    public Map<String, String> parseSourceHeaders(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return Collections.emptyMap();
        }
    }
}
