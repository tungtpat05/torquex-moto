package com.company.torquexmoto.security.websocket;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;

import java.security.Principal;

@Component
public class StompChannelInterceptor implements ChannelInterceptor {

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        String destination = accessor.getDestination();
        Principal user = accessor.getUser();

        if (StompCommand.SEND.equals(command)) {
            if (user == null) {
                throw new AccessDeniedException("Authentication is required to send messages");
            }
        } else if (StompCommand.SUBSCRIBE.equals(command) && destination != null) {
            if (destination.startsWith("/user/")) {
                if (user == null) {
                    throw new AccessDeniedException("Authentication is required for user queues");
                }
            } else if ("/topic/staff.inbox".equals(destination)) {
                if (!hasAnyStaffOrAdminRole(user)) {
                    throw new AccessDeniedException("Staff or Admin role is required for staff inbox");
                }
            } else if (!destination.startsWith("/topic/livestream.")) {
                throw new AccessDeniedException("Unsupported subscription destination");
            }
        }

        return message;
    }

    private boolean hasAnyStaffOrAdminRole(Principal principal) {
        if (!(principal instanceof Authentication auth)) {
            return false;
        }
        for (GrantedAuthority authority : auth.getAuthorities()) {
            String role = authority.getAuthority();
            if ("ROLE_STAFF".equals(role) || "ROLE_ADMIN".equals(role)) {
                return true;
            }
        }
        return false;
    }
}
