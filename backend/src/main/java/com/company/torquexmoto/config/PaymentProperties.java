package com.company.torquexmoto.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.payment")
@Getter
@Setter
public class PaymentProperties {
    private long usdToVndRate = 1L;
    private long orderHoldHours = 24L;
    private String frontendBaseUrl = "http://localhost:3000";
}
