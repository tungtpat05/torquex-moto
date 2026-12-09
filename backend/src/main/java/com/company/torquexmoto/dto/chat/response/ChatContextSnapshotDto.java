package com.company.torquexmoto.dto.chat.response;

import com.company.torquexmoto.entity.common.enums.ChatContextType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatContextSnapshotDto {
    private ChatContextType contextType;
    private Integer contextId;
    private ProductCardSnapshotDto product;
    private String orderStatus;
    private BigDecimal orderTotalAmount;
    private LocalDateTime orderDate;
}
