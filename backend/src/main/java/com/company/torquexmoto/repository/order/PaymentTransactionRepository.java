package com.company.torquexmoto.repository.order;

import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {

    Optional<PaymentTransaction> findByPayosOrderCode(Long payosOrderCode);

    boolean existsByPayosOrderCode(Long payosOrderCode);

    Optional<PaymentTransaction> findFirstByOrderIdOrderByCreatedAtDescIdDesc(Integer orderId);

    List<PaymentTransaction> findByOrderIdOrderByCreatedAtDescIdDesc(Integer orderId);

    Optional<PaymentTransaction> findFirstByOrderIdAndStatusAndExpiredAtAfterOrderByCreatedAtDescIdDesc(
            Integer orderId,
            PaymentTransactionStatus status,
            LocalDateTime now
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE PaymentTransaction t
            SET t.status = :paidStatus,
                t.paidAt = :paidAt,
                t.providerReference = :reference,
                t.rawWebhookPayload = :rawPayload,
                t.updatedAt = :paidAt
            WHERE t.id = :id
              AND t.status = :pendingStatus
            """)
    int markPaidIfPending(
            @Param("id") Long id,
            @Param("pendingStatus") PaymentTransactionStatus pendingStatus,
            @Param("paidStatus") PaymentTransactionStatus paidStatus,
            @Param("paidAt") LocalDateTime paidAt,
            @Param("reference") String reference,
            @Param("rawPayload") String rawPayload
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE PaymentTransaction t
            SET t.status = :targetStatus,
                t.updatedAt = :now
            WHERE t.id IN :ids
              AND t.status = :pendingStatus
            """)
    int markTerminalStatusIfPending(
            @Param("ids") List<Long> ids,
            @Param("pendingStatus") PaymentTransactionStatus pendingStatus,
            @Param("targetStatus") PaymentTransactionStatus targetStatus,
            @Param("now") LocalDateTime now
    );
}
