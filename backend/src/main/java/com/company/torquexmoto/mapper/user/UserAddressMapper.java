package com.company.torquexmoto.mapper.user;

import com.company.torquexmoto.dto.address.response.UserAddressResponse;
import com.company.torquexmoto.entity.user.UserAddress;
import org.springframework.stereotype.Component;

import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Component
public class UserAddressMapper {

    public String formatFullAddress(UserAddress address) {
        return Stream.of(
                        address.getDetailAddress(),
                        address.getWard(),
                        address.getDistrict(),
                        address.getProvinceCity()
                )
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.joining(", "));
    }

    public UserAddressResponse toResponse(UserAddress address) {
        return UserAddressResponse.builder()
                .id(address.getId())
                .receiverName(address.getReceiverName())
                .receiverPhone(address.getReceiverPhone())
                .provinceCity(address.getProvinceCity())
                .district(address.getDistrict())
                .ward(address.getWard())
                .detailAddress(address.getDetailAddress())
                .fullAddress(formatFullAddress(address))
                .isDefault(Boolean.TRUE.equals(address.getIsDefault()))
                .createdAt(address.getCreatedAt())
                .build();
    }
}
