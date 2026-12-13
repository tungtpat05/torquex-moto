import axiosClient from "../lib/axiosClient";
import { UserAddress, UserAddressRequest } from "../types/address";

export const getMyAddresses = async (): Promise<UserAddress[]> => {
  const response = await axiosClient.get<UserAddress[]>("/addresses");
  return response.data;
};

export const createAddress = async (payload: UserAddressRequest): Promise<UserAddress> => {
  const response = await axiosClient.post<UserAddress>("/addresses", payload);
  return response.data;
};

export const updateAddress = async (id: number, payload: UserAddressRequest): Promise<UserAddress> => {
  const response = await axiosClient.put<UserAddress>(`/addresses/${id}`, payload);
  return response.data;
};

export const setDefaultAddress = async (id: number): Promise<UserAddress> => {
  const response = await axiosClient.patch<UserAddress>(`/addresses/${id}/default`);
  return response.data;
};

export const deleteAddress = async (id: number): Promise<void> => {
  await axiosClient.delete(`/addresses/${id}`);
};
