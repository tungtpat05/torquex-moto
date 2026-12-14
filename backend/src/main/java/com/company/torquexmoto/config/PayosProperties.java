package com.company.torquexmoto.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "payos")
@Getter
@Setter
public class PayosProperties {
    private String clientId = "";
    private String apiKey = "";
    private String checksumKey = "";
    private String baseUrl = "https://api-merchant.payos.vn";
}
