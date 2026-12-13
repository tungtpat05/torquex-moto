/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */
package com.company.torquexmoto.repository.cart;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.company.torquexmoto.entity.cart.CartItem;

/**
 *
 * @author nguye
 */
@Repository
public interface CartItemRepository extends JpaRepository<CartItem, Integer>{
    Optional<CartItem> findByCartIdAndVariantId(Integer cartId, Integer variantId);
    List<CartItem> findByCartId(Integer cartId);

    @Modifying
    @Query("DELETE FROM CartItem ci WHERE ci.cart.id = :cartId AND ci.variant.id IN :variantIds")
    int deleteByCartIdAndVariantIdIn(@Param("cartId") Integer cartId, @Param("variantIds") Collection<Integer> variantIds);
}
