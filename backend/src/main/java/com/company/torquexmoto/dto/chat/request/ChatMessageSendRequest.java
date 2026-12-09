package com.company.torquexmoto.dto.chat.request;

import com.company.torquexmoto.entity.common.enums.ChatMessageType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageSendRequest {

    @NotNull(message = "Conversation ID is required")
    private Long conversationId;

    @NotNull(message = "Message type is required")
    private ChatMessageType messageType;

    @Size(max = 2000, message = "Message content must not exceed 2000 characters")
    private String content;

    @Size(max = 500, message = "Attachment URL must not exceed 500 characters")
    private String attachmentUrl;

    @Size(max = 255, message = "Attachment public ID must not exceed 255 characters")
    private String attachmentPublicId;

    private Integer productId;
}
