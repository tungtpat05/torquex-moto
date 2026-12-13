package com.company.torquexmoto.exception;

public class PayosUnavailableException extends RuntimeException {
    public PayosUnavailableException(String message) {
        super(message);
    }

    public PayosUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
