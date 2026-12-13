package com.company.torquexmoto.repository.product;

import com.company.torquexmoto.entity.product.ProductVariant;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProductVariantRepository extends JpaRepository<ProductVariant, Integer> {
    @EntityGraph(attributePaths = {"color", "product"})
    List<ProductVariant> findByProductId(Integer productId);

    @EntityGraph(attributePaths = {"color", "product"})
    List<ProductVariant> findByProductIdIn(List<Integer> productIds);

    @EntityGraph(attributePaths = {"color", "product"})
    List<ProductVariant> findByIdIn(Collection<Integer> ids);

    Optional<ProductVariant> findBySku(String sku);
    List<ProductVariant> findByProductIdAndIsActive(Integer productId, Boolean isActive);

    boolean existsBySku(String sku);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE ProductVariant v
            SET v.stockQuantity = v.stockQuantity - :qty
            WHERE v.id = :variantId
              AND v.isActive = true
              AND v.stockQuantity >= :qty
            """)
    int decrementStockIfAvailable(@Param("variantId") Integer variantId, @Param("qty") int qty);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE ProductVariant v SET v.stockQuantity = v.stockQuantity + :qty WHERE v.id = :variantId")
    int restoreStock(@Param("variantId") Integer variantId, @Param("qty") int qty);
}

