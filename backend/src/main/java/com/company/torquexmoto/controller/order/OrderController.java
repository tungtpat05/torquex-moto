package com.company.torquexmoto.controller.order;

import com.company.torquexmoto.dto.order.request.CancelOrderRequest;
import com.company.torquexmoto.dto.order.request.CheckoutRequest;
import com.company.torquexmoto.dto.order.response.OrderDetailResponse;
import com.company.torquexmoto.dto.order.response.OrderSummaryResponse;
import com.company.torquexmoto.dto.order.response.PaymentStatusResponse;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.service.order.OrderCancellationService;
import com.company.torquexmoto.service.order.OrderService;
import com.company.torquexmoto.service.payment.PayosPaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@PreAuthorize("hasRole('CUSTOMER')")
public class OrderController {

    private final OrderService orderService;
    private final PayosPaymentService payosPaymentService;
    private final OrderCancellationService orderCancellationService;

    @PostMapping("/checkout")
    public ResponseEntity<OrderDetailResponse> checkout(
            Principal principal,
            @Valid @RequestBody CheckoutRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orderService.checkout(principal, request));
    }

    @GetMapping
    public ResponseEntity<Page<OrderSummaryResponse>> getMyOrders(
            Principal principal,
            @RequestParam(required = false) OrderStatus status,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        return ResponseEntity.ok(orderService.getMyOrders(principal, status, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderDetailResponse> getMyOrderDetail(
            Principal principal,
            @PathVariable Integer id
    ) {
        return ResponseEntity.ok(orderService.getMyOrderDetail(principal, id));
    }

    @PostMapping("/{id}/payment-link")
    public ResponseEntity<OrderDetailResponse> recreateOrGetPaymentLink(
            Principal principal,
            @PathVariable Integer id
    ) {
        return ResponseEntity.ok(orderService.recreateOrGetPaymentLink(principal, id));
    }

    @GetMapping("/{id}/payment-status")
    public ResponseEntity<PaymentStatusResponse> syncPaymentStatus(
            Principal principal,
            @PathVariable Integer id
    ) {
        return ResponseEntity.ok(payosPaymentService.syncOrderPaymentStatus(principal, id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<OrderDetailResponse> cancelMyOrder(
            Principal principal,
            @PathVariable Integer id,
            @Valid @RequestBody(required = false) CancelOrderRequest request
    ) {
        return ResponseEntity.ok(orderCancellationService.cancelMyOrder(principal, id, request));
    }
}
