package com.company.torquexmoto.dto.chat.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatReadRequest {

    @NotNull(message = "Conversation ID is required")
    private Long conversationId;
}
