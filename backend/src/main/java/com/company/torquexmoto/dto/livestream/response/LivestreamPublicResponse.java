package com.company.torquexmoto.dto.livestream.response;

import com.company.torquexmoto.entity.common.enums.LivestreamStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LivestreamPublicResponse {
    private Long id;
    private String title;
    private String raceCategory;
    private String description;
    private String thumbnailUrl;
    private String playbackUrl;
    private LivestreamStatus status;
    private Long pinnedMessageId;
    private LiveChatMessageResponse pinnedMessage;
    private int currentViewers;
    private Integer peakViewers;
    private LocalDateTime scheduledAt;
    private LocalDateTime startedAt;
    private LocalDateTime endedAt;
    private LocalDateTime createdAt;
    private List<LiveChatMessageResponse> recentMessages;
}
