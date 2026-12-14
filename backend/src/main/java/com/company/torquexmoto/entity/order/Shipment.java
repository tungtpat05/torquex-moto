package com.company.torquexmoto.entity.order;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "shipment")
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Shipment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    // OneToOne: Order <-> Shipment
    @OneToOne
    @JoinColumn(name = "order_id", unique = true, nullable = false)
    private Order order;

    private String trackingNumber;
    private String shippingProvider;
    private String shippingStatus;
    private String deliveryNote;
    private LocalDateTime shippedDate;
    private LocalDateTime deliveredDate;
    private LocalDateTime estimatedDeliveryDate;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}