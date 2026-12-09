package com.company.torquexmoto.dto.livestream.response;

import com.company.torquexmoto.dto.livestream.request.LivestreamBackupSourceDto;
import com.company.torquexmoto.entity.common.enums.LivestreamSourceType;
import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LivestreamStaffResponse {
    private Long id;
    private String title;
    private String raceCategory;
    private String description;
    private String thumbnailUrl;
    private String thumbnailPublicId;
    private LivestreamSourceType sourceType;
    private String sourceIngestUrl;
    private Map<String, String> sourceHeaders;
    private String streamPath;
    private String playbackUrl;
    private List<LivestreamBackupSourceDto> backupSources;
    private LivestreamStatus status;
    private Long pinnedMessageId;
    private LiveChatMessageResponse pinnedMessage;
    private int currentViewers;
    private Integer peakViewers;
    private String createdByName;
    private LocalDateTime scheduledAt;
    private LocalDateTime startedAt;
    private LocalDateTime endedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<LiveChatMessageResponse> recentMessages;
}
