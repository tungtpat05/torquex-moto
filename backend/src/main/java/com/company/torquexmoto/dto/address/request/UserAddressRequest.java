package com.company.torquexmoto.dto.address.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserAddressRequest {
    @NotBlank(message = "Receiver name is required")
    @Size(max = 100, message = "Receiver name must not exceed 100 characters")
    private String receiverName;

    @NotBlank(message = "Receiver phone is required")
    @Size(max = 20, message = "Receiver phone must not exceed 20 characters")
    @Pattern(regexp = "^[0-9+\\-\\s()]{8,20}$", message = "Invalid phone number format")
    private String receiverPhone;

    @NotBlank(message = "Province/City is required")
    @Size(max = 100, message = "Province/City must not exceed 100 characters")
    private String provinceCity;

    @NotBlank(message = "District is required")
    @Size(max = 100, message = "District must not exceed 100 characters")
    private String district;

    @NotBlank(message = "Ward is required")
    @Size(max = 100, message = "Ward must not exceed 100 characters")
    private String ward;

    @NotBlank(message = "Detail address is required")
    @Size(max = 255, message = "Detail address must not exceed 255 characters")
    private String detailAddress;

    private Boolean isDefault = false;
}
