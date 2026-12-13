package com.company.torquexmoto.dto.order.response;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderDetailResponse {
    private Integer id;
    private LocalDateTime orderDate;
    private BigDecimal totalAmount;
    private Long amountVnd;
    private Long usdToVndRate;
    private BigDecimal shippingFee;
    private OrderStatus orderStatus;
    private PaymentStatus paymentStatus;
    private String paymentMethod;
    private String receiverName;
    private String receiverPhone;
    private String shippingAddress;
    private String note;
    private LocalDateTime expiresAt;
    private LocalDateTime confirmedAt;
    private LocalDateTime shippedAt;
    private LocalDateTime deliveredAt;
    private LocalDateTime cancelledAt;
    private String cancelReason;
    private Boolean needsManualRefund;
    private String customerEmail;
    private String customerName;
    private List<OrderItemResponse> items;
    private ShipmentResponse shipment;
    private PaymentTransactionResponse activePayment;
    private String paymentWarning;
}
