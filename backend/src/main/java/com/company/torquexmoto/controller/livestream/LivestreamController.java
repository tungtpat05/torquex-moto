package com.company.torquexmoto.controller.livestream;

import com.company.torquexmoto.dto.livestream.request.LivestreamBanRequest;
import com.company.torquexmoto.dto.livestream.request.LivestreamSessionCreateRequest;
import com.company.torquexmoto.dto.livestream.request.LivestreamSessionUpdateRequest;
import com.company.torquexmoto.dto.livestream.response.LivestreamBanResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamPublicResponse;
import com.company.torquexmoto.dto.livestream.response.LivestreamStaffResponse;
import com.company.torquexmoto.service.livestream.LivestreamService;
import com.company.torquexmoto.service.livestream.MediaRelayService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class LivestreamController {

    private final LivestreamService livestreamService;

    // ==================== PUBLIC WATCH ENDPOINTS ====================

    @GetMapping("/livestreams")
    public ResponseEntity<List<LivestreamPublicResponse>> getPublicSessions() {
        return ResponseEntity.ok(livestreamService.getPublicSessions());
    }

    @GetMapping("/livestreams/{id}")
    public ResponseEntity<LivestreamPublicResponse> getPublicSessionDetail(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.getPublicSessionDetail(id));
    }

    // ==================== STAFF CONTROL ROOM ENDPOINTS ====================

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/livestreams")
    public ResponseEntity<List<LivestreamStaffResponse>> getStaffSessions() {
        return ResponseEntity.ok(livestreamService.getAllForStaff());
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/livestreams/{id}")
    public ResponseEntity<LivestreamStaffResponse> getStaffSessionDetail(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.getStaffSessionDetail(id));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PostMapping("/staff/livestreams")
    public ResponseEntity<LivestreamStaffResponse> createSession(
            @Valid @RequestBody LivestreamSessionCreateRequest request,
            Principal principal
    ) {
        LivestreamStaffResponse created = livestreamService.createSession(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PutMapping("/staff/livestreams/{id}")
    public ResponseEntity<LivestreamStaffResponse> updateSession(
            @PathVariable Long id,
            @Valid @RequestBody LivestreamSessionUpdateRequest request
    ) {
        return ResponseEntity.ok(livestreamService.updateSession(id, request));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/livestreams/{id}/start")
    public ResponseEntity<LivestreamStaffResponse> startSession(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.startSession(id));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/livestreams/{id}/end")
    public ResponseEntity<LivestreamStaffResponse> endSession(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.endSession(id));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PostMapping("/staff/livestreams/{id}/switch-source")
    public ResponseEntity<LivestreamStaffResponse> switchBackupSource(
            @PathVariable Long id,
            @RequestParam int index
    ) {
        return ResponseEntity.ok(livestreamService.switchToBackupSource(id, index));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @DeleteMapping("/staff/livestreams/{id}")
    public ResponseEntity<Void> deleteSession(@PathVariable Long id) {
        livestreamService.deleteSession(id);
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/livestreams/{id}/relay-status")
    public ResponseEntity<MediaRelayService.RelayStatus> getRelayStatus(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.getRelayStatus(id));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PatchMapping("/staff/livestreams/{id}/messages/{messageId}/pin")
    public ResponseEntity<LivestreamStaffResponse> togglePinMessage(
            @PathVariable Long id,
            @PathVariable Long messageId
    ) {
        return ResponseEntity.ok(livestreamService.togglePinMessage(id, messageId));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @DeleteMapping("/staff/livestreams/{id}/messages/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable Long id,
            @PathVariable Long messageId,
            Principal principal
    ) {
        livestreamService.deleteMessage(id, messageId, principal);
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @GetMapping("/staff/livestreams/{id}/bans")
    public ResponseEntity<List<LivestreamBanResponse>> getBans(@PathVariable Long id) {
        return ResponseEntity.ok(livestreamService.getBans(id));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @PostMapping("/staff/livestreams/{id}/bans")
    public ResponseEntity<LivestreamBanResponse> banUser(
            @PathVariable Long id,
            @Valid @RequestBody LivestreamBanRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(livestreamService.banUser(id, request, principal));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    @DeleteMapping("/staff/livestreams/{id}/bans/{userId}")
    public ResponseEntity<Void> unbanUser(
            @PathVariable Long id,
            @PathVariable Integer userId
    ) {
        livestreamService.unbanUser(id, userId);
        return ResponseEntity.noContent().build();
    }
}
