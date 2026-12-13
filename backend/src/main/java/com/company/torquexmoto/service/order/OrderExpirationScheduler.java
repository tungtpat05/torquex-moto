package com.company.torquexmoto.service.order;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.repository.order.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class OrderExpirationScheduler {

    private final OrderRepository orderRepository;
    private final OrderExpirationService orderExpirationService;

    @Scheduled(fixedDelay = 60000L)
    public void expireTimedOutOrders() {
        List<Integer> expiredOrderIds = orderRepository.findExpiredOrderIds(
                OrderStatus.PENDING,
                PaymentStatus.UNPAID,
                LocalDateTime.now()
        );
        for (Integer orderId : expiredOrderIds) {
            try {
                orderExpirationService.expireOrderIfUnpaid(orderId);
            } catch (Exception ex) {
                log.warn("Deferred expiration for orderId={} due to error: {}", orderId, ex.getMessage());
            }
        }
    }
}
