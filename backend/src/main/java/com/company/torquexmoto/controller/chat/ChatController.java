package com.company.torquexmoto.controller.chat;

import com.company.torquexmoto.dto.chat.request.ChatConversationCreateRequest;
import com.company.torquexmoto.dto.chat.request.ChatTransferRequest;
import com.company.torquexmoto.dto.chat.response.ChatConversationResponse;
import com.company.torquexmoto.dto.chat.response.ChatMessageResponse;
import com.company.torquexmoto.dto.chat.response.ChatParticipantSummaryDto;
import com.company.torquexmoto.dto.chat.response.ChatStaffSummaryResponse;
import com.company.torquexmoto.dto.common.ImageUploadResult;
import com.company.torquexmoto.service.chat.ChatService;
import com.company.torquexmoto.service.storage.ImageStorageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final ImageStorageService imageStorageService;

    @PostMapping("/chats/conversations")
    public ResponseEntity<ChatConversationResponse> openOrGetConversation(
            @Valid @RequestBody(required = false) ChatConversationCreateRequest request,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.createOrGetOpenConversation(request, principal));
    }

    @GetMapping("/chats/conversations/my")
    public ResponseEntity<Page<ChatConversationResponse>> getMyConversations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.getMyConversations(principal, page, size));
    }

    @GetMapping("/chats/conversations/{id}")
    public ResponseEntity<ChatConversationResponse> getConversationDetail(
            @PathVariable Long id,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.getConversationDetail(id, principal));
    }

    @GetMapping("/chats/conversations/{id}/messages")
    public ResponseEntity<Page<ChatMessageResponse>> getConversationMessages(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.getMessages(id, principal, page, size));
    }

    @PatchMapping("/chats/conversations/{id}/read")
    public ResponseEntity<Void> markConversationRead(
            @PathVariable Long id,
            Principal principal
    ) {
        chatService.markAsRead(id, principal);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/chats/upload-image")
    public ResponseEntity<ImageUploadResult> uploadChatImage(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(imageStorageService.uploadChatImage(file));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/chats/summary")
    public ResponseEntity<ChatStaffSummaryResponse> getStaffSummary(Principal principal) {
        return ResponseEntity.ok(chatService.getStaffSummary(principal));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/chats/staff-members")
    public ResponseEntity<List<ChatParticipantSummaryDto>> getAssignableStaff() {
        return ResponseEntity.ok(chatService.getAssignableStaff());
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/chats/conversations")
    public ResponseEntity<Page<ChatConversationResponse>> getStaffConversations(
            @RequestParam(defaultValue = "WAITING") String tab,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.getStaffConversations(tab, principal, page, size));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/chats/conversations/{id}/claim")
    public ResponseEntity<ChatConversationResponse> claimConversation(
            @PathVariable Long id,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.claimConversation(id, principal));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/chats/conversations/{id}/transfer")
    public ResponseEntity<ChatConversationResponse> transferConversation(
            @PathVariable Long id,
            @Valid @RequestBody ChatTransferRequest request,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.transferConversation(id, request.getTargetStaffId(), principal));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/chats/conversations/{id}/close")
    public ResponseEntity<ChatConversationResponse> closeConversation(
            @PathVariable Long id,
            Principal principal
    ) {
        return ResponseEntity.ok(chatService.closeConversation(id, principal));
    }
}
