package com.company.torquexmoto.repository.livestream;

import com.company.torquexmoto.entity.livestream.LivestreamChatMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LivestreamChatMessageRepository extends JpaRepository<LivestreamChatMessage, Long> {

    @Query("""
            SELECT m FROM LivestreamChatMessage m
            JOIN FETCH m.user
            WHERE m.session.id = :sessionId AND m.isDeleted = false
            ORDER BY m.createdAt DESC, m.id DESC
            """)
    List<LivestreamChatMessage> findRecentBySessionId(@Param("sessionId") Long sessionId, Pageable pageable);

    @Query("""
            SELECT m FROM LivestreamChatMessage m
            JOIN FETCH m.user
            WHERE m.id = :id AND m.session.id = :sessionId AND m.isDeleted = false
            """)
    Optional<LivestreamChatMessage> findActiveByIdAndSessionId(@Param("id") Long id, @Param("sessionId") Long sessionId);
}
