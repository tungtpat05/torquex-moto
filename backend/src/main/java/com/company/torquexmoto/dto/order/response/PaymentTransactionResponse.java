package com.company.torquexmoto.dto.order.response;

import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentTransactionResponse {
    private Long id;
    private Long payosOrderCode;
    private String paymentLinkId;
    private Long amountVnd;
    private String description;
    private String checkoutUrl;
    private String qrCode;
    private String accountNumber;
    private String accountName;
    private String bin;
    private PaymentTransactionStatus status;
    private String providerReference;
    private LocalDateTime expiredAt;
    private LocalDateTime paidAt;
}
