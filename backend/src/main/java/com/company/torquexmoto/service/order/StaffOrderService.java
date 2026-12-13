package com.company.torquexmoto.service.order;

import com.company.torquexmoto.dto.order.request.UpdateShipmentRequest;
import com.company.torquexmoto.dto.order.response.OrderDetailResponse;
import com.company.torquexmoto.dto.order.response.OrderSummaryResponse;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.common.enums.ShipmentStatus;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.OrderItem;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.order.Shipment;
import com.company.torquexmoto.exception.ConflictException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.mapper.order.OrderMapper;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.order.PaymentTransactionRepository;
import com.company.torquexmoto.repository.order.ShipmentRepository;
import com.company.torquexmoto.repository.product.ProductVariantRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class StaffOrderService {

    private final OrderRepository orderRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final ShipmentRepository shipmentRepository;
    private final ProductVariantRepository productVariantRepository;
    private final OrderMapper orderMapper;

    @Transactional(readOnly = true)
    public Page<OrderSummaryResponse> getOrders(
            OrderStatus orderStatus,
            PaymentStatus paymentStatus,
            Boolean needsManualRefund,
            String search,
            Pageable pageable
    ) {
        Pageable effectivePageable = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(
                        pageable.getPageNumber(),
                        pageable.getPageSize(),
                        Sort.by(Sort.Order.desc("orderDate"), Sort.Order.desc("id"))
                );

        Specification<Order> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (orderStatus != null) {
                predicates.add(cb.equal(root.get("orderStatus"), orderStatus));
            }
            if (paymentStatus != null) {
                predicates.add(cb.equal(root.get("paymentStatus"), paymentStatus));
            }
            if (Boolean.TRUE.equals(needsManualRefund)) {
                predicates.add(cb.isTrue(root.get("needsManualRefund")));
            }
            if (search != null && !search.isBlank()) {
                String q = "%" + search.trim().toLowerCase() + "%";
                List<Predicate> orPredicates = new ArrayList<>();
                orPredicates.add(cb.like(cb.lower(root.get("receiverName")), q));
                orPredicates.add(cb.like(cb.lower(root.get("receiverPhone")), q));
                orPredicates.add(cb.like(cb.lower(root.join("user").get("email")), q));
                try {
                    Integer idMatch = Integer.valueOf(search.trim().replace("#", ""));
                    orPredicates.add(cb.equal(root.get("id"), idMatch));
                } catch (NumberFormatException ignored) {
                }
                predicates.add(cb.or(orPredicates.toArray(new Predicate[0])));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return orderRepository.findAll(spec, effectivePageable).map(orderMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public OrderDetailResponse getOrderDetail(Integer orderId) {
        Order order = orderRepository.findDetailedById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        PaymentTransaction latestTxn = paymentTransactionRepository
                .findFirstByOrderIdOrderByCreatedAtDescIdDesc(orderId)
                .orElse(null);
        return orderMapper.toDetail(order, latestTxn, null);
    }

    @Transactional
    public OrderDetailResponse updateShipment(Integer orderId, UpdateShipmentRequest request) {
        Order order = orderRepository.findDetailedById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

        if (order.getPaymentStatus() != PaymentStatus.PAID) {
            throw new ConflictException("Cannot update delivery for an unpaid order");
        }
        if (order.getOrderStatus() != OrderStatus.CONFIRMED && order.getOrderStatus() != OrderStatus.SHIPPING) {
            throw new ConflictException("Order is not in a shippable state: " + order.getOrderStatus());
        }

        Shipment shipment = order.getShipment();
        if (shipment == null) {
            shipment = shipmentRepository.findByOrderId(orderId)
                    .orElseThrow(() -> new ConflictException("Shipment record missing for paid order " + orderId));
        }

        ShipmentStatus currentStatus = ShipmentStatus.valueOf(shipment.getShippingStatus());
        ShipmentStatus targetStatus = request.getShippingStatus();
        LocalDateTime now = LocalDateTime.now();

        OrderStatus expectedOrderStatus;
        OrderStatus targetOrderStatus;
        ShipmentStatus nextShipmentStatus;
        LocalDateTime shippedAtUpdate = null;
        LocalDateTime deliveredAtUpdate = null;
        boolean shouldRestoreStock = false;

        if (currentStatus == ShipmentStatus.PREPARING && targetStatus == ShipmentStatus.SHIPPING
                && order.getOrderStatus() == OrderStatus.CONFIRMED) {
            expectedOrderStatus = OrderStatus.CONFIRMED;
            targetOrderStatus = OrderStatus.SHIPPING;
            nextShipmentStatus = ShipmentStatus.SHIPPING;
            shippedAtUpdate = now;
        } else if (currentStatus == ShipmentStatus.SHIPPING && targetStatus == ShipmentStatus.DELIVERED
                && order.getOrderStatus() == OrderStatus.SHIPPING) {
            expectedOrderStatus = OrderStatus.SHIPPING;
            targetOrderStatus = OrderStatus.DELIVERED;
            nextShipmentStatus = ShipmentStatus.DELIVERED;
            deliveredAtUpdate = now;
        } else if (currentStatus == ShipmentStatus.SHIPPING && targetStatus == ShipmentStatus.FAILED
                && order.getOrderStatus() == OrderStatus.SHIPPING) {
            expectedOrderStatus = OrderStatus.SHIPPING;
            targetOrderStatus = OrderStatus.DELIVERY_FAILED;
            nextShipmentStatus = ShipmentStatus.FAILED;
            shouldRestoreStock = true;
        } else {
            throw new ConflictException(
                    "Invalid shipment transition from " + currentStatus + " to " + targetStatus
            );
        }

        // Capture items BEFORE advancePaidOrderStatus clears the persistence context
        List<OrderItem> itemsSnapshot = order.getOrderItems() != null
                ? new ArrayList<>(order.getOrderItems())
                : List.of();

        int updated = orderRepository.advancePaidOrderStatus(
                orderId,
                expectedOrderStatus,
                PaymentStatus.PAID,
                targetOrderStatus,
                shippedAtUpdate,
                deliveredAtUpdate,
                now
        );
        if (updated != 1) {
            throw new ConflictException("Order delivery status was updated concurrently; please refresh and retry");
        }

        // Sync in-memory fallback AFTER atomic DB update succeeded and context cleared
        order.setOrderStatus(targetOrderStatus);
        if (shippedAtUpdate != null && order.getShippedAt() == null) {
            order.setShippedAt(shippedAtUpdate);
        }
        if (deliveredAtUpdate != null && order.getDeliveredAt() == null) {
            order.setDeliveredAt(deliveredAtUpdate);
        }

        Shipment managedShipment = shipmentRepository.findByOrderId(orderId).orElse(shipment);
        managedShipment.setShippingStatus(nextShipmentStatus.name());
        if (shippedAtUpdate != null && managedShipment.getShippedDate() == null) {
            managedShipment.setShippedDate(shippedAtUpdate);
        }
        if (deliveredAtUpdate != null) {
            managedShipment.setDeliveredDate(deliveredAtUpdate);
        }
        if (request.getTrackingNumber() != null) {
            managedShipment.setTrackingNumber(request.getTrackingNumber().trim());
        }
        if (request.getEstimatedDeliveryDate() != null) {
            managedShipment.setEstimatedDeliveryDate(request.getEstimatedDeliveryDate());
        }
        if (request.getDeliveryNote() != null) {
            managedShipment.setDeliveryNote(request.getDeliveryNote().trim());
        }

        shipmentRepository.save(managedShipment);
        if (shouldRestoreStock) {
            OrderCancellationPersistenceService.restoreSortedItems(itemsSnapshot, productVariantRepository);
        }

        Order refreshed = orderRepository.findDetailedById(orderId).orElse(order);
        PaymentTransaction latestTxn = paymentTransactionRepository
                .findFirstByOrderIdOrderByCreatedAtDescIdDesc(orderId)
                .orElse(null);
        return orderMapper.toDetail(refreshed, latestTxn, null);
    }
}
