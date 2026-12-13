package com.company.torquexmoto.service.payment;

import com.company.torquexmoto.config.PaymentProperties;
import com.company.torquexmoto.dto.order.response.PaymentStatusResponse;
import com.company.torquexmoto.entity.common.enums.*;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.exception.ConflictException;
import com.company.torquexmoto.exception.PayosUnavailableException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.service.order.OrderExpirationService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import vn.payos.model.webhooks.Webhook;

import java.security.Principal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
@Slf4j
public class PayosPaymentService {

    private static final long MAX_JS_SAFE_INTEGER = 9007199254740991L;

    private final PayosGateway payosGateway;
    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final UserRepository userRepository;
    private final OrderExpirationService orderExpirationService;
    private final PaymentReconciliationService paymentReconciliationService;
    private final PaymentProperties paymentProperties;
    private final ObjectMapper objectMapper;

    public PaymentTransaction createOrGetActivePaymentLink(Order order) {
        if (order.getOrderStatus() != OrderStatus.PENDING || order.getPaymentStatus() != PaymentStatus.UNPAID) {
            throw new ConflictException("Payment link can only be generated for PENDING UNPAID orders");
        }
        LocalDateTime now = LocalDateTime.now();
        if (order.getExpiresAt() != null && !order.getExpiresAt().isAfter(now)) {
            throw new ConflictException("Order payment reservation has expired");
        }

        Optional<PaymentTransaction> existingOpt = paymentTransactionRepository
                .findFirstByOrderIdAndStatusAndExpiredAtAfterOrderByCreatedAtDescIdDesc(
                        order.getId(),
                        PaymentTransactionStatus.PENDING,
                        now
                );
        if (existingOpt.isPresent()) {
            PaymentTransaction existing = existingOpt.get();
            try {
                PayosLinkInfo remote = payosGateway.getPaymentLink(existing.getPayosOrderCode());
                if ("PAID".equalsIgnoreCase(remote.getStatus()) && remote.getAmountPaid() >= existing.getAmountVnd()) {
                    paymentReconciliationService.reconcilePaid(
                            existing.getPayosOrderCode(),
                            remote.getAmountPaid(),
                            remote.getReference(),
                            serializeSafely(remote)
                    );
                    throw new ConflictException("Payment has already been received; order is confirmed");
                }
                if ("CANCELLED".equalsIgnoreCase(remote.getStatus())) {
                    existing.setStatus(PaymentTransactionStatus.CANCELLED);
                    paymentReconciliationService.markTransactionTerminalStatus(
                            existing.getId(),
                            PaymentTransactionStatus.CANCELLED
                    );
                } else if ("EXPIRED".equalsIgnoreCase(remote.getStatus())) {
                    existing.setStatus(PaymentTransactionStatus.EXPIRED);
                    paymentReconciliationService.markTransactionTerminalStatus(
                            existing.getId(),
                            PaymentTransactionStatus.EXPIRED
                    );
                } else {
                    return existing;
                }
            } catch (PayosUnavailableException ex) {
                log.warn("Could not verify existing PayOS link status orderCode={}, reusing active local QR: {}",
                        existing.getPayosOrderCode(), ex.getMessage());
                return existing;
            }
        }

        long orderCode = generateUniqueOrderCode();
        LocalDateTime expiresAt = order.getExpiresAt() != null
                ? order.getExpiresAt()
                : now.plusHours(paymentProperties.getOrderHoldHours());
        long expiredEpoch = expiresAt.atZone(ZoneId.systemDefault()).toEpochSecond();

        String description = "TXM " + order.getId();
        String baseFront = paymentProperties.getFrontendBaseUrl();
        String returnUrl = baseFront + "/orders?orderId=" + order.getId() + "&payos=return";
        String cancelUrl = baseFront + "/orders?orderId=" + order.getId() + "&payos=cancel";

        PayosCreateLinkResult created = payosGateway.createPaymentLink(
                PayosCreateLinkCommand.builder()
                        .orderCode(orderCode)
                        .amountVnd(order.getAmountVnd())
                        .description(description)
                        .returnUrl(returnUrl)
                        .cancelUrl(cancelUrl)
                        .buyerName(order.getReceiverName())
                        .buyerEmail(order.getUser() != null ? order.getUser().getEmail() : null)
                        .expiredAtEpochSeconds(expiredEpoch)
                        .build()
        );

        PaymentTransaction txn = PaymentTransaction.builder()
                .order(order)
                .payosOrderCode(created.getOrderCode())
                .paymentLinkId(created.getPaymentLinkId())
                .amountVnd(created.getAmountVnd())
                .description(description)
                .checkoutUrl(created.getCheckoutUrl())
                .qrCode(created.getQrCode())
                .accountNumber(created.getAccountNumber())
                .accountName(created.getAccountName())
                .bin(created.getBin())
                .status(PaymentTransactionStatus.PENDING)
                .expiredAt(expiresAt)
                .build();

        return paymentTransactionRepository.save(txn);
    }

    public void handleWebhook(Webhook body) {
        PayosVerifiedWebhook verified = payosGateway.verifyWebhook(body);
        if (!"00".equals(verified.getCode())) {
            log.info("Ignoring non-00 PayOS webhook code={} orderCode={}", verified.getCode(), verified.getOrderCode());
            return;
        }
        if (paymentTransactionRepository.findByPayosOrderCode(verified.getOrderCode()).isEmpty()) {
            log.info("Acknowledging verified PayOS webhook without local transaction (e.g. PayOS verification ping) orderCode={}",
                    verified.getOrderCode());
            return;
        }

        String rawPayload = serializeSafely(body);
        reconcilePaidTransaction(
                verified.getOrderCode(),
                verified.getAmount(),
                verified.getReference(),
                rawPayload
        );
    }

    public PaymentStatusResponse syncOrderPaymentStatus(Principal principal, Integer orderId) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        User caller = userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));

        Order order = orderRepository.findDetailedById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (order.getUser() == null || !Objects.equals(order.getUser().getId(), caller.getId())) {
            throw new AccessDeniedException("You do not have permission to view this order");
        }

        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            return PaymentStatusResponse.builder()
                    .orderId(order.getId())
                    .paid(true)
                    .orderStatus(order.getOrderStatus())
                    .paymentStatus(order.getPaymentStatus())
                    .message("Payment confirmed")
                    .build();
        }

        if (order.getOrderStatus() == OrderStatus.PENDING && order.getPaymentStatus() == PaymentStatus.UNPAID) {
            Optional<PaymentTransaction> latestTxnOpt = paymentTransactionRepository
                    .findFirstByOrderIdOrderByCreatedAtDescIdDesc(orderId);
            if (latestTxnOpt.isPresent() && latestTxnOpt.get().getStatus() == PaymentTransactionStatus.PENDING) {
                PaymentTransaction latestTxn = latestTxnOpt.get();
                PayosLinkInfo linkInfo = payosGateway.getPaymentLink(latestTxn.getPayosOrderCode());
                if ("PAID".equalsIgnoreCase(linkInfo.getStatus()) && linkInfo.getAmountPaid() >= latestTxn.getAmountVnd()) {
                    reconcilePaidTransaction(
                            latestTxn.getPayosOrderCode(),
                            linkInfo.getAmountPaid(),
                            linkInfo.getReference(),
                            serializeSafely(linkInfo)
                    );
                    Order refreshed = orderRepository.findDetailedById(order.getId()).orElse(order);
                    boolean needsRefund = Boolean.TRUE.equals(refreshed.getNeedsManualRefund());
                    return PaymentStatusResponse.builder()
                            .orderId(refreshed.getId())
                            .paid(refreshed.getPaymentStatus() == PaymentStatus.PAID)
                            .orderStatus(refreshed.getOrderStatus())
                            .paymentStatus(refreshed.getPaymentStatus())
                            .message(needsRefund
                                    ? "Late payment received after order cancellation; showroom staff notified"
                                    : "Payment confirmed via PayOS")
                            .build();
                } else if ("CANCELLED".equalsIgnoreCase(linkInfo.getStatus())) {
                    paymentReconciliationService.markTransactionTerminalStatus(
                            latestTxn.getId(),
                            PaymentTransactionStatus.CANCELLED
                    );
                } else if ("EXPIRED".equalsIgnoreCase(linkInfo.getStatus())) {
                    paymentReconciliationService.markTransactionTerminalStatus(
                            latestTxn.getId(),
                            PaymentTransactionStatus.EXPIRED
                    );
                }
            }

            if (order.getExpiresAt() != null && !order.getExpiresAt().isAfter(LocalDateTime.now())) {
                orderExpirationService.expireOrderIfUnpaid(order.getId());
                Order refreshed = orderRepository.findDetailedById(order.getId()).orElse(order);
                return PaymentStatusResponse.builder()
                        .orderId(refreshed.getId())
                        .paid(refreshed.getPaymentStatus() == PaymentStatus.PAID)
                        .orderStatus(refreshed.getOrderStatus())
                        .paymentStatus(refreshed.getPaymentStatus())
                        .message(refreshed.getPaymentStatus() == PaymentStatus.PAID
                                ? "Payment confirmed"
                                : "Order expired after 24 hours")
                        .build();
            }
        }

        return PaymentStatusResponse.builder()
                .orderId(order.getId())
                .paid(false)
                .orderStatus(order.getOrderStatus())
                .paymentStatus(order.getPaymentStatus())
                .message(order.getOrderStatus() == OrderStatus.CANCELLED
                        ? (order.getCancelReason() != null ? order.getCancelReason() : "Order cancelled")
                        : "Awaiting payment")
                .build();
    }

    public void reconcilePaidTransaction(long orderCode, long receivedAmount, String reference, String rawPayload) {
        paymentReconciliationService.reconcilePaid(orderCode, receivedAmount, reference, rawPayload);
    }

    private long generateUniqueOrderCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            long candidate = (System.currentTimeMillis() * 1000L) + ThreadLocalRandom.current().nextInt(100, 1000);
            if (candidate > 0 && candidate <= MAX_JS_SAFE_INTEGER
                    && !paymentTransactionRepository.existsByPayosOrderCode(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique PayOS orderCode");
    }

    private String serializeSafely(Object obj) {
        if (obj == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException ex) {
            return String.valueOf(obj);
        }
    }
}
