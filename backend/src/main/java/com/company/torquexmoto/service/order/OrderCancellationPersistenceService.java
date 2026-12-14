package com.company.torquexmoto.service.order;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import com.company.torquexmoto.entity.order.OrderItem;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.product.ProductVariantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
@RequiredArgsConstructor
public class OrderCancellationPersistenceService {

    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final ProductVariantRepository productVariantRepository;

    @Transactional
    public boolean applyAtomicUnpaidCancellation(
            Integer orderId,
            List<Long> pendingTxnIds,
            PaymentTransactionStatus targetTxnStatus,
            String reason,
            boolean hasPartialPayment,
            List<OrderItem> orderItems
    ) {
        LocalDateTime now = LocalDateTime.now();
        int updated = orderRepository.cancelIfPendingAndUnpaid(
                orderId,
                OrderStatus.PENDING,
                PaymentStatus.UNPAID,
                OrderStatus.CANCELLED,
                reason,
                hasPartialPayment,
                now
        );
        if (updated != 1) {
            return false;
        }

        if (pendingTxnIds != null && !pendingTxnIds.isEmpty()) {
            paymentTransactionRepository.markTerminalStatusIfPending(
                    pendingTxnIds,
                    PaymentTransactionStatus.PENDING,
                    targetTxnStatus,
                    now
            );
        }

        restoreSortedItems(orderItems, productVariantRepository);
        return true;
    }

    public static void restoreSortedItems(List<OrderItem> items, ProductVariantRepository variantRepository) {
        if (items == null || items.isEmpty()) {
            return;
        }
        TreeMap<Integer, Integer> sortedQty = new TreeMap<>();
        for (OrderItem item : items) {
            if (item.getVariant() != null && item.getVariant().getId() != null
                    && item.getQuantity() != null && item.getQuantity() > 0) {
                sortedQty.merge(item.getVariant().getId(), item.getQuantity(), Integer::sum);
            }
        }
        for (Map.Entry<Integer, Integer> entry : sortedQty.entrySet()) {
            variantRepository.restoreStock(entry.getKey(), entry.getValue());
        }
    }
}
