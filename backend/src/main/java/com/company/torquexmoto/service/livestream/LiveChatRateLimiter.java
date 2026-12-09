package com.company.torquexmoto.service.livestream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class LiveChatRateLimiter {

    private final long cooldownMillis;
    private final ConcurrentHashMap<String, Long> lastSentMap = new ConcurrentHashMap<>();

    public LiveChatRateLimiter(
            @Value("${livestream.chat.rate-limit-ms:2000}") long cooldownMillis
    ) {
        this.cooldownMillis = cooldownMillis;
    }

    public boolean tryAcquire(Long sessionId, Integer userId) {
        String key = sessionId + ":" + userId;
        long now = System.currentTimeMillis();
        AtomicBoolean allowed = new AtomicBoolean(false);

        lastSentMap.compute(key, (k, previous) -> {
            if (previous == null || (now - previous) >= cooldownMillis) {
                allowed.set(true);
                return now;
            }
            return previous;
        });

        return allowed.get();
    }

    @Scheduled(fixedDelay = 60_000)
    public void cleanupExpired() {
        long cutoff = System.currentTimeMillis() - Math.max(cooldownMillis * 5, 60_000L);
        lastSentMap.entrySet().removeIf(entry -> entry.getValue() < cutoff);
    }
}
