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
public class LiveRoomEventResponse<T> {
    private String eventType;
    private Long sessionId;
    private LocalDateTime timestamp;
    private T data;
}
