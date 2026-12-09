package com.company.torquexmoto.mapper.chat;

import com.company.torquexmoto.dto.chat.response.ChatContextSnapshotDto;
import com.company.torquexmoto.dto.chat.response.ChatConversationResponse;
import com.company.torquexmoto.dto.chat.response.ChatMessageResponse;
import com.company.torquexmoto.dto.chat.response.ChatParticipantSummaryDto;
import com.company.torquexmoto.dto.chat.response.ProductCardSnapshotDto;
import com.company.torquexmoto.entity.chat.ChatConversation;
import com.company.torquexmoto.entity.chat.ChatMessage;
import com.company.torquexmoto.entity.common.enums.ChatContextType;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.product.Product;
import com.company.torquexmoto.entity.user.User;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ChatMapper {

    private final ObjectMapper objectMapper;

    public ChatParticipantSummaryDto toParticipantSummary(User user) {
        if (user == null) {
            return null;
        }
        return ChatParticipantSummaryDto.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole() != null ? user.getRole().name() : null)
                .build();
    }

    public ProductCardSnapshotDto toProductSnapshot(Product product) {
        if (product == null) {
            return null;
        }
        return ProductCardSnapshotDto.builder()
                .id(product.getId())
                .productName(product.getProductName())
                .slug(product.getSlug())
                .brandName(product.getBrand() != null ? product.getBrand().getBrandName() : null)
                .categoryName(product.getCategory() != null ? product.getCategory().getCategoryName() : null)
                .basePrice(product.getBasePrice())
                .discountPrice(product.getDiscountPrice())
                .thumbnail(product.getThumbnail())
                .build();
    }

    public ChatContextSnapshotDto toContextSnapshot(ChatConversation conversation, Product product, Order order) {
        ChatContextType contextType = conversation.getContextType() != null
                ? conversation.getContextType()
                : ChatContextType.GENERAL;
        ChatContextSnapshotDto.ChatContextSnapshotDtoBuilder builder = ChatContextSnapshotDto.builder()
                .contextType(contextType)
                .contextId(conversation.getContextId());

        if (contextType == ChatContextType.PRODUCT && product != null) {
            builder.product(toProductSnapshot(product));
        } else if (contextType == ChatContextType.ORDER && order != null) {
            builder.orderStatus(order.getOrderStatus() != null ? order.getOrderStatus().name() : null);
            builder.orderTotalAmount(order.getTotalAmount());
            builder.orderDate(order.getOrderDate());
        }
        return builder.build();
    }

    public ChatConversationResponse toConversationResponse(
            ChatConversation conversation,
            ChatContextSnapshotDto contextDetail
    ) {
        return ChatConversationResponse.builder()
                .id(conversation.getId())
                .customer(toParticipantSummary(conversation.getCustomer()))
                .assignedStaff(toParticipantSummary(conversation.getAssignedStaff()))
                .contextType(conversation.getContextType())
                .contextId(conversation.getContextId())
                .contextDetail(contextDetail)
                .status(conversation.getStatus())
                .lastMessageAt(conversation.getLastMessageAt())
                .lastMessagePreview(conversation.getLastMessagePreview())
                .customerUnreadCount(conversation.getCustomerUnreadCount())
                .staffUnreadCount(conversation.getStaffUnreadCount())
                .createdAt(conversation.getCreatedAt())
                .updatedAt(conversation.getUpdatedAt())
                .build();
    }

    public ChatMessageResponse toMessageResponse(ChatMessage message) {
        String senderName = "TorqueX System";
        Integer senderId = null;
        if ("SYSTEM".equalsIgnoreCase(message.getSenderRole())) {
            senderName = "TorqueX Support";
            senderId = message.getSender() != null ? message.getSender().getId() : null;
        } else if (message.getSender() != null) {
            senderId = message.getSender().getId();
            senderName = message.getSender().getFullName();
        }

        return ChatMessageResponse.builder()
                .id(message.getId())
                .conversationId(message.getConversation().getId())
                .senderId(senderId)
                .senderName(senderName)
                .senderRole(message.getSenderRole())
                .messageType(message.getMessageType())
                .content(message.getContent())
                .attachmentUrl(message.getAttachmentUrl())
                .attachmentPublicId(message.getAttachmentPublicId())
                .productSnapshot(parseProductSnapshot(message.getMetadataJson()))
                .isRead(Boolean.TRUE.equals(message.getIsRead()))
                .createdAt(message.getCreatedAt())
                .build();
    }

    public String serializeProductSnapshot(ProductCardSnapshotDto snapshot) {
        if (snapshot == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Failed to serialize product card snapshot");
        }
    }

    public ProductCardSnapshotDto parseProductSnapshot(String metadataJson) {
        if (metadataJson == null || metadataJson.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(metadataJson, ProductCardSnapshotDto.class);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }
}
