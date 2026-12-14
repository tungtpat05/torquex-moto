package com.company.torquexmoto.mapper.order;

import com.company.torquexmoto.config.PaymentProperties;
import com.company.torquexmoto.dto.order.response.*;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.OrderItem;
import com.company.torquexmoto.entity.order.PaymentTransaction;
import com.company.torquexmoto.entity.order.Shipment;
import com.company.torquexmoto.entity.product.Product;
import com.company.torquexmoto.entity.product.ProductVariant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
@RequiredArgsConstructor
public class OrderMapper {

    private final PaymentProperties paymentProperties;

    public OrderSummaryResponse toSummary(Order order) {
        List<OrderItem> items = order.getOrderItems() != null ? order.getOrderItems() : List.of();
        int totalItems = items.stream().mapToInt(i -> i.getQuantity() == null ? 0 : i.getQuantity()).sum();
        String firstProductName = null;
        String firstThumb = null;
        if (!items.isEmpty() && items.get(0).getVariant() != null) {
            ProductVariant v = items.get(0).getVariant();
            Product p = v.getProduct();
            firstProductName = p != null ? p.getProductName() : v.getSku();
            firstThumb = v.getVariantImage() != null && !v.getVariantImage().isBlank()
                    ? v.getVariantImage()
                    : (p != null ? p.getThumbnail() : null);
        }

        return OrderSummaryResponse.builder()
                .id(order.getId())
                .orderDate(order.getOrderDate())
                .totalAmount(order.getTotalAmount())
                .amountVnd(order.getAmountVnd())
                .shippingFee(order.getShippingFee())
                .orderStatus(order.getOrderStatus())
                .paymentStatus(order.getPaymentStatus())
                .shipmentStatus(order.getShipment() != null ? order.getShipment().getShippingStatus() : null)
                .receiverName(order.getReceiverName())
                .receiverPhone(order.getReceiverPhone())
                .shippingAddress(order.getShippingAddress())
                .itemCount(totalItems)
                .firstProductName(firstProductName)
                .firstProductThumbnail(firstThumb)
                .expiresAt(order.getExpiresAt())
                .needsManualRefund(Boolean.TRUE.equals(order.getNeedsManualRefund()))
                .customerEmail(order.getUser() != null ? order.getUser().getEmail() : null)
                .customerName(order.getUser() != null ? order.getUser().getFullName() : null)
                .build();
    }

    public OrderDetailResponse toDetail(Order order, PaymentTransaction activePayment, String paymentWarning) {
        List<OrderItemResponse> itemResponses = order.getOrderItems() == null
                ? List.of()
                : order.getOrderItems().stream().map(this::toItemResponse).toList();

        return OrderDetailResponse.builder()
                .id(order.getId())
                .orderDate(order.getOrderDate())
                .totalAmount(order.getTotalAmount())
                .amountVnd(order.getAmountVnd())
                .usdToVndRate(paymentProperties.getUsdToVndRate())
                .shippingFee(order.getShippingFee())
                .orderStatus(order.getOrderStatus())
                .paymentStatus(order.getPaymentStatus())
                .paymentMethod(order.getPaymentMethod())
                .receiverName(order.getReceiverName())
                .receiverPhone(order.getReceiverPhone())
                .shippingAddress(order.getShippingAddress())
                .note(order.getNote())
                .expiresAt(order.getExpiresAt())
                .confirmedAt(order.getConfirmedAt())
                .shippedAt(order.getShippedAt())
                .deliveredAt(order.getDeliveredAt())
                .cancelledAt(order.getCancelledAt())
                .cancelReason(order.getCancelReason())
                .needsManualRefund(Boolean.TRUE.equals(order.getNeedsManualRefund()))
                .customerEmail(order.getUser() != null ? order.getUser().getEmail() : null)
                .customerName(order.getUser() != null ? order.getUser().getFullName() : null)
                .items(itemResponses)
                .shipment(toShipmentResponse(order.getShipment()))
                .activePayment(toPaymentResponse(activePayment))
                .paymentWarning(paymentWarning)
                .build();
    }

    private OrderItemResponse toItemResponse(OrderItem item) {
        ProductVariant variant = item.getVariant();
        Product product = variant != null ? variant.getProduct() : null;
        BigDecimal price = item.getPrice() != null ? item.getPrice() : BigDecimal.ZERO;
        int qty = item.getQuantity() != null ? item.getQuantity() : 0;
        String thumb = null;
        if (variant != null) {
            thumb = variant.getVariantImage() != null && !variant.getVariantImage().isBlank()
                    ? variant.getVariantImage()
                    : (product != null ? product.getThumbnail() : null);
        }

        return OrderItemResponse.builder()
                .id(item.getId())
                .productId(product != null ? product.getId() : null)
                .variantId(variant != null ? variant.getId() : null)
                .productName(product != null ? product.getProductName() : null)
                .sku(variant != null ? variant.getSku() : null)
                .colorName(variant != null && variant.getColor() != null ? variant.getColor().getColorName() : null)
                .thumbnail(thumb)
                .quantity(qty)
                .price(price)
                .lineTotal(price.multiply(BigDecimal.valueOf(qty)))
                .build();
    }

    public ShipmentResponse toShipmentResponse(Shipment shipment) {
        if (shipment == null) {
            return null;
        }
        return ShipmentResponse.builder()
                .id(shipment.getId())
                .trackingNumber(shipment.getTrackingNumber())
                .shippingProvider(shipment.getShippingProvider())
                .shippingStatus(shipment.getShippingStatus())
                .deliveryNote(shipment.getDeliveryNote())
                .shippedDate(shipment.getShippedDate())
                .deliveredDate(shipment.getDeliveredDate())
                .estimatedDeliveryDate(shipment.getEstimatedDeliveryDate())
                .build();
    }

    public PaymentTransactionResponse toPaymentResponse(PaymentTransaction txn) {
        if (txn == null) {
            return null;
        }
        return PaymentTransactionResponse.builder()
                .id(txn.getId())
                .payosOrderCode(txn.getPayosOrderCode())
                .paymentLinkId(txn.getPaymentLinkId())
                .amountVnd(txn.getAmountVnd())
                .description(txn.getDescription())
                .checkoutUrl(txn.getCheckoutUrl())
                .qrCode(txn.getQrCode())
                .accountNumber(txn.getAccountNumber())
                .accountName(txn.getAccountName())
                .bin(txn.getBin())
                .status(txn.getStatus())
                .providerReference(txn.getProviderReference())
                .expiredAt(txn.getExpiredAt())
                .paidAt(txn.getPaidAt())
                .build();
    }
}
