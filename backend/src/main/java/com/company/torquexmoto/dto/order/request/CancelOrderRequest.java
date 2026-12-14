package com.company.torquexmoto.dto.order.request;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CancelOrderRequest {
    @Size(max = 500, message = "Cancellation reason must not exceed 500 characters")
    private String reason;
}
