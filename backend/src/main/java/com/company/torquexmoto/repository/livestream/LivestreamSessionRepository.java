package com.company.torquexmoto.repository.livestream;

import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import com.company.torquexmoto.entity.livestream.LivestreamSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LivestreamSessionRepository extends JpaRepository<LivestreamSession, Long> {

    boolean existsByStreamPath(String streamPath);

    boolean existsByStreamPathAndIdNot(String streamPath, Long id);

    Optional<LivestreamSession> findByStreamPath(String streamPath);

    @Query("""
            SELECT s FROM LivestreamSession s
            LEFT JOIN FETCH s.createdBy
            WHERE s.status IN :statuses
            ORDER BY CASE WHEN s.status = 'LIVE' THEN 0 ELSE 1 END,
                     COALESCE(s.startedAt, s.scheduledAt, s.createdAt) DESC
            """)
    List<LivestreamSession> findPublicSessions(@Param("statuses") List<LivestreamStatus> statuses);

    @Query("""
            SELECT s FROM LivestreamSession s
            LEFT JOIN FETCH s.createdBy
            ORDER BY CASE s.status
                         WHEN 'LIVE' THEN 0
                         WHEN 'SCHEDULED' THEN 1
                         ELSE 2
                     END,
                     s.createdAt DESC
            """)
    List<LivestreamSession> findAllForStaff();
}
