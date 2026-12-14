package com.company.torquexmoto.entity.order;

import com.company.torquexmoto.entity.common.enums.PaymentTransactionStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transaction")
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class PaymentTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(name = "payos_order_code", nullable = false, unique = true)
    private Long payosOrderCode;

    private String paymentLinkId;

    @Column(name = "amount_vnd", nullable = false)
    private Long amountVnd;

    @Column(nullable = false)
    private String description;

    private String checkoutUrl;

    @Column(columnDefinition = "NVARCHAR(MAX)")
    private String qrCode;

    private String accountNumber;
    private String accountName;
    private String bin;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private PaymentTransactionStatus status = PaymentTransactionStatus.PENDING;

    private String providerReference;

    @Column(columnDefinition = "NVARCHAR(MAX)")
    private String rawWebhookPayload;

    @Column(nullable = false)
    private LocalDateTime expiredAt;

    private LocalDateTime paidAt;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
