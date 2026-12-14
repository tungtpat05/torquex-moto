package com.company.torquexmoto.service.order;

import com.company.torquexmoto.dto.order.request.CancelOrderRequest;
import com.company.torquexmoto.dto.order.response.OrderDetailResponse;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.exception.ConflictException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.mapper.order.OrderMapper;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.service.payment.PayosGateway;
import com.company.torquexmoto.service.payment.PayosLinkInfo;
import com.company.torquexmoto.service.payment.PayosPaymentService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.security.Principal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Service
@Slf4j
public class OrderCancellationService implements OrderExpirationService {

    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final UserRepository userRepository;
    private final PayosGateway payosGateway;
    private final PayosPaymentService payosPaymentService;
    private final OrderCancellationPersistenceService persistenceService;
    private final OrderMapper orderMapper;

    public OrderCancellationService(
            OrderRepository orderRepository,
            PaymentTransactionRepository paymentTransactionRepository,
            UserRepository userRepository,
            PayosGateway payosGateway,
            @Lazy PayosPaymentService payosPaymentService,
            OrderCancellationPersistenceService persistenceService,
            OrderMapper orderMapper
    ) {
        this.orderRepository = orderRepository;
        this.paymentTransactionRepository = paymentTransactionRepository;
        this.userRepository = userRepository;
        this.payosGateway = payosGateway;
        this.payosPaymentService = payosPaymentService;
        this.persistenceService = persistenceService;
        this.orderMapper = orderMapper;
    }

    public OrderDetailResponse cancelMyOrder(Principal principal, Integer orderId, CancelOrderRequest request) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        User caller = userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));

        Order order = orderRepository.findDetailedById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (order.getUser() == null || !Objects.equals(order.getUser().getId(), caller.getId())) {
            throw new AccessDeniedException("You do not have permission to cancel this order");
        }

        if (order.getPaymentStatus() == PaymentStatus.PAID || order.getOrderStatus() != OrderStatus.PENDING) {
            throw new ConflictException("Only unpaid PENDING orders can be cancelled");
        }

        String reason = request != null && request.getReason() != null && !request.getReason().isBlank()
                ? request.getReason().trim()
                : "Cancelled by customer";

        boolean cancelled = cancelUnpaidOrderInternal(order, reason, PaymentTransactionStatus.CANCELLED);
        if (!cancelled) {
            throw new ConflictException("Payment has already been received or order state changed; cannot cancel");
        }

        Order reloaded = orderRepository.findDetailedById(order.getId()).orElse(order);
        PaymentTransaction latestTxn = paymentTransactionRepository
                .findFirstByOrderIdOrderByCreatedAtDescIdDesc(order.getId())
                .orElse(null);
        return orderMapper.toDetail(reloaded, latestTxn, null);
    }

    @Override
    public void expireOrderIfUnpaid(Integer orderId) {
        Order order = orderRepository.findDetailedById(orderId).orElse(null);
        if (order == null
                || order.getOrderStatus() != OrderStatus.PENDING
                || order.getPaymentStatus() != PaymentStatus.UNPAID) {
            return;
        }
        cancelUnpaidOrderInternal(order, "Payment expired after 24 hours", PaymentTransactionStatus.EXPIRED);
    }

    private boolean cancelUnpaidOrderInternal(
            Order order,
            String reason,
            PaymentTransactionStatus targetTxnStatus
    ) {
        List<PaymentTransaction> txns = paymentTransactionRepository.findByOrderIdOrderByCreatedAtDescIdDesc(order.getId());
        List<Long> pendingTxnIds = new ArrayList<>();
        boolean hasPartialPayment = false;

        for (PaymentTransaction txn : txns) {
            if (txn.getStatus() == PaymentTransactionStatus.PENDING) {
                PayosLinkInfo linkInfo = payosGateway.getPaymentLink(txn.getPayosOrderCode());
                if ("PAID".equalsIgnoreCase(linkInfo.getStatus()) && linkInfo.getAmountPaid() >= txn.getAmountVnd()) {
                    payosPaymentService.reconcilePaidTransaction(
                            txn.getPayosOrderCode(),
                            linkInfo.getAmountPaid(),
                            linkInfo.getReference(),
                            null
                    );
                    return false;
                }
                if ("UNDERPAID".equalsIgnoreCase(linkInfo.getStatus()) && linkInfo.getAmountPaid() > 0) {
                    hasPartialPayment = true;
                }
                if ("PENDING".equalsIgnoreCase(linkInfo.getStatus())
                        || "PROCESSING".equalsIgnoreCase(linkInfo.getStatus())
                        || "UNDERPAID".equalsIgnoreCase(linkInfo.getStatus())) {
                    payosGateway.cancelPaymentLink(txn.getPayosOrderCode(), reason);
                }
                if (txn.getId() != null) {
                    pendingTxnIds.add(txn.getId());
                }
            }
        }

        return persistenceService.applyAtomicUnpaidCancellation(
                order.getId(),
                pendingTxnIds,
                targetTxnStatus,
                reason,
                hasPartialPayment,
                order.getOrderItems()
        );
    }
}
