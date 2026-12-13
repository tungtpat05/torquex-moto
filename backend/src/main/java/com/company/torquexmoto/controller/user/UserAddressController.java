package com.company.torquexmoto.controller.user;

import com.company.torquexmoto.dto.address.request.UserAddressRequest;
import com.company.torquexmoto.dto.address.response.UserAddressResponse;
import com.company.torquexmoto.service.user.UserAddressService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/addresses")
@RequiredArgsConstructor
@PreAuthorize("hasRole('CUSTOMER')")
public class UserAddressController {

    private final UserAddressService userAddressService;

    @GetMapping
    public ResponseEntity<List<UserAddressResponse>> getMyAddresses(Principal principal) {
        return ResponseEntity.ok(userAddressService.getMyAddresses(principal));
    }

    @PostMapping
    public ResponseEntity<UserAddressResponse> createAddress(
            Principal principal,
            @Valid @RequestBody UserAddressRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(userAddressService.createAddress(principal, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserAddressResponse> updateAddress(
            Principal principal,
            @PathVariable Integer id,
            @Valid @RequestBody UserAddressRequest request
    ) {
        return ResponseEntity.ok(userAddressService.updateAddress(principal, id, request));
    }

    @PatchMapping("/{id}/default")
    public ResponseEntity<UserAddressResponse> setDefaultAddress(
            Principal principal,
            @PathVariable Integer id
    ) {
        return ResponseEntity.ok(userAddressService.setDefaultAddress(principal, id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAddress(
            Principal principal,
            @PathVariable Integer id
    ) {
        userAddressService.deleteAddress(principal, id);
        return ResponseEntity.noContent().build();
    }
}
