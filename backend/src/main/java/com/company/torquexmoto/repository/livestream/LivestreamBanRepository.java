package com.company.torquexmoto.repository.livestream;

import com.company.torquexmoto.entity.livestream.LivestreamBan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface LivestreamBanRepository extends JpaRepository<LivestreamBan, Long> {

    Optional<LivestreamBan> findBySessionIdAndUserId(Long sessionId, Integer userId);

    @Query("""
            SELECT COUNT(b) > 0 FROM LivestreamBan b
            WHERE b.session.id = :sessionId
              AND b.user.id = :userId
              AND (b.expiresAt IS NULL OR b.expiresAt > :now)
            """)
    boolean isUserBanned(@Param("sessionId") Long sessionId, @Param("userId") Integer userId, @Param("now") LocalDateTime now);

    @Query("""
            SELECT b FROM LivestreamBan b
            JOIN FETCH b.user
            JOIN FETCH b.bannedBy
            WHERE b.session.id = :sessionId
            ORDER BY b.createdAt DESC
            """)
    List<LivestreamBan> findAllBySessionId(@Param("sessionId") Long sessionId);
}
