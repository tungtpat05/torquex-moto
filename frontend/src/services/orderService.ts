import axiosClient from "../lib/axiosClient";
import {
  CheckoutPayload,
  OrderDetailResponse,
  OrderStatus,
  OrderSummaryResponse,
  PageResponse,
  PaymentStatus,
  PaymentStatusResponse,
  ShipmentStatus,
} from "../types/order";

export const checkoutOrder = async (payload: CheckoutPayload): Promise<OrderDetailResponse> => {
  const response = await axiosClient.post<OrderDetailResponse>("/orders/checkout", payload);
  return response.data;
};

export const getMyOrders = async (params?: {
  status?: OrderStatus | "";
  page?: number;
  size?: number;
}): Promise<PageResponse<OrderSummaryResponse>> => {
  const response = await axiosClient.get<PageResponse<OrderSummaryResponse>>("/orders", {
    params: {
      status: params?.status || undefined,
      page: params?.page ?? 0,
      size: params?.size ?? 10,
    },
  });
  return response.data;
};

export const getMyOrderDetail = async (id: number): Promise<OrderDetailResponse> => {
  const response = await axiosClient.get<OrderDetailResponse>(`/orders/${id}`);
  return response.data;
};

export const recreateOrderPaymentLink = async (id: number): Promise<OrderDetailResponse> => {
  const response = await axiosClient.post<OrderDetailResponse>(`/orders/${id}/payment-link`);
  return response.data;
};

export const syncOrderPaymentStatus = async (id: number): Promise<PaymentStatusResponse> => {
  const response = await axiosClient.get<PaymentStatusResponse>(`/orders/${id}/payment-status`);
  return response.data;
};

export const cancelMyOrder = async (id: number, reason?: string): Promise<OrderDetailResponse> => {
  const response = await axiosClient.post<OrderDetailResponse>(`/orders/${id}/cancel`, {
    reason: reason || undefined,
  });
  return response.data;
};

export const getStaffOrders = async (params?: {
  orderStatus?: OrderStatus | "";
  paymentStatus?: PaymentStatus | "";
  needsManualRefund?: boolean;
  search?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<OrderSummaryResponse>> => {
  const response = await axiosClient.get<PageResponse<OrderSummaryResponse>>("/staff/orders", {
    params: {
      orderStatus: params?.orderStatus || undefined,
      paymentStatus: params?.paymentStatus || undefined,
      needsManualRefund: params?.needsManualRefund ? true : undefined,
      search: params?.search?.trim() || undefined,
      page: params?.page ?? 0,
      size: params?.size ?? 12,
    },
  });
  return response.data;
};

export const getStaffOrderDetail = async (id: number): Promise<OrderDetailResponse> => {
  const response = await axiosClient.get<OrderDetailResponse>(`/staff/orders/${id}`);
  return response.data;
};

export const updateStaffShipment = async (
  id: number,
  payload: {
    shippingStatus: Exclude<ShipmentStatus, "PREPARING">;
    trackingNumber?: string;
    estimatedDeliveryDate?: string;
    deliveryNote?: string;
  }
): Promise<OrderDetailResponse> => {
  const response = await axiosClient.patch<OrderDetailResponse>(`/staff/orders/${id}/shipment`, payload);
  return response.data;
};
