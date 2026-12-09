package com.company.torquexmoto.controller.livestream;

import com.company.torquexmoto.dto.livestream.request.LiveChatSendRequest;
import com.company.torquexmoto.service.livestream.LivestreamService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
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
public class LiveChatStompController {

    private final LivestreamService livestreamService;

    @MessageMapping("/livestream.{sessionId}.chat")
    public void sendChatMessage(
            @DestinationVariable Long sessionId,
            @Valid @Payload LiveChatSendRequest request,
            Principal principal
    ) {
        livestreamService.processIncomingChat(sessionId, request.getContent(), principal);
    }

    @MessageExceptionHandler
    @SendToUser("/queue/errors")
    public Map<String, Object> handleStompException(Exception ex) {
        return Map.of(
                "message", ex.getMessage() != null ? ex.getMessage() : "Unable to send live chat message",
                "timestamp", LocalDateTime.now().toString()
        );
    }
}
