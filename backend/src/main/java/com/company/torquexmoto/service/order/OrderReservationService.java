package com.company.torquexmoto.service.order;

import com.company.torquexmoto.config.PaymentProperties;
import com.company.torquexmoto.dto.order.request.CheckoutItemRequest;
import com.company.torquexmoto.dto.order.request.CheckoutMode;
import com.company.torquexmoto.dto.order.request.CheckoutRequest;
import com.company.torquexmoto.entity.cart.Cart;
import com.company.torquexmoto.entity.cart.CartItem;
import com.company.torquexmoto.entity.common.enums.OrderStatus;
import com.company.torquexmoto.entity.common.enums.PaymentStatus;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.order.OrderItem;
import com.company.torquexmoto.entity.product.Product;
import com.company.torquexmoto.entity.product.ProductVariant;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.entity.user.UserAddress;
import com.company.torquexmoto.exception.ConflictException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.repository.cart.CartItemRepository;
import com.company.torquexmoto.repository.cart.CartRepository;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.product.ProductVariantRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.service.pricing.PricingUtil;
import com.company.torquexmoto.service.user.UserAddressService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderReservationService {

    private final UserRepository userRepository;
    private final UserAddressService userAddressService;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductVariantRepository productVariantRepository;
    private final OrderRepository orderRepository;
    private final PaymentProperties paymentProperties;

    @Transactional
    public Order reserveAndCreateOrder(Principal principal, CheckoutRequest request) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        User user = userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));

        UserAddress address = userAddressService.requireOwnedAddress(user, request.getAddressId());
        String formattedAddress = userAddressService.formatFullAddress(address);

        // Merge duplicate variantIds and sort ascending to ensure deterministic lock order
        TreeMap<Integer, Integer> mergedQuantities = new TreeMap<>();
        for (CheckoutItemRequest itemReq : request.getItems()) {
            if (itemReq.getVariantId() == null || itemReq.getQuantity() == null || itemReq.getQuantity() <= 0) {
                throw new IllegalArgumentException("Variant ID and positive quantity are required");
            }
            mergedQuantities.merge(itemReq.getVariantId(), itemReq.getQuantity(), (a, b) -> {
                try {
                    return Math.addExact(a, b);
                } catch (ArithmeticException ex) {
                    throw new IllegalArgumentException("Requested quantity is too large");
                }
            });
        }

        Cart userCart = null;
        if (request.getMode() == CheckoutMode.CART) {
            userCart = cartRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new IllegalArgumentException("Your cart is empty"));
            Map<Integer, CartItem> cartMap = cartItemRepository.findByCartId(userCart.getId()).stream()
                    .collect(Collectors.toMap(ci -> ci.getVariant().getId(), Function.identity()));
            for (Map.Entry<Integer, Integer> entry : mergedQuantities.entrySet()) {
                CartItem cartItem = cartMap.get(entry.getKey());
                if (cartItem == null) {
                    throw new IllegalArgumentException("Variant " + entry.getKey() + " is no longer in your cart");
                }
                if (entry.getValue() > cartItem.getQuantity()) {
                    throw new IllegalArgumentException(
                            "Requested quantity exceeds quantity in cart for variant " + entry.getKey()
                    );
                }
            }
        }

        Map<Integer, ProductVariant> variantMap = productVariantRepository.findByIdIn(mergedQuantities.keySet())
                .stream()
                .collect(Collectors.toMap(ProductVariant::getId, Function.identity()));

        List<OrderItem> orderItems = new ArrayList<>();
        BigDecimal totalUsd = BigDecimal.ZERO;

        for (Map.Entry<Integer, Integer> entry : mergedQuantities.entrySet()) {
            Integer variantId = entry.getKey();
            int qty = entry.getValue();

            ProductVariant variant = variantMap.get(variantId);
            if (variant == null) {
                throw new ResourceNotFoundException("ProductVariant", "id", variantId);
            }
            Product product = variant.getProduct();
            if (product == null || !Boolean.TRUE.equals(product.getIsActive()) || !Boolean.TRUE.equals(variant.getIsActive())) {
                throw new IllegalArgumentException("Selected motorcycle variant is no longer active: " + variant.getSku());
            }

            int updated = productVariantRepository.decrementStockIfAvailable(variantId, qty);
            if (updated != 1) {
                throw new ConflictException("Insufficient stock for SKU " + variant.getSku());
            }

            BigDecimal unitPrice = PricingUtil.computeUnitPrice(product, variant);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(qty));
            totalUsd = totalUsd.add(lineTotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setVariant(variant);
            orderItem.setQuantity(qty);
            orderItem.setPrice(unitPrice);
            orderItems.add(orderItem);
        }

        long amountVnd = PricingUtil.toVndAmount(totalUsd, paymentProperties.getUsdToVndRate());
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = now.plusHours(paymentProperties.getOrderHoldHours());

        Order order = Order.builder()
                .user(user)
                .orderDate(now)
                .totalAmount(totalUsd)
                .amountVnd(amountVnd)
                .shippingFee(BigDecimal.ZERO)
                .orderStatus(OrderStatus.PENDING)
                .paymentStatus(PaymentStatus.UNPAID)
                .paymentMethod("PAYOS_VIETQR")
                .receiverName(address.getReceiverName())
                .receiverPhone(address.getReceiverPhone())
                .shippingAddress(formattedAddress)
                .note(request.getNote() != null && !request.getNote().isBlank() ? request.getNote().trim() : null)
                .expiresAt(expiresAt)
                .needsManualRefund(false)
                .build();

        for (OrderItem orderItem : orderItems) {
            orderItem.setOrder(order);
        }
        order.setOrderItems(orderItems);

        Order savedOrder = orderRepository.save(order);

        if (request.getMode() == CheckoutMode.CART && userCart != null) {
            cartItemRepository.deleteByCartIdAndVariantIdIn(userCart.getId(), mergedQuantities.keySet());
        }

        return savedOrder;
    }
}
