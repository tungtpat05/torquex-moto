package com.company.torquexmoto.service.chat;

import com.company.torquexmoto.dto.chat.request.ChatConversationCreateRequest;
import com.company.torquexmoto.dto.chat.request.ChatMessageSendRequest;
import com.company.torquexmoto.dto.chat.response.ChatContextSnapshotDto;
import com.company.torquexmoto.dto.chat.response.ChatConversationResponse;
import com.company.torquexmoto.dto.chat.response.ChatMessageResponse;
import com.company.torquexmoto.dto.chat.response.ChatParticipantSummaryDto;
import com.company.torquexmoto.dto.chat.response.ChatReadReceiptDto;
import com.company.torquexmoto.dto.chat.response.ChatSocketEventResponse;
import com.company.torquexmoto.dto.chat.response.ChatStaffSummaryResponse;
import com.company.torquexmoto.dto.chat.response.ProductCardSnapshotDto;
import com.company.torquexmoto.entity.chat.ChatConversation;
import com.company.torquexmoto.entity.chat.ChatMessage;
import com.company.torquexmoto.entity.common.enums.ChatContextType;
import com.company.torquexmoto.entity.common.enums.ChatMessageType;
import com.company.torquexmoto.entity.common.enums.ConversationStatus;
import com.company.torquexmoto.entity.common.enums.Role;
import com.company.torquexmoto.entity.order.Order;
import com.company.torquexmoto.entity.product.Product;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.exception.ConflictException;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.mapper.chat.ChatMapper;
import com.company.torquexmoto.repository.chat.ChatConversationRepository;
import com.company.torquexmoto.repository.chat.ChatMessageRepository;
import com.company.torquexmoto.repository.order.OrderRepository;
import com.company.torquexmoto.repository.product.ProductRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatService {

    private static final String STAFF_INBOX_TOPIC = "/topic/staff.inbox";
    private static final String USER_CHAT_QUEUE = "/queue/chat.messages";
    private static final List<ConversationStatus> OPEN_STATUSES = List.of(
            ConversationStatus.WAITING,
            ConversationStatus.ACTIVE
    );
    private static final Pattern SAFE_IMAGE_URL_PATTERN =
            Pattern.compile("^(https?://.+|/images/.+)$", Pattern.CASE_INSENSITIVE);
    private static final int MAX_PREVIEW_LENGTH = 240;

    private final ChatConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final ChatMapper chatMapper;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public ChatConversationResponse createOrGetOpenConversation(ChatConversationCreateRequest request, Principal principal) {
        User customer = requireActiveUser(principal);
        if (customer.getRole() != Role.CUSTOMER) {
            throw new AccessDeniedException("Only customer accounts can start support conversations");
        }

        ChatContextType requestedContext = request != null && request.getContextType() != null
                ? request.getContextType()
                : ChatContextType.GENERAL;
        Integer rawContextId = request != null ? request.getContextId() : null;
        final Integer requestedContextId = requestedContext == ChatContextType.GENERAL ? null : rawContextId;
        String initialMessage = request != null ? trimToNull(request.getInitialMessage()) : null;
        boolean attachCard = request == null || request.getAttachProductCard() == null || request.getAttachProductCard();

        Product contextProduct = null;
        if (requestedContext == ChatContextType.PRODUCT) {
            if (requestedContextId == null) {
                throw new IllegalArgumentException("Product ID is required for PRODUCT chat context");
            }
            contextProduct = productRepository.findById(requestedContextId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product", "id", requestedContextId));
        } else if (requestedContext == ChatContextType.ORDER) {
            if (requestedContextId == null) {
                throw new IllegalArgumentException("Order ID is required for ORDER chat context");
            }
            Order order = orderRepository.findById(requestedContextId)
                    .orElseThrow(() -> new ResourceNotFoundException("Order", "id", requestedContextId));
            if (!Objects.equals(order.getUser().getId(), customer.getId())) {
                throw new AccessDeniedException("You cannot reference an order that does not belong to you");
            }
        }

        Optional<ChatConversation> existingOpt = conversationRepository
                .findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(customer.getId(), OPEN_STATUSES);

        if (existingOpt.isPresent()) {
            ChatConversation existing = existingOpt.get();
            boolean changed = false;

            if (requestedContext == ChatContextType.PRODUCT
                    && contextProduct != null
                    && (existing.getContextType() != ChatContextType.PRODUCT
                    || !Objects.equals(existing.getContextId(), requestedContextId))) {
                existing.setContextType(ChatContextType.PRODUCT);
                existing.setContextId(requestedContextId);
                changed = true;

                if (attachCard) {
                    ChatMessage cardMsg = appendAndSaveMessage(
                            existing,
                            customer,
                            ChatMessageType.PRODUCT_CARD,
                            null,
                            null,
                            null,
                            contextProduct
                    );
                    dispatchMessageEvent(existing, chatMapper.toMessageResponse(cardMsg));
                }
            } else if (requestedContext == ChatContextType.ORDER
                    && (existing.getContextType() != ChatContextType.ORDER
                    || !Objects.equals(existing.getContextId(), requestedContextId))) {
                existing.setContextType(ChatContextType.ORDER);
                existing.setContextId(requestedContextId);
                changed = true;
            }

            if (initialMessage != null) {
                ChatMessage textMsg = appendAndSaveMessage(
                        existing,
                        customer,
                        ChatMessageType.TEXT,
                        initialMessage,
                        null,
                        null,
                        null
                );
                changed = true;
                dispatchMessageEvent(existing, chatMapper.toMessageResponse(textMsg));
            }

            if (changed) {
                existing = conversationRepository.save(existing);
            }
            return enrichSingleConversation(existing);
        }

        ChatConversation created = ChatConversation.builder()
                .customer(customer)
                .contextType(requestedContext)
                .contextId(requestedContextId)
                .status(ConversationStatus.WAITING)
                .customerUnreadCount(0)
                .staffUnreadCount(0)
                .build();

        try {
            created = conversationRepository.save(created);
        } catch (DataIntegrityViolationException ex) {
            ChatConversation concurrent = conversationRepository
                    .findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(customer.getId(), OPEN_STATUSES)
                    .orElseThrow(() -> ex);
            return enrichSingleConversation(concurrent);
        }

        boolean needsUpdate = false;
        if (requestedContext == ChatContextType.PRODUCT && contextProduct != null && attachCard) {
            appendAndSaveMessage(
                    created,
                    customer,
                    ChatMessageType.PRODUCT_CARD,
                    null,
                    null,
                    null,
                    contextProduct
            );
            needsUpdate = true;
        }
        if (initialMessage != null) {
            appendAndSaveMessage(
                    created,
                    customer,
                    ChatMessageType.TEXT,
                    initialMessage,
                    null,
                    null,
                    null
            );
            needsUpdate = true;
        }
        if (needsUpdate) {
            created = conversationRepository.save(created);
        }

        ChatConversationResponse response = enrichSingleConversation(created);
        publishStaffInboxEvent("NEW_CONVERSATION", response.getId(), response);
        return response;
    }

    @Transactional(readOnly = true)
    public Page<ChatConversationResponse> getMyConversations(Principal principal, int page, int size) {
        User user = requireActiveUser(principal);
        Pageable pageable = PageRequest.of(Math.max(0, page), clampPageSize(size, 20));
        Page<ChatConversation> convPage = conversationRepository.findCustomerConversations(user.getId(), pageable);
        return toEnrichedPage(convPage);
    }

    @Transactional(readOnly = true)
    public ChatConversationResponse getConversationDetail(Long conversationId, Principal principal) {
        User caller = requireActiveUser(principal);
        ChatConversation conv = getConversationEntity(conversationId);
        authorizeConversationAccess(conv, caller);
        return enrichSingleConversation(conv);
    }

    @Transactional(readOnly = true)
    public Page<ChatMessageResponse> getMessages(Long conversationId, Principal principal, int page, int size) {
        User caller = requireActiveUser(principal);
        ChatConversation conv = getConversationEntity(conversationId);
        authorizeConversationAccess(conv, caller);
        Pageable pageable = PageRequest.of(Math.max(0, page), clampPageSize(size, 30));
        return messageRepository.findConversationMessages(conversationId, pageable)
                .map(chatMapper::toMessageResponse);
    }

    @Transactional(readOnly = true)
    public ChatStaffSummaryResponse getStaffSummary(Principal principal) {
        User staff = requireActiveUser(principal);
        requireStaffOrAdmin(staff);

        return ChatStaffSummaryResponse.builder()
                .waitingCount(conversationRepository.countByStatus(ConversationStatus.WAITING))
                .myActiveCount(conversationRepository.countByAssignedStaffIdAndStatus(staff.getId(), ConversationStatus.ACTIVE))
                .myUnreadCount(conversationRepository.sumActiveUnreadForStaff(staff.getId()))
                .closedCount(conversationRepository.countByStatus(ConversationStatus.CLOSED))
                .build();
    }

    @Transactional(readOnly = true)
    public List<ChatParticipantSummaryDto> getAssignableStaff() {
        return userRepository.findByRoleAndIsActiveTrueOrderByFullNameAsc(Role.STAFF).stream()
                .map(chatMapper::toParticipantSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<ChatConversationResponse> getStaffConversations(String tab, Principal principal, int page, int size) {
        User staff = requireActiveUser(principal);
        requireStaffOrAdmin(staff);

        Pageable pageable = PageRequest.of(Math.max(0, page), clampPageSize(size, 20));
        String normalizedTab = tab == null ? "WAITING" : tab.trim().toUpperCase(Locale.ROOT);

        Page<ChatConversation> convPage = switch (normalizedTab) {
            case "WAITING" -> conversationRepository.findByStatusOrdered(ConversationStatus.WAITING, pageable);
            case "MY_ACTIVE", "ACTIVE" -> conversationRepository.findByAssignedStaffAndStatusOrdered(
                    staff.getId(), ConversationStatus.ACTIVE, pageable);
            case "ALL_ACTIVE" -> conversationRepository.findByStatusOrdered(ConversationStatus.ACTIVE, pageable);
            case "CLOSED" -> conversationRepository.findByStatusOrdered(ConversationStatus.CLOSED, pageable);
            default -> throw new IllegalArgumentException("Invalid chat queue tab: " + tab);
        };

        return toEnrichedPage(convPage);
    }

    @Transactional
    public ChatConversationResponse claimConversation(Long conversationId, Principal principal) {
        User staff = requireActiveUser(principal);
        requireStaffOrAdmin(staff);

        getConversationEntity(conversationId);
        LocalDateTime now = LocalDateTime.now();
        int affected = conversationRepository.claimConversation(conversationId, staff, now);
        if (affected == 0) {
            throw new ConflictException("Conversation has already been claimed or closed.");
        }

        ChatConversation claimed = getConversationEntity(conversationId);
        ChatMessage sysMsg = createAndSaveSystemMessage(claimed, staff, staff.getFullName() + " joined the conversation");
        claimed.setLastMessageAt(sysMsg.getCreatedAt() != null ? sysMsg.getCreatedAt() : now);
        claimed.setLastMessagePreview(truncatePreview(sysMsg.getContent()));
        claimed = conversationRepository.save(claimed);

        ChatConversationResponse response = enrichSingleConversation(claimed);
        ChatMessageResponse sysMsgDto = chatMapper.toMessageResponse(sysMsg);

        publishStaffInboxEvent("CONVERSATION_CLAIMED", claimed.getId(), response);
        publishUserEvent(claimed.getCustomer(), "CONVERSATION_CLAIMED", claimed.getId(), response);
        publishUserEvent(claimed.getCustomer(), "NEW_MESSAGE", claimed.getId(), sysMsgDto);
        publishUserEvent(staff, "NEW_MESSAGE", claimed.getId(), sysMsgDto);

        return response;
    }

    @Transactional
    public ChatConversationResponse transferConversation(Long conversationId, Integer targetStaffId, Principal principal) {
        User caller = requireActiveUser(principal);
        requireStaffOrAdmin(caller);

        ChatConversation conv = getConversationEntity(conversationId);
        if (conv.getStatus() == ConversationStatus.CLOSED) {
            throw new ConflictException("Cannot transfer a closed conversation");
        }
        if (conv.getStatus() == ConversationStatus.WAITING || conv.getAssignedStaff() == null) {
            throw new ConflictException("Claim the conversation before transferring it");
        }

        boolean isAssigned = Objects.equals(conv.getAssignedStaff().getId(), caller.getId());
        if (!isAssigned && caller.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only the assigned staff member or an admin can transfer this conversation");
        }

        User targetStaff = userRepository.findById(targetStaffId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", targetStaffId));
        if (!targetStaff.isEnabled() || (targetStaff.getRole() != Role.STAFF && targetStaff.getRole() != Role.ADMIN)) {
            throw new IllegalArgumentException("Target user is not an active staff member");
        }
        if (Objects.equals(conv.getAssignedStaff().getId(), targetStaff.getId())) {
            throw new IllegalArgumentException("Conversation is already assigned to this staff member");
        }

        User previousStaff = conv.getAssignedStaff();
        conv.setAssignedStaff(targetStaff);

        ChatMessage sysMsg = createAndSaveSystemMessage(
                conv,
                caller,
                caller.getFullName() + " transferred this conversation to " + targetStaff.getFullName()
        );
        conv.setLastMessageAt(sysMsg.getCreatedAt() != null ? sysMsg.getCreatedAt() : LocalDateTime.now());
        conv.setLastMessagePreview(truncatePreview(sysMsg.getContent()));
        conv = conversationRepository.save(conv);

        ChatConversationResponse response = enrichSingleConversation(conv);
        ChatMessageResponse sysMsgDto = chatMapper.toMessageResponse(sysMsg);

        publishStaffInboxEvent("CONVERSATION_TRANSFERRED", conv.getId(), response);
        publishUserEvent(conv.getCustomer(), "CONVERSATION_TRANSFERRED", conv.getId(), response);
        publishUserEvent(previousStaff, "CONVERSATION_TRANSFERRED", conv.getId(), response);
        publishUserEvent(targetStaff, "CONVERSATION_TRANSFERRED", conv.getId(), response);
        publishUserEvent(conv.getCustomer(), "NEW_MESSAGE", conv.getId(), sysMsgDto);
        publishUserEvent(previousStaff, "NEW_MESSAGE", conv.getId(), sysMsgDto);
        publishUserEvent(targetStaff, "NEW_MESSAGE", conv.getId(), sysMsgDto);

        return response;
    }

    @Transactional
    public ChatConversationResponse closeConversation(Long conversationId, Principal principal) {
        User caller = requireActiveUser(principal);
        requireStaffOrAdmin(caller);

        ChatConversation conv = getConversationEntity(conversationId);
        if (conv.getStatus() == ConversationStatus.CLOSED) {
            throw new ConflictException("Conversation is already closed");
        }

        if (conv.getStatus() == ConversationStatus.ACTIVE
                && conv.getAssignedStaff() != null
                && !Objects.equals(conv.getAssignedStaff().getId(), caller.getId())
                && caller.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only the assigned staff member or an admin can close this conversation");
        }

        conv.setStatus(ConversationStatus.CLOSED);
        ChatMessage sysMsg = createAndSaveSystemMessage(conv, caller, caller.getFullName() + " closed this support session");
        conv.setLastMessageAt(sysMsg.getCreatedAt() != null ? sysMsg.getCreatedAt() : LocalDateTime.now());
        conv.setLastMessagePreview(truncatePreview(sysMsg.getContent()));
        conv = conversationRepository.save(conv);

        ChatConversationResponse response = enrichSingleConversation(conv);
        ChatMessageResponse sysMsgDto = chatMapper.toMessageResponse(sysMsg);

        publishStaffInboxEvent("CONVERSATION_CLOSED", conv.getId(), response);
        publishUserEvent(conv.getCustomer(), "CONVERSATION_CLOSED", conv.getId(), response);
        publishUserEvent(conv.getCustomer(), "NEW_MESSAGE", conv.getId(), sysMsgDto);
        if (conv.getAssignedStaff() != null) {
            publishUserEvent(conv.getAssignedStaff(), "CONVERSATION_CLOSED", conv.getId(), response);
            publishUserEvent(conv.getAssignedStaff(), "NEW_MESSAGE", conv.getId(), sysMsgDto);
        }

        return response;
    }

    @Transactional
    public ChatMessageResponse sendMessage(ChatMessageSendRequest request, Principal principal) {
        User sender = requireActiveUser(principal);
        if (request == null || request.getConversationId() == null || request.getMessageType() == null) {
            throw new IllegalArgumentException("Conversation ID and message type are required");
        }
        if (request.getMessageType() == ChatMessageType.SYSTEM) {
            throw new IllegalArgumentException("Clients cannot send SYSTEM messages");
        }

        ChatConversation conv = getConversationEntity(request.getConversationId());
        if (conv.getStatus() == ConversationStatus.CLOSED) {
            throw new IllegalArgumentException("Cannot send messages to a closed conversation");
        }

        if (sender.getRole() == Role.CUSTOMER) {
            if (!Objects.equals(conv.getCustomer().getId(), sender.getId())) {
                throw new AccessDeniedException("You do not have permission to post in this conversation");
            }
        } else {
            if (conv.getStatus() != ConversationStatus.ACTIVE
                    || conv.getAssignedStaff() == null
                    || !Objects.equals(conv.getAssignedStaff().getId(), sender.getId())) {
                throw new AccessDeniedException("Claim this conversation before replying");
            }
        }

        Product cardProduct = null;
        String content = trimToNull(request.getContent());
        String attachmentUrl = trimToNull(request.getAttachmentUrl());
        String attachmentPublicId = trimToNull(request.getAttachmentPublicId());

        switch (request.getMessageType()) {
            case TEXT -> {
                if (content == null || content.length() > 2000) {
                    throw new IllegalArgumentException("Text message must be between 1 and 2000 characters");
                }
            }
            case IMAGE -> {
                if (attachmentUrl == null || !SAFE_IMAGE_URL_PATTERN.matcher(attachmentUrl).matches()) {
                    throw new IllegalArgumentException("A valid image attachment URL is required");
                }
                if (content != null && content.length() > 500) {
                    throw new IllegalArgumentException("Image caption must not exceed 500 characters");
                }
            }
            case PRODUCT_CARD -> {
                if (request.getProductId() == null) {
                    throw new IllegalArgumentException("Product ID is required for PRODUCT_CARD messages");
                }
                cardProduct = productRepository.findById(request.getProductId())
                        .orElseThrow(() -> new ResourceNotFoundException("Product", "id", request.getProductId()));
                if (content != null && content.length() > 500) {
                    throw new IllegalArgumentException("Product note must not exceed 500 characters");
                }
            }
            case SYSTEM -> throw new IllegalArgumentException("Clients cannot send SYSTEM messages");
        }

        ChatMessage savedMsg = appendAndSaveMessage(
                conv,
                sender,
                request.getMessageType(),
                content,
                attachmentUrl,
                attachmentPublicId,
                cardProduct
        );
        conv = conversationRepository.save(conv);

        ChatMessageResponse msgDto = chatMapper.toMessageResponse(savedMsg);
        dispatchMessageEvent(conv, msgDto);
        return msgDto;
    }

    @Transactional
    public void markAsRead(Long conversationId, Principal principal) {
        User reader = requireActiveUser(principal);
        ChatConversation conv = getConversationEntity(conversationId);

        if (reader.getRole() == Role.CUSTOMER) {
            if (!Objects.equals(conv.getCustomer().getId(), reader.getId())) {
                throw new AccessDeniedException("You do not have access to this conversation");
            }
            messageRepository.markReadForCustomer(conversationId);
            conv.setCustomerUnreadCount(0);
            conversationRepository.save(conv);

            if (conv.getAssignedStaff() != null) {
                ChatReadReceiptDto receipt = ChatReadReceiptDto.builder()
                        .conversationId(conversationId)
                        .readerRole(Role.CUSTOMER.name())
                        .readerId(reader.getId())
                        .readAt(LocalDateTime.now())
                        .build();
                publishUserEvent(conv.getAssignedStaff(), "MESSAGE_READ", conversationId, receipt);
            }
            return;
        }

        requireStaffOrAdmin(reader);
        if (conv.getAssignedStaff() == null || !Objects.equals(conv.getAssignedStaff().getId(), reader.getId())) {
            return;
        }

        messageRepository.markReadForStaff(conversationId);
        conv.setStaffUnreadCount(0);
        conversationRepository.save(conv);

        ChatReadReceiptDto receipt = ChatReadReceiptDto.builder()
                .conversationId(conversationId)
                .readerRole(reader.getRole().name())
                .readerId(reader.getId())
                .readAt(LocalDateTime.now())
                .build();
        publishUserEvent(conv.getCustomer(), "MESSAGE_READ", conversationId, receipt);
    }

    private ChatMessage appendAndSaveMessage(
            ChatConversation conv,
            User sender,
            ChatMessageType type,
            String content,
            String attachmentUrl,
            String attachmentPublicId,
            Product productForCard
    ) {
        String metadataJson = null;
        if (type == ChatMessageType.PRODUCT_CARD && productForCard != null) {
            ProductCardSnapshotDto snapshot = chatMapper.toProductSnapshot(productForCard);
            metadataJson = chatMapper.serializeProductSnapshot(snapshot);
        }

        ChatMessage message = ChatMessage.builder()
                .conversation(conv)
                .sender(sender)
                .senderRole(sender.getRole().name())
                .messageType(type)
                .content(content)
                .attachmentUrl(attachmentUrl)
                .attachmentPublicId(attachmentPublicId)
                .metadataJson(metadataJson)
                .isRead(false)
                .build();

        ChatMessage saved = messageRepository.save(message);
        LocalDateTime now = saved.getCreatedAt() != null ? saved.getCreatedAt() : LocalDateTime.now();

        String preview = switch (type) {
            case TEXT -> content;
            case IMAGE -> content != null ? "[Photo] " + content : "[Photo attachment]";
            case PRODUCT_CARD -> productForCard != null
                    ? "[Model] " + productForCard.getProductName()
                    : "[Motorcycle model]";
            case SYSTEM -> content;
        };

        conv.setLastMessageAt(now);
        conv.setLastMessagePreview(truncatePreview(preview));
        if (sender.getRole() == Role.CUSTOMER) {
            conv.setStaffUnreadCount((conv.getStaffUnreadCount() == null ? 0 : conv.getStaffUnreadCount()) + 1);
        } else {
            conv.setCustomerUnreadCount((conv.getCustomerUnreadCount() == null ? 0 : conv.getCustomerUnreadCount()) + 1);
        }
        return saved;
    }

    private ChatMessage createAndSaveSystemMessage(ChatConversation conv, User actor, String content) {
        ChatMessage sysMsg = ChatMessage.builder()
                .conversation(conv)
                .sender(actor)
                .senderRole("SYSTEM")
                .messageType(ChatMessageType.SYSTEM)
                .content(content)
                .isRead(true)
                .build();
        return messageRepository.save(sysMsg);
    }

    private void dispatchMessageEvent(ChatConversation conv, ChatMessageResponse msgDto) {
        publishUserEvent(conv.getCustomer(), "NEW_MESSAGE", conv.getId(), msgDto);
        if (conv.getAssignedStaff() != null) {
            publishUserEvent(conv.getAssignedStaff(), "NEW_MESSAGE", conv.getId(), msgDto);
        } else if (conv.getStatus() == ConversationStatus.WAITING) {
            publishStaffInboxEvent("WAITING_MESSAGE", conv.getId(), enrichSingleConversation(conv));
        }
    }

    private void publishStaffInboxEvent(String eventType, Long conversationId, Object data) {
        messagingTemplate.convertAndSend(
                STAFF_INBOX_TOPIC,
                ChatSocketEventResponse.builder()
                        .eventType(eventType)
                        .conversationId(conversationId)
                        .timestamp(LocalDateTime.now())
                        .data(data)
                        .build()
        );
    }

    private void publishUserEvent(User recipient, String eventType, Long conversationId, Object data) {
        if (recipient == null || recipient.getEmail() == null) {
            return;
        }
        messagingTemplate.convertAndSendToUser(
                recipient.getEmail(),
                USER_CHAT_QUEUE,
                ChatSocketEventResponse.builder()
                        .eventType(eventType)
                        .conversationId(conversationId)
                        .timestamp(LocalDateTime.now())
                        .data(data)
                        .build()
        );
    }

    private Page<ChatConversationResponse> toEnrichedPage(Page<ChatConversation> convPage) {
        List<ChatConversationResponse> mapped = enrichConversations(convPage.getContent());
        return new PageImpl<>(mapped, convPage.getPageable(), convPage.getTotalElements());
    }

    private ChatConversationResponse enrichSingleConversation(ChatConversation conversation) {
        return enrichConversations(List.of(conversation)).get(0);
    }

    private List<ChatConversationResponse> enrichConversations(List<ChatConversation> conversations) {
        if (conversations.isEmpty()) {
            return List.of();
        }

        Set<Integer> productIds = conversations.stream()
                .filter(c -> c.getContextType() == ChatContextType.PRODUCT && c.getContextId() != null)
                .map(ChatConversation::getContextId)
                .collect(Collectors.toSet());

        Set<Integer> orderIds = conversations.stream()
                .filter(c -> c.getContextType() == ChatContextType.ORDER && c.getContextId() != null)
                .map(ChatConversation::getContextId)
                .collect(Collectors.toSet());

        Map<Integer, Product> productsById = productIds.isEmpty()
                ? Map.of()
                : productRepository.findAllById(productIds).stream()
                        .collect(Collectors.toMap(Product::getId, Function.identity(), (a, b) -> a));

        Map<Integer, Order> ordersById = orderIds.isEmpty()
                ? Map.of()
                : orderRepository.findAllById(orderIds).stream()
                        .collect(Collectors.toMap(Order::getId, Function.identity(), (a, b) -> a));

        return conversations.stream()
                .map(conv -> {
                    Product product = conv.getContextType() == ChatContextType.PRODUCT && conv.getContextId() != null
                            ? productsById.get(conv.getContextId())
                            : null;
                    Order order = conv.getContextType() == ChatContextType.ORDER && conv.getContextId() != null
                            ? ordersById.get(conv.getContextId())
                            : null;
                    ChatContextSnapshotDto contextDetail = chatMapper.toContextSnapshot(conv, product, order);
                    return chatMapper.toConversationResponse(conv, contextDetail);
                })
                .toList();
    }

    private ChatConversation getConversationEntity(Long id) {
        return conversationRepository.findWithParticipantsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ChatConversation", "id", id));
    }

    private User requireActiveUser(Principal principal) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        User user = userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));
        if (!user.isEnabled()) {
            throw new AccessDeniedException("Your account is disabled");
        }
        return user;
    }

    private void requireStaffOrAdmin(User user) {
        if (user.getRole() != Role.STAFF && user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Staff or Admin role required");
        }
    }

    private void authorizeConversationAccess(ChatConversation conv, User caller) {
        if (caller.getRole() == Role.CUSTOMER && !Objects.equals(conv.getCustomer().getId(), caller.getId())) {
            throw new AccessDeniedException("You do not have access to this conversation");
        }
    }

    private int clampPageSize(int requested, int maxAllowed) {
        if (requested <= 0) return 20;
        return Math.min(requested, maxAllowed);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String truncatePreview(String preview) {
        if (preview == null) return null;
        return preview.length() <= MAX_PREVIEW_LENGTH
                ? preview
                : preview.substring(0, MAX_PREVIEW_LENGTH - 3) + "...";
    }
}
