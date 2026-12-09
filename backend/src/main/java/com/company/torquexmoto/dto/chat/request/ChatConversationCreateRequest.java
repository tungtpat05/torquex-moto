package com.company.torquexmoto.dto.chat.request;

import com.company.torquexmoto.entity.common.enums.ChatContextType;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatConversationCreateRequest {
    private ChatContextType contextType;
    private Integer contextId;

    @Size(max = 2000, message = "Initial message must not exceed 2000 characters")
    private String initialMessage;

    private Boolean attachProductCard;
}
