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
public class ChatReadReceiptDto {
    private Long conversationId;
    private String readerRole;
    private Integer readerId;
    private LocalDateTime readAt;
}
