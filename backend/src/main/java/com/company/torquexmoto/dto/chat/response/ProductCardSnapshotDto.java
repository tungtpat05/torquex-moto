package com.company.torquexmoto.dto.chat.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductCardSnapshotDto {
    private Integer id;
    private String productName;
    private String slug;
    private String brandName;
    private String categoryName;
    private BigDecimal basePrice;
    private BigDecimal discountPrice;
    private String thumbnail;
}
