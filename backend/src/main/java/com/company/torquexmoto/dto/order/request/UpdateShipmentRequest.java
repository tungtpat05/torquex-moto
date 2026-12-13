package com.company.torquexmoto.dto.order.request;

import com.company.torquexmoto.entity.common.enums.ShipmentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateShipmentRequest {
    @NotNull(message = "Target shipment status is required")
    private ShipmentStatus shippingStatus;

    @Size(max = 100, message = "Tracking / driver reference must not exceed 100 characters")
    private String trackingNumber;

    private LocalDateTime estimatedDeliveryDate;

    @Size(max = 500, message = "Delivery note must not exceed 500 characters")
    private String deliveryNote;
}
