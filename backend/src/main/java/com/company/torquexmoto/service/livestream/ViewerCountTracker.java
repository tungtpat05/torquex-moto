package com.company.torquexmoto.service.livestream;

import com.company.torquexmoto.dto.livestream.response.LiveRoomEventResponse;
import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import com.company.torquexmoto.repository.livestream.LivestreamSessionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import org.springframework.web.socket.messaging.SessionUnsubscribeEvent;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
@RequiredArgsConstructor
public class ViewerCountTracker {

    private static final String LIVESTREAM_TOPIC_PREFIX = "/topic/livestream.";

    private final SimpMessagingTemplate messagingTemplate;
    private final LivestreamSessionRepository sessionRepository;
    private final TaskScheduler taskScheduler;
    private final TransactionTemplate transactionTemplate;

    // sessionId -> set of WebSocket sessionIds subscribed
    private final ConcurrentHashMap<Long, Set<String>> roomViewers = new ConcurrentHashMap<>();
    // wsSessionId -> (subscriptionId -> room sessionId)
    private final ConcurrentHashMap<String, Map<String, Long>> wsSubscriptions = new ConcurrentHashMap<>();
    // Last broadcasted count per room to avoid redundant chatter
    private final ConcurrentHashMap<Long, Integer> lastBroadcastedCount = new ConcurrentHashMap<>();

    @EventListener
    public void handleSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String destination = accessor.getDestination();
        String wsSessionId = accessor.getSessionId();
        String subId = accessor.getSubscriptionId();

        if (destination == null || wsSessionId == null || subId == null || !destination.startsWith(LIVESTREAM_TOPIC_PREFIX)) {
            return;
        }

        Long liveSessionId = parseSessionId(destination);
        if (liveSessionId == null) {
            return;
        }

        roomViewers.computeIfAbsent(liveSessionId, k -> ConcurrentHashMap.newKeySet()).add(wsSessionId);
        wsSubscriptions.computeIfAbsent(wsSessionId, k -> new ConcurrentHashMap<>()).put(subId, liveSessionId);

        // Schedule a quick count sync so newly joined viewers see accurate count without waiting 5s
        lastBroadcastedCount.remove(liveSessionId);
        taskScheduler.schedule(
                () -> syncRoomViewerCount(liveSessionId, true),
                Instant.now().plusMillis(250)
        );
    }

    @EventListener
    public void handleUnsubscribe(SessionUnsubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String wsSessionId = accessor.getSessionId();
        String subId = accessor.getSubscriptionId();
        if (wsSessionId == null || subId == null) {
            return;
        }

        Map<String, Long> subs = wsSubscriptions.get(wsSessionId);
        if (subs == null) {
            return;
        }

        Long liveSessionId = subs.remove(subId);
        if (liveSessionId != null && !subs.containsValue(liveSessionId)) {
            removeViewerFromRoom(liveSessionId, wsSessionId);
        }
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        String wsSessionId = event.getSessionId();
        if (wsSessionId == null) {
            return;
        }

        Map<String, Long> subs = wsSubscriptions.remove(wsSessionId);
        if (subs != null) {
            subs.values().stream().distinct().forEach(liveSessionId -> removeViewerFromRoom(liveSessionId, wsSessionId));
        }
    }

    public int getCurrentViewers(Long sessionId) {
        Set<String> viewers = roomViewers.get(sessionId);
        return viewers != null ? viewers.size() : 0;
    }

    @Scheduled(fixedDelay = 5000)
    public void broadcastViewerCounts() {
        for (Long sessionId : roomViewers.keySet()) {
            syncRoomViewerCount(sessionId, false);
        }
    }

    private void syncRoomViewerCount(Long sessionId, boolean forceBroadcast) {
        int currentCount = getCurrentViewers(sessionId);
        Integer previousCount = lastBroadcastedCount.get(sessionId);

        updatePeakIfLive(sessionId, currentCount);

        if (!forceBroadcast && previousCount != null && previousCount == currentCount) {
            return;
        }

        if (currentCount == 0) {
            lastBroadcastedCount.remove(sessionId);
        } else {
            lastBroadcastedCount.put(sessionId, currentCount);
        }

        messagingTemplate.convertAndSend(
                LIVESTREAM_TOPIC_PREFIX + sessionId,
                LiveRoomEventResponse.<Map<String, Integer>>builder()
                        .eventType("VIEWER_COUNT")
                        .sessionId(sessionId)
                        .timestamp(LocalDateTime.now())
                        .data(Map.of("count", currentCount))
                        .build()
        );
    }

    private void updatePeakIfLive(Long sessionId, int currentCount) {
        if (currentCount <= 0) {
            return;
        }
        try {
            transactionTemplate.executeWithoutResult(status ->
                    sessionRepository.findById(sessionId).ifPresent(session -> {
                        int existingPeak = session.getPeakViewers() == null ? 0 : session.getPeakViewers();
                        if (session.getStatus() == LivestreamStatus.LIVE && currentCount > existingPeak) {
                            session.setPeakViewers(currentCount);
                            sessionRepository.save(session);
                        }
                    })
            );
        } catch (Exception ex) {
            log.warn("Unable to update peak viewers for session {}: {}", sessionId, ex.getMessage());
        }
    }

    private void removeViewerFromRoom(Long liveSessionId, String wsSessionId) {
        Set<String> viewers = roomViewers.get(liveSessionId);
        if (viewers != null) {
            viewers.remove(wsSessionId);
            if (viewers.isEmpty()) {
                roomViewers.remove(liveSessionId, viewers);
                lastBroadcastedCount.remove(liveSessionId);
            }
        }
    }

    private Long parseSessionId(String destination) {
        String suffix = destination.substring(LIVESTREAM_TOPIC_PREFIX.length());
        try {
            return Long.parseLong(suffix);
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
