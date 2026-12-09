package com.company.torquexmoto.dto.chat.response;

import com.company.torquexmoto.entity.common.enums.ChatContextType;
import com.company.torquexmoto.entity.common.enums.ConversationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatConversationResponse {
    private Long id;
    private ChatParticipantSummaryDto customer;
    private ChatParticipantSummaryDto assignedStaff;
    private ChatContextType contextType;
    private Integer contextId;
    private ChatContextSnapshotDto contextDetail;
    private ConversationStatus status;
    private LocalDateTime lastMessageAt;
    private String lastMessagePreview;
    private Integer customerUnreadCount;
    private Integer staffUnreadCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
