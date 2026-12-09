package com.company.torquexmoto.dto.livestream.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LivestreamBanRequest {

    @NotNull(message = "Target user ID is required")
    private Integer userId;

    @Size(max = 255, message = "Ban reason must not exceed 255 characters")
    private String reason;

    @Min(value = 1, message = "Ban duration must be at least 1 minute")
    private Integer durationMinutes;
}
