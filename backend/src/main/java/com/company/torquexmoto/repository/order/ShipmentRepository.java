package com.company.torquexmoto.repository.order;

import com.company.torquexmoto.entity.order.Shipment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ShipmentRepository extends JpaRepository<Shipment, Integer> {
    Optional<Shipment> findByOrderId(Integer orderId);

    boolean existsByOrderId(Integer orderId);
}
