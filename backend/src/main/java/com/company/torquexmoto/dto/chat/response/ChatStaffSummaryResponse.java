package com.company.torquexmoto.dto.chat.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatStaffSummaryResponse {
    private long waitingCount;
    private long myActiveCount;
    private long myUnreadCount;
    private long closedCount;
}
