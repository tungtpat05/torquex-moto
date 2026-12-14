package com.company.torquexmoto.controller.order;

import com.company.torquexmoto.dto.order.request.UpdateShipmentRequest;
import com.company.torquexmoto.dto.order.response.OrderDetailResponse;
import com.company.torquexmoto.dto.order.response.OrderSummaryResponse;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.service.order.StaffOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/staff/orders")
@RequiredArgsConstructor
@PreAuthorize("hasRole('STAFF')")
public class StaffOrderController {

    private final StaffOrderService staffOrderService;

    @GetMapping
    public ResponseEntity<Page<OrderSummaryResponse>> getOrders(
            @RequestParam(required = false) OrderStatus orderStatus,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @RequestParam(required = false) Boolean needsManualRefund,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 12) Pageable pageable
    ) {
        return ResponseEntity.ok(
                staffOrderService.getOrders(orderStatus, paymentStatus, needsManualRefund, search, pageable)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderDetailResponse> getOrderDetail(@PathVariable Integer id) {
        return ResponseEntity.ok(staffOrderService.getOrderDetail(id));
    }

    @PatchMapping("/{id}/shipment")
    public ResponseEntity<OrderDetailResponse> updateShipment(
            @PathVariable Integer id,
            @Valid @RequestBody UpdateShipmentRequest request
    ) {
        return ResponseEntity.ok(staffOrderService.updateShipment(id, request));
    }
}
