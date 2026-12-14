export interface UserAddress {
  id: number;
  receiverName: string;
  receiverPhone: string;
  provinceCity: string;
  district: string;
  ward: string;
  detailAddress: string;
  fullAddress: string;
  isDefault: boolean;
  createdAt?: string;
}

export interface UserAddressRequest {
  receiverName: string;
  receiverPhone: string;
  provinceCity: string;
  district: string;
  ward: string;
  detailAddress: string;
  isDefault: boolean;
}
