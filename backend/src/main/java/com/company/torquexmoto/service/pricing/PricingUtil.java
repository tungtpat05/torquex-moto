package com.company.torquexmoto.service.pricing;

import com.company.torquexmoto.entity.product.Product;
import com.company.torquexmoto.entity.product.ProductVariant;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class PricingUtil {
    public static final long MIN_PAYOS_AMOUNT_VND = 2000L;

    private PricingUtil() {
    }

    public static BigDecimal computeUnitPrice(Product product, ProductVariant variant) {
        if (product == null || product.getBasePrice() == null) {
            throw new IllegalArgumentException("Product price is missing");
        }
        BigDecimal effectiveBase = product.getBasePrice();
        BigDecimal discountPrice = product.getDiscountPrice();
        if (discountPrice != null
                && discountPrice.compareTo(BigDecimal.ZERO) > 0
                && discountPrice.compareTo(effectiveBase) < 0) {
            effectiveBase = discountPrice;
        }
        BigDecimal additionalPrice = variant != null && variant.getAdditionalPrice() != null
                ? variant.getAdditionalPrice()
                : BigDecimal.ZERO;
        return effectiveBase.add(additionalPrice);
    }

    public static long toVndAmount(BigDecimal usdAmount, long usdToVndRate) {
        if (usdAmount == null) {
            throw new IllegalArgumentException("Order total amount is required");
        }
        if (usdToVndRate <= 0) {
            throw new IllegalArgumentException("USD to VND rate must be positive");
        }
        long amountVnd = usdAmount
                .multiply(BigDecimal.valueOf(usdToVndRate))
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();
        if (amountVnd < MIN_PAYOS_AMOUNT_VND) {
            throw new IllegalArgumentException(
                    "Payable VND amount (" + amountVnd + ") must be at least " + MIN_PAYOS_AMOUNT_VND + " VND"
            );
        }
        return amountVnd;
    }
}
