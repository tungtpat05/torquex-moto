package com.company.torquexmoto.controller.chat;

import com.company.torquexmoto.dto.chat.request.ChatMessageSendRequest;
import com.company.torquexmoto.dto.chat.request.ChatReadRequest;
import com.company.torquexmoto.service.chat.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class ChatStompController {

    private final ChatService chatService;

    @MessageMapping("/chat.1on1.send")
    public void sendMessage(
            @Valid @Payload ChatMessageSendRequest request,
            Principal principal
    ) {
        chatService.sendMessage(request, principal);
    }

    @MessageMapping("/chat.1on1.read")
    public void markAsRead(
            @Valid @Payload ChatReadRequest request,
            Principal principal
    ) {
        chatService.markAsRead(request.getConversationId(), principal);
    }

    @MessageExceptionHandler
    @SendToUser("/queue/errors")
    public Map<String, Object> handleStompException(Exception ex) {
        return Map.of(
                "message", ex.getMessage() != null ? ex.getMessage() : "Unable to process chat request",
                "timestamp", LocalDateTime.now().toString()
        );
    }
}
