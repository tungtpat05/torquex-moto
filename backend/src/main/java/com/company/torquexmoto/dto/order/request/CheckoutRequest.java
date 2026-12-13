package com.company.torquexmoto.dto.order.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CheckoutRequest {
    @NotNull(message = "Checkout mode is required")
    private CheckoutMode mode;

    @NotEmpty(message = "At least one item is required for checkout")
    @Valid
    private List<CheckoutItemRequest> items;

    @NotNull(message = "Delivery address ID is required")
    private Integer addressId;

    @Size(max = 500, message = "Order note must not exceed 500 characters")
    private String note;
}
