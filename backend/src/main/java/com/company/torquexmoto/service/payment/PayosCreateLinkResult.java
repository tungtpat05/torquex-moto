package com.company.torquexmoto.service.payment;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class PayosCreateLinkResult {
    long orderCode;
    String paymentLinkId;
    long amountVnd;
    String description;
    String checkoutUrl;
    String qrCode;
    String accountNumber;
    String accountName;
    String bin;
    String status;
}
