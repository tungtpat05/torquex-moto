package com.company.torquexmoto.service.order;

import com.company.torquexmoto.dto.order.request.CheckoutRequest;
import com.company.torquexmoto.dto.order.response.OrderDetailResponse;
import com.company.torquexmoto.dto.order.response.OrderSummaryResponse;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.exception.PayosUnavailableException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.mapper.order.OrderMapper;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.service.payment.PayosPaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final OrderReservationService orderReservationService;
    private final PayosPaymentService payosPaymentService;
    private final OrderMapper orderMapper;

    public OrderDetailResponse checkout(Principal principal, CheckoutRequest request) {
        Order reservedOrder = orderReservationService.reserveAndCreateOrder(principal, request);
        PaymentTransaction activeTxn = null;
        String warning = null;
        try {
            activeTxn = payosPaymentService.createOrGetActivePaymentLink(reservedOrder);
        } catch (PayosUnavailableException | IllegalStateException ex) {
            log.warn("Order {} reserved, but PayOS link creation deferred: {}", reservedOrder.getId(), ex.getMessage());
            warning = "Order reserved, but PayOS QR could not be generated right now. Open My Orders to retry payment.";
        }
        return orderMapper.toDetail(reservedOrder, activeTxn, warning);
    }

    @Transactional(readOnly = true)
    public Page<OrderSummaryResponse> getMyOrders(Principal principal, OrderStatus status, Pageable pageable) {
        User user = requireUser(principal);
        Page<Order> page = status == null
                ? orderRepository.findByUserIdOrderByOrderDateDescIdDesc(user.getId(), pageable)
                : orderRepository.findByUserIdAndOrderStatusOrderByOrderDateDescIdDesc(user.getId(), status, pageable);
        return page.map(orderMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public OrderDetailResponse getMyOrderDetail(Principal principal, Integer orderId) {
        Order order = requireOwnedOrder(principal, orderId);
        PaymentTransaction activeTxn = resolveDisplayTransaction(order);
        return orderMapper.toDetail(order, activeTxn, null);
    }

    public OrderDetailResponse recreateOrGetPaymentLink(Principal principal, Integer orderId) {
        Order order = requireOwnedOrder(principal, orderId);
        PaymentTransaction txn = payosPaymentService.createOrGetActivePaymentLink(order);
        return orderMapper.toDetail(order, txn, null);
    }

    private PaymentTransaction resolveDisplayTransaction(Order order) {
        if (order.getOrderStatus() == OrderStatus.PENDING && order.getPaymentStatus() == PaymentStatus.UNPAID) {
            return paymentTransactionRepository
                    .findFirstByOrderIdAndStatusAndExpiredAtAfterOrderByCreatedAtDescIdDesc(
                            order.getId(),
                            PaymentTransactionStatus.PENDING,
                            LocalDateTime.now()
                    )
                    .orElseGet(() -> paymentTransactionRepository
                            .findFirstByOrderIdOrderByCreatedAtDescIdDesc(order.getId())
                            .orElse(null));
        }
        return paymentTransactionRepository.findFirstByOrderIdOrderByCreatedAtDescIdDesc(order.getId()).orElse(null);
    }

    public Order requireOwnedOrder(Principal principal, Integer orderId) {
        User user = requireUser(principal);
        Order order = orderRepository.findDetailedById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (order.getUser() == null || !Objects.equals(order.getUser().getId(), user.getId())) {
            throw new AccessDeniedException("You do not have permission to access this order");
        }
        return order;
    }

    private User requireUser(Principal principal) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));
    }
}
