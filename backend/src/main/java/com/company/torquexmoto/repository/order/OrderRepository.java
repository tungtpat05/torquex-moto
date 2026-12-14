package com.company.torquexmoto.repository.order;

import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.order.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Integer>, JpaSpecificationExecutor<Order> {

    @EntityGraph(attributePaths = {
            "user",
            "orderItems",
            "orderItems.variant",
            "orderItems.variant.product",
            "orderItems.variant.color",
            "shipment"
    })
    Optional<Order> findDetailedById(Integer id);

    @EntityGraph(attributePaths = {"orderItems", "orderItems.variant", "orderItems.variant.product", "shipment"})
    Page<Order> findByUserIdOrderByOrderDateDescIdDesc(Integer userId, Pageable pageable);

    @EntityGraph(attributePaths = {"orderItems", "orderItems.variant", "orderItems.variant.product", "shipment"})
    Page<Order> findByUserIdAndOrderStatusOrderByOrderDateDescIdDesc(
            Integer userId,
            OrderStatus orderStatus,
            Pageable pageable
    );

    @Query("""
            SELECT o.id FROM Order o
            WHERE o.orderStatus = :orderStatus
              AND o.paymentStatus = :paymentStatus
              AND o.expiresAt IS NOT NULL
              AND o.expiresAt <= :cutoff
            """)
    List<Integer> findExpiredOrderIds(
            @Param("orderStatus") OrderStatus orderStatus,
            @Param("paymentStatus") PaymentStatus paymentStatus,
            @Param("cutoff") LocalDateTime cutoff
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Order o
            SET o.orderStatus = :confirmedStatus,
                o.paymentStatus = :paidStatus,
                o.confirmedAt = :now,
                o.updatedAt = :now
            WHERE o.id = :orderId
              AND o.orderStatus = :pendingStatus
              AND o.paymentStatus = :unpaidStatus
            """)
    int markConfirmedAndPaidIfPending(
            @Param("orderId") Integer orderId,
            @Param("pendingStatus") OrderStatus pendingStatus,
            @Param("unpaidStatus") PaymentStatus unpaidStatus,
            @Param("confirmedStatus") OrderStatus confirmedStatus,
            @Param("paidStatus") PaymentStatus paidStatus,
            @Param("now") LocalDateTime now
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Order o
            SET o.paymentStatus = :paidStatus,
                o.needsManualRefund = true,
                o.updatedAt = :now
            WHERE o.id = :orderId
              AND o.orderStatus = :cancelledStatus
              AND o.paymentStatus = :unpaidStatus
            """)
    int markLatePaymentNeedsRefundIfCancelled(
            @Param("orderId") Integer orderId,
            @Param("cancelledStatus") OrderStatus cancelledStatus,
            @Param("unpaidStatus") PaymentStatus unpaidStatus,
            @Param("paidStatus") PaymentStatus paidStatus,
            @Param("now") LocalDateTime now
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Order o
            SET o.orderStatus = :cancelledStatus,
                o.cancelledAt = :now,
                o.cancelReason = :reason,
                o.needsManualRefund = CASE WHEN :hasPartialPayment = true THEN true ELSE o.needsManualRefund END,
                o.updatedAt = :now
            WHERE o.id = :orderId
              AND o.orderStatus = :pendingStatus
              AND o.paymentStatus = :unpaidStatus
            """)
    int cancelIfPendingAndUnpaid(
            @Param("orderId") Integer orderId,
            @Param("pendingStatus") OrderStatus pendingStatus,
            @Param("unpaidStatus") PaymentStatus unpaidStatus,
            @Param("cancelledStatus") OrderStatus cancelledStatus,
            @Param("reason") String reason,
            @Param("hasPartialPayment") boolean hasPartialPayment,
            @Param("now") LocalDateTime now
    );

    @Modifying(clearAutomatically = true)
    @Query("""
            UPDATE Order o
            SET o.orderStatus = :targetStatus,
                o.shippedAt = COALESCE(o.shippedAt, :shippedAt),
                o.deliveredAt = COALESCE(o.deliveredAt, :deliveredAt),
                o.updatedAt = :now
            WHERE o.id = :orderId
              AND o.orderStatus = :expectedStatus
              AND o.paymentStatus = :paidStatus
            """)
    int advancePaidOrderStatus(
            @Param("orderId") Integer orderId,
            @Param("expectedStatus") OrderStatus expectedStatus,
            @Param("paidStatus") PaymentStatus paidStatus,
            @Param("targetStatus") OrderStatus targetStatus,
            @Param("shippedAt") LocalDateTime shippedAt,
            @Param("deliveredAt") LocalDateTime deliveredAt,
            @Param("now") LocalDateTime now
    );
}
