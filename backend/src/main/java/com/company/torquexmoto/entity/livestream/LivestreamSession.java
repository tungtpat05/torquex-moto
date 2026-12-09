package com.company.torquexmoto.entity.livestream;

import com.company.torquexmoto.entity.common.enums.LivestreamSourceType;
import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import com.company.torquexmoto.entity.user.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "livestream_session")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LivestreamSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "race_category", length = 100)
    private String raceCategory;

    @Column(length = 1000)
    private String description;

    @Column(name = "thumbnail_url", length = 500)
    private String thumbnailUrl;

    @Column(name = "thumbnail_public_id", length = 255)
    private String thumbnailPublicId;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 20)
    private LivestreamSourceType sourceType = LivestreamSourceType.DIRECT_HLS;

    @Column(name = "source_ingest_url", length = 1000)
    private String sourceIngestUrl;

    @Column(name = "source_headers_json", length = 1000)
    private String sourceHeadersJson;

    @Column(name = "stream_path", nullable = false, unique = true, length = 100)
    private String streamPath;

    @Column(name = "playback_url", length = 500)
    private String playbackUrl;

    @Column(name = "backup_urls_json", columnDefinition = "NVARCHAR(MAX)")
    private String backupUrlsJson;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LivestreamStatus status = LivestreamStatus.SCHEDULED;

    @Column(name = "pinned_message_id")
    private Long pinnedMessageId;

    @Builder.Default
    @Column(name = "peak_viewers", nullable = false)
    private Integer peakViewers = 0;

    @Column(name = "scheduled_at")
    private LocalDateTime scheduledAt;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
