package com.company.torquexmoto.dto.chat.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatParticipantSummaryDto {
    private Integer id;
    private String fullName;
    private String email;
    private String role;
}
