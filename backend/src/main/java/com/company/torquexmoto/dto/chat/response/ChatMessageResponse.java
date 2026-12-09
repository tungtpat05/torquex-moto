package com.company.torquexmoto.dto.chat.response;

import com.company.torquexmoto.entity.common.enums.ChatMessageType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageResponse {
    private Long id;
    private Long conversationId;
    private Integer senderId;
    private String senderName;
    private String senderRole;
    private ChatMessageType messageType;
    private String content;
    private String attachmentUrl;
    private String attachmentPublicId;
    private ProductCardSnapshotDto productSnapshot;
    private Boolean isRead;
    private LocalDateTime createdAt;
}
