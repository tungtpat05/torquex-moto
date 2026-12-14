package com.company.torquexmoto.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;
import vn.payos.PayOS;
import vn.payos.core.ClientOptions;

@Configuration
public class PayosConfig {

    @Bean
    public PayOS payOSClient(PayosProperties props) {
        if (!StringUtils.hasText(props.getClientId())
                || !StringUtils.hasText(props.getApiKey())
                || !StringUtils.hasText(props.getChecksumKey())) {
            return null;
        }
        ClientOptions.ClientOptionsBuilder builder = ClientOptions.builder()
                .clientId(props.getClientId().trim())
                .apiKey(props.getApiKey().trim())
                .checksumKey(props.getChecksumKey().trim());
        if (StringUtils.hasText(props.getBaseUrl())) {
            builder.baseURL(props.getBaseUrl().trim());
        }
        return new PayOS(builder.build());
    }
}
