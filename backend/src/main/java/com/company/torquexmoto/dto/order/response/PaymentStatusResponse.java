package com.company.torquexmoto.dto.order.response;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentStatusResponse {
    private Integer orderId;
    private boolean paid;
    private OrderStatus orderStatus;
    private PaymentStatus paymentStatus;
    private String message;
}
