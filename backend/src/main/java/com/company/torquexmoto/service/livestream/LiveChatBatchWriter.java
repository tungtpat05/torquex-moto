package com.company.torquexmoto.service.livestream;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

@Slf4j
@Component
@RequiredArgsConstructor
public class LiveChatBatchWriter {

    private static final int BATCH_SIZE = 500;
    private static final String INSERT_SQL =
            "INSERT INTO livestream_chat_message (id, session_id, user_id, content, is_deleted, created_at) " +
            "VALUES (?, ?, ?, ?, 0, ?)";

    private final JdbcTemplate jdbcTemplate;
    private final BlockingQueue<PendingChatMessage> queue = new LinkedBlockingQueue<>(10_000);
    private final AtomicLong idGenerator = new AtomicLong(0);
    private final AtomicBoolean initialized = new AtomicBoolean(false);

    @EventListener(ApplicationReadyEvent.class)
    public void initializeSequence() {
        if (initialized.compareAndSet(false, true)) {
            Long maxId = jdbcTemplate.queryForObject(
                    "SELECT COALESCE(MAX(id), 0) FROM livestream_chat_message",
                    Long.class
            );
            idGenerator.set(maxId != null ? maxId : 0L);
            log.info("Initialized LiveChatBatchWriter ID sequence at {}", idGenerator.get());
        }
    }

    public long nextMessageId() {
        if (!initialized.get()) {
            initializeSequence();
        }
        return idGenerator.incrementAndGet();
    }

    public void enqueue(long id, Long sessionId, Integer userId, String content, LocalDateTime createdAt) {
        PendingChatMessage item = new PendingChatMessage(id, sessionId, userId, content, createdAt);
        if (!queue.offer(item)) {
            flushNow();
            if (!queue.offer(item)) {
                log.warn("Live chat write queue saturated; inserting message {} synchronously", id);
                insertBatch(List.of(item));
            }
        }
    }

    @Scheduled(fixedDelay = 2000)
    public synchronized void flushNow() {
        if (queue.isEmpty()) {
            return;
        }
        List<PendingChatMessage> batch = new ArrayList<>(BATCH_SIZE);
        while (queue.drainTo(batch, BATCH_SIZE) > 0) {
            insertBatch(batch);
            batch.clear();
        }
    }

    @PreDestroy
    public void onShutdown() {
        flushNow();
    }

    private void insertBatch(List<PendingChatMessage> batch) {
        if (batch.isEmpty()) {
            return;
        }
        try {
            jdbcTemplate.batchUpdate(
                    INSERT_SQL,
                    batch,
                    batch.size(),
                    (ps, item) -> {
                        ps.setLong(1, item.id());
                        ps.setLong(2, item.sessionId());
                        ps.setInt(3, item.userId());
                        ps.setString(4, item.content());
                        ps.setTimestamp(5, Timestamp.valueOf(item.createdAt()));
                    }
            );
        } catch (Exception ex) {
            log.error("Failed to batch-insert {} live chat messages", batch.size(), ex);
        }
    }

    public record PendingChatMessage(
            long id,
            Long sessionId,
            Integer userId,
            String content,
            LocalDateTime createdAt
    ) {
    }
}
