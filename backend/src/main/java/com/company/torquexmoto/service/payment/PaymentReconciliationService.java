package com.company.torquexmoto.service.payment;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import com.company.torquexmoto.entity.common.enums.ShipmentStatus;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.order.Shipment;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.order.ShipmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentReconciliationService {

    private static final String SHOWROOM_PROVIDER = "TorqueX Showroom Fleet";

    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final ShipmentRepository shipmentRepository;

    @Transactional
    public void reconcilePaid(long orderCode, long receivedAmount, String reference, String rawPayload) {
        PaymentTransaction txn = paymentTransactionRepository.findByPayosOrderCode(orderCode)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentTransaction", "payosOrderCode", orderCode));

        if (txn.getStatus() == PaymentTransactionStatus.PAID) {
            return;
        }

        if (receivedAmount < txn.getAmountVnd()) {
            throw new IllegalArgumentException(
                    "Received PayOS amount (" + receivedAmount + ") is less than required (" + txn.getAmountVnd() + ")"
            );
        }

        // Capture orderId BEFORE @Modifying(clearAutomatically = true) clears the persistence context
        Integer orderId = txn.getOrder().getId();
        LocalDateTime now = LocalDateTime.now();

        int txnUpdated = paymentTransactionRepository.markPaidIfPending(
                txn.getId(),
                PaymentTransactionStatus.PENDING,
                PaymentTransactionStatus.PAID,
                now,
                reference,
                rawPayload
        );
        if (txnUpdated == 0) {
            PaymentTransaction current = paymentTransactionRepository.findByPayosOrderCode(orderCode).orElse(txn);
            if (current.getStatus() == PaymentTransactionStatus.PAID) {
                return;
            }
            current.setStatus(PaymentTransactionStatus.PAID);
            current.setPaidAt(now);
            current.setProviderReference(reference);
            current.setRawWebhookPayload(rawPayload);
            paymentTransactionRepository.save(current);
        }

        int confirmed = orderRepository.markConfirmedAndPaidIfPending(
                orderId,
                OrderStatus.PENDING,
                PaymentStatus.UNPAID,
                OrderStatus.CONFIRMED,
                PaymentStatus.PAID,
                now
        );

        if (confirmed == 1) {
            if (!shipmentRepository.existsByOrderId(orderId)) {
                Shipment shipment = Shipment.builder()
                        .order(orderRepository.getReferenceById(orderId))
                        .shippingProvider(SHOWROOM_PROVIDER)
                        .shippingStatus(ShipmentStatus.PREPARING.name())
                        .build();
                shipmentRepository.save(shipment);
            }
            return;
        }

        int flagged = orderRepository.markLatePaymentNeedsRefundIfCancelled(
                orderId,
                OrderStatus.CANCELLED,
                PaymentStatus.UNPAID,
                PaymentStatus.PAID,
                now
        );
        if (flagged == 1) {
            log.warn("Late PayOS payment recorded on already-CANCELLED orderId={}; flagged needs_manual_refund=true", orderId);
        }
    }

    @Transactional
    public void markTransactionTerminalStatus(Long txnId, PaymentTransactionStatus targetStatus) {
        if (txnId == null) {
            return;
        }
        paymentTransactionRepository.markTerminalStatusIfPending(
                List.of(txnId),
                PaymentTransactionStatus.PENDING,
                targetStatus,
                LocalDateTime.now()
        );
    }
}
