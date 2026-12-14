package com.company.torquexmoto.service.payment;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class PayosLinkInfo {
    long orderCode;
    String paymentLinkId;
    long amount;
    long amountPaid;
    String status;
    String reference;
}
