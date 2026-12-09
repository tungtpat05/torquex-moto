package com.company.torquexmoto.dto.livestream.request;

import com.company.torquexmoto.entity.common.enums.LivestreamSourceType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LivestreamSessionCreateRequest {

    @NotBlank(message = "Livestream title must not be blank")
    @Size(min = 3, max = 200, message = "Title must be between 3 and 200 characters")
    private String title;

    @Size(max = 100, message = "Race category must not exceed 100 characters")
    private String raceCategory;

    @Size(max = 1000, message = "Description must not exceed 1000 characters")
    private String description;

    @Size(max = 500, message = "Thumbnail URL must not exceed 500 characters")
    @Pattern(regexp = "^$|^(https?://.+|/images/.+)$", message = "Thumbnail must start with http://, https://, or /images/")
    private String thumbnailUrl;

    @Size(max = 255, message = "Thumbnail public ID must not exceed 255 characters")
    private String thumbnailPublicId;

    @NotNull(message = "Source type is required")
    private LivestreamSourceType sourceType;

    @Size(max = 1000, message = "Source ingest URL must not exceed 1000 characters")
    private String sourceIngestUrl;

    private Map<String, String> sourceHeaders;

    @Size(max = 100, message = "Stream path must not exceed 100 characters")
    @Pattern(regexp = "^$|^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "Stream path must contain lowercase letters, numbers, and hyphens")
    private String streamPath;

    @Size(max = 500, message = "Playback URL must not exceed 500 characters")
    private String playbackUrl;

    @Valid
    private List<LivestreamBackupSourceDto> backupSources;

    private LocalDateTime scheduledAt;
}
