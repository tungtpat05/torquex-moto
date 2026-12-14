package com.company.torquexmoto.service.payment;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class PayosVerifiedWebhook {
    long orderCode;
    long amount;
    String code;
    String desc;
    String reference;
    String paymentLinkId;
}
