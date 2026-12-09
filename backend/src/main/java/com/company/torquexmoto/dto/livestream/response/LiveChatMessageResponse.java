package com.company.torquexmoto.dto.livestream.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveChatMessageResponse {
    private Long id;
    private Long sessionId;
    private Integer userId;
    private String senderName;
    private String senderRole;
    private String content;
    private LocalDateTime createdAt;
}
