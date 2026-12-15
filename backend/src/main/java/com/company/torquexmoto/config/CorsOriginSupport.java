package com.company.torquexmoto.config;

import java.util.Arrays;
import java.util.List;

/**
 * Parses comma-separated CORS origin patterns with safe local-dev defaults.
 */
public final class CorsOriginSupport {

    public static final List<String> DEFAULT_ALLOWED_ORIGINS = List.of(
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173"
    );

    private CorsOriginSupport() {
    }

    public static List<String> parseAllowedOrigins(String rawOrigins) {
        if (rawOrigins == null || rawOrigins.isBlank()) {
            return DEFAULT_ALLOWED_ORIGINS;
        }
        List<String> parsed = Arrays.stream(rawOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList();
        return parsed.isEmpty() ? DEFAULT_ALLOWED_ORIGINS : parsed;
    }
}
