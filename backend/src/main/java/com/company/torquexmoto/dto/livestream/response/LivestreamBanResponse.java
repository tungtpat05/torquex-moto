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
public class LivestreamBanResponse {
    private Long id;
    private Integer userId;
    private String userName;
    private String userEmail;
    private String bannedByName;
    private String reason;
    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;
}
