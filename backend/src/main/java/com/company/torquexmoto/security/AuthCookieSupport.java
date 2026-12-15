package com.company.torquexmoto.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;

import java.time.Duration;

/**
 * Shared builder for HttpOnly authentication cookies across login and OAuth2 callbacks.
 */
public final class AuthCookieSupport {

    public static final String AUTH_COOKIE_NAME = "authToken";
    private static final Duration AUTH_COOKIE_TTL = Duration.ofDays(1);

    private AuthCookieSupport() {
    }

    public static void writeAuthCookie(HttpServletResponse response, String token, boolean secure) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildCookie(token, AUTH_COOKIE_TTL, secure).toString());
    }

    public static void clearAuthCookie(HttpServletResponse response, boolean secure) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildCookie("", Duration.ZERO, secure).toString());
    }

    private static ResponseCookie buildCookie(String value, Duration maxAge, boolean secure) {
        return ResponseCookie.from(AUTH_COOKIE_NAME, value)
                .httpOnly(true)
                .secure(secure)
                .path("/")
                .maxAge(maxAge)
                .sameSite("Lax")
                .build();
    }
}
