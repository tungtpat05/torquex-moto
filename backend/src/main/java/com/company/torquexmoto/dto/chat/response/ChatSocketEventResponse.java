package com.company.torquexmoto.dto.chat.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatSocketEventResponse {
    private String eventType;
    private Long conversationId;
    private LocalDateTime timestamp;
    private Object data;
}
