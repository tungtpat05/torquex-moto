package com.company.torquexmoto.service.payment;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class PayosCreateLinkCommand {
    long orderCode;
    long amountVnd;
    String description;
    String returnUrl;
    String cancelUrl;
    String buyerName;
    String buyerEmail;
    long expiredAtEpochSeconds;
}
