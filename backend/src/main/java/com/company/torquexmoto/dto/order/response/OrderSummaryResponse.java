package com.company.torquexmoto.dto.order.response;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderSummaryResponse {
    private Integer id;
    private LocalDateTime orderDate;
    private BigDecimal totalAmount;
    private Long amountVnd;
    private BigDecimal shippingFee;
    private OrderStatus orderStatus;
    private PaymentStatus paymentStatus;
    private String shipmentStatus;
    private String receiverName;
    private String receiverPhone;
    private String shippingAddress;
    private int itemCount;
    private String firstProductName;
    private String firstProductThumbnail;
    private LocalDateTime expiresAt;
    private Boolean needsManualRefund;
    private String customerEmail;
    private String customerName;
}
