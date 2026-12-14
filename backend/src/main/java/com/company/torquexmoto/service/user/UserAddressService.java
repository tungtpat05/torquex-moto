package com.company.torquexmoto.service.user;

import com.company.torquexmoto.dto.address.request.UserAddressRequest;
import com.company.torquexmoto.dto.address.response.UserAddressResponse;
import com.company.torquexmoto.entity.user.User;
import com.company.torquexmoto.entity.user.UserAddress;
import com.company.torquexmoto.exception.ResourceNotFoundException;
import com.company.torquexmoto.repository.user.UserAddressRepository;
import com.company.torquexmoto.repository.user.UserRepository;
import com.company.torquexmoto.mapper.user.UserAddressMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.Principal;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class UserAddressService {

    private final UserAddressRepository userAddressRepository;
    private final UserRepository userRepository;
    private final UserAddressMapper userAddressMapper;

    public List<UserAddressResponse> getMyAddresses(Principal principal) {
        User user = requireUser(principal);
        return userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId())
                .stream()
                .map(userAddressMapper::toResponse)
                .toList();
    }

    @Transactional
    public UserAddressResponse createAddress(Principal principal, UserAddressRequest request) {
        User user = requireUser(principal);
        long existingCount = userAddressRepository.countByUserId(user.getId());
        boolean makeDefault = existingCount == 0 || Boolean.TRUE.equals(request.getIsDefault());

        if (makeDefault && existingCount > 0) {
            userAddressRepository.clearDefaultForUser(user.getId());
        }

        UserAddress address = UserAddress.builder()
                .user(user)
                .receiverName(request.getReceiverName().trim())
                .receiverPhone(request.getReceiverPhone().trim())
                .provinceCity(request.getProvinceCity().trim())
                .district(request.getDistrict().trim())
                .ward(request.getWard().trim())
                .detailAddress(request.getDetailAddress().trim())
                .isDefault(makeDefault)
                .build();

        return userAddressMapper.toResponse(userAddressRepository.save(address));
    }

    @Transactional
    public UserAddressResponse updateAddress(Principal principal, Integer addressId, UserAddressRequest request) {
        User user = requireUser(principal);
        UserAddress address = requireOwnedAddress(user, addressId);

        boolean makeDefault = Boolean.TRUE.equals(request.getIsDefault());
        if (makeDefault && !Boolean.TRUE.equals(address.getIsDefault())) {
            userAddressRepository.clearDefaultForUserExcluding(user.getId(), addressId);
            address.setIsDefault(true);
        }

        address.setReceiverName(request.getReceiverName().trim());
        address.setReceiverPhone(request.getReceiverPhone().trim());
        address.setProvinceCity(request.getProvinceCity().trim());
        address.setDistrict(request.getDistrict().trim());
        address.setWard(request.getWard().trim());
        address.setDetailAddress(request.getDetailAddress().trim());

        return userAddressMapper.toResponse(userAddressRepository.save(address));
    }

    @Transactional
    public UserAddressResponse setDefaultAddress(Principal principal, Integer addressId) {
        User user = requireUser(principal);
        UserAddress address = requireOwnedAddress(user, addressId);

        if (Boolean.TRUE.equals(address.getIsDefault())) {
            return userAddressMapper.toResponse(address);
        }

        userAddressRepository.clearDefaultForUserExcluding(user.getId(), addressId);
        address.setIsDefault(true);
        return userAddressMapper.toResponse(userAddressRepository.save(address));
    }

    @Transactional
    public void deleteAddress(Principal principal, Integer addressId) {
        User user = requireUser(principal);
        UserAddress address = requireOwnedAddress(user, addressId);
        boolean wasDefault = Boolean.TRUE.equals(address.getIsDefault());

        userAddressRepository.delete(address);

        if (wasDefault) {
            List<UserAddress> remaining = userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(user.getId());
            if (!remaining.isEmpty()) {
                UserAddress nextDefault = remaining.get(0);
                nextDefault.setIsDefault(true);
                userAddressRepository.save(nextDefault);
            }
        }
    }

    public UserAddress requireOwnedAddress(User user, Integer addressId) {
        UserAddress address = userAddressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("UserAddress", "id", addressId));
        if (address.getUser() == null || !Objects.equals(address.getUser().getId(), user.getId())) {
            throw new AccessDeniedException("You do not have permission to access this address");
        }
        return address;
    }

    public String formatFullAddress(UserAddress address) {
        return userAddressMapper.formatFullAddress(address);
    }

    private User requireUser(Principal principal) {
        if (principal == null || principal.getName() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepository.findByEmail(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", principal.getName()));
    }
}
