package com.company.torquexmoto.service.livestream;

import lombok.Builder;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

@Slf4j
@Service
public class MediaRelayService {

    private static final Pattern STREAM_PATH_PATTERN = Pattern.compile("^[a-z0-9]+(?:-[a-z0-9]+)*$");
    private static final Pattern HEADER_NAME_PATTERN = Pattern.compile("^[A-Za-z0-9-]+$");
    private static final Pattern ALLOWED_SCHEME_PATTERN = Pattern.compile("^(https?|rtsps?|rtmps?|srt)://.+", Pattern.CASE_INSENSITIVE);

    private final RestClient restClient;
    private final String hlsPublicBaseUrl;
    private final String rtspIngestBaseUrl;

    public MediaRelayService(
            @Value("${media.mediamtx.api-url:http://localhost:9997}") String apiUrl,
            @Value("${media.mediamtx.hls-public-base-url:/hls}") String hlsPublicBaseUrl,
            @Value("${media.mediamtx.rtsp-ingest-base-url:rtsp://127.0.0.1:8554}") String rtspIngestBaseUrl
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(trimTrailingSlash(apiUrl))
                .build();
        this.hlsPublicBaseUrl = trimTrailingSlash(hlsPublicBaseUrl);
        this.rtspIngestBaseUrl = trimTrailingSlash(rtspIngestBaseUrl);
    }

    public String buildPublicHlsUrl(String streamPath) {
        validateStreamPath(streamPath);
        return hlsPublicBaseUrl + "/" + streamPath + "/index.m3u8";
    }

    public void startRelay(String streamPath, String sourceIngestUrl, Map<String, String> sourceHeaders) {
        validateStreamPath(streamPath);
        validateSourceUrl(sourceIngestUrl);

        // Remove stale config first so update + restart works idempotently
        stopRelay(streamPath);

        Map<String, Object> pathConfig = new HashMap<>();
        if (sourceHeaders == null || sourceHeaders.isEmpty()) {
            pathConfig.put("source", sourceIngestUrl.trim());
            pathConfig.put("sourceOnDemand", false);
        } else {
            String command = buildFfmpegRelayCommand(sourceIngestUrl.trim(), sourceHeaders);
            pathConfig.put("runOnInit", command);
            pathConfig.put("runOnInitRestart", true);
        }

        try {
            restClient.post()
                    .uri("/v3/config/paths/add/{name}", streamPath)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(pathConfig)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Started MediaMTX relay for path '{}' from source '{}'", streamPath, sourceIngestUrl);
        } catch (RestClientResponseException ex) {
            throw new IllegalStateException("MediaMTX rejected relay configuration: " + ex.getResponseBodyAsString(), ex);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to reach MediaMTX Control API. Ensure Docker container is running.", ex);
        }
    }

    public void stopRelay(String streamPath) {
        if (streamPath == null || streamPath.isBlank()) {
            return;
        }
        try {
            restClient.delete()
                    .uri("/v3/config/paths/delete/{name}", streamPath)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Stopped MediaMTX relay for path '{}'", streamPath);
        } catch (HttpClientErrorException.NotFound ignored) {
            // Path was not active in MediaMTX
        } catch (Exception ex) {
            log.warn("Failed to stop MediaMTX relay for path '{}': {}", streamPath, ex.getMessage());
        }
    }

    public RelayStatus getRelayStatus(String streamPath) {
        if (streamPath == null || streamPath.isBlank()) {
            return RelayStatus.builder().online(false).ready(false).build();
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> pathInfo = restClient.get()
                    .uri("/v3/paths/get/{name}", streamPath)
                    .retrieve()
                    .body(Map.class);
            if (pathInfo == null) {
                return RelayStatus.builder().online(false).ready(false).build();
            }
            boolean ready = Boolean.TRUE.equals(pathInfo.get("ready"));
            Object bytesReceivedObj = pathInfo.get("bytesReceived");
            long bytesReceived = bytesReceivedObj instanceof Number n ? n.longValue() : 0L;
            Object tracksObj = pathInfo.get("tracks");
            return RelayStatus.builder()
                    .online(true)
                    .ready(ready)
                    .bytesReceived(bytesReceived)
                    .tracks(tracksObj != null ? tracksObj.toString() : "")
                    .build();
        } catch (HttpClientErrorException.NotFound ex) {
            return RelayStatus.builder().online(false).ready(false).build();
        } catch (Exception ex) {
            return RelayStatus.builder().online(false).ready(false).error(ex.getMessage()).build();
        }
    }

    private String buildFfmpegRelayCommand(String sourceUrl, Map<String, String> headers) {
        StringBuilder headerBuilder = new StringBuilder();
        for (Map.Entry<String, String> entry : headers.entrySet()) {
            String key = entry.getKey() == null ? "" : entry.getKey().trim();
            String val = entry.getValue() == null ? "" : entry.getValue().trim();
            if (key.isEmpty() || val.isEmpty()) {
                continue;
            }
            if (!HEADER_NAME_PATTERN.matcher(key).matches()) {
                throw new IllegalArgumentException("Invalid header name: " + key);
            }
            if (containsUnsafeChars(val)) {
                throw new IllegalArgumentException("Invalid characters in header value for: " + key);
            }
            headerBuilder.append(key).append(": ").append(val).append("\r\n");
        }
        if (containsUnsafeChars(sourceUrl)) {
            throw new IllegalArgumentException("Invalid characters in source ingest URL");
        }

        String sanitizedHeaders = headerBuilder.toString().replace("\r\n", "\\r\\n");
        if (sanitizedHeaders.isEmpty()) {
            return String.format(
                    "ffmpeg -reconnect 1 -reconnect_streamed 1 -reconnect_delay_max 5 -i '%s' -c copy -f rtsp %s/$MTX_PATH",
                    sourceUrl,
                    rtspIngestBaseUrl
            );
        }
        return String.format(
                "ffmpeg -headers $'%s' -reconnect 1 -reconnect_streamed 1 -reconnect_delay_max 5 -i '%s' -c copy -f rtsp %s/$MTX_PATH",
                sanitizedHeaders,
                sourceUrl,
                rtspIngestBaseUrl
        );
    }

    private void validateStreamPath(String streamPath) {
        if (streamPath == null || !STREAM_PATH_PATTERN.matcher(streamPath).matches()) {
            throw new IllegalArgumentException("Invalid stream path format");
        }
    }

    private void validateSourceUrl(String sourceIngestUrl) {
        if (sourceIngestUrl == null || sourceIngestUrl.isBlank()) {
            throw new IllegalArgumentException("Source ingest URL is required for relay mode");
        }
        String trimmed = sourceIngestUrl.trim();
        if (!ALLOWED_SCHEME_PATTERN.matcher(trimmed).matches() || containsUnsafeChars(trimmed)) {
            throw new IllegalArgumentException("Source ingest URL must be a valid http(s), rtsp, rtmp, or srt URL");
        }
    }

    private boolean containsUnsafeChars(String input) {
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            if (c == '\r' || c == '\n' || c == '\'' || c == '"' || c == '`' || c == '$' || c == ';' || c == '|' || c == '&') {
                return true;
            }
        }
        return false;
    }

    private static String trimTrailingSlash(String value) {
        if (value == null) return "";
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    @Data
    @Builder
    public static class RelayStatus {
        private boolean online;
        private boolean ready;
        private long bytesReceived;
        private String tracks;
        private String error;
    }
}
