package com.company.torquexmoto.dto.livestream.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LivestreamBackupSourceDto {

    @NotBlank(message = "Source label must not be blank")
    @Size(max = 60, message = "Source label must not exceed 60 characters")
    private String label;

    @NotBlank(message = "Backup video source URL must not be blank")
    @Size(max = 1000, message = "Backup video source URL must not exceed 1000 characters")
    @Pattern(
            regexp = "^((https?|rtsps?|rtmps?|srt)://.+|/hls/.+)$",
            message = "Source URL must start with http://, https://, rtsp://, rtmp://, srt://, or /hls/"
    )
    private String url;
}
