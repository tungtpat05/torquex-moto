export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "SHIPPING"
  | "DELIVERED"
  | "DELIVERY_FAILED"
  | "CANCELLED";

export type PaymentStatus = "UNPAID" | "PAID" | "REFUNDED";

export type ShipmentStatus = "PREPARING" | "SHIPPING" | "DELIVERED" | "FAILED";

export type PaymentTransactionStatus =
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED";

export type CheckoutMode = "CART" | "BUY_NOW";

export interface CheckoutItemPayload {
  variantId: number;
  quantity: number;
}

export interface CheckoutPayload {
  mode: CheckoutMode;
  items: CheckoutItemPayload[];
  addressId: number;
  note?: string;
}

export interface CheckoutSelectionItem {
  variantId: number;
  productId: number;
  productName: string;
  sku?: string;
  colorName?: string;
  thumbnail?: string;
  unitPrice: number;
  quantity: number;
}

export interface CheckoutSessionState {
  mode: CheckoutMode;
  items: CheckoutSelectionItem[];
}

export interface OrderItemResponse {
  id: number;
  productId: number;
  variantId: number;
  productName: string;
  sku?: string;
  colorName?: string;
  thumbnail?: string;
  quantity: number;
  price: number;
  lineTotal: number;
}

export interface ShipmentResponse {
  id: number;
  trackingNumber?: string;
  shippingProvider?: string;
  shippingStatus: ShipmentStatus | string;
  deliveryNote?: string;
  shippedDate?: string;
  deliveredDate?: string;
  estimatedDeliveryDate?: string;
}

export interface PaymentTransactionResponse {
  id: number;
  payosOrderCode: number;
  paymentLinkId?: string;
  amountVnd: number;
  description: string;
  checkoutUrl?: string;
  qrCode?: string;
  accountNumber?: string;
  accountName?: string;
  bin?: string;
  status: PaymentTransactionStatus;
  providerReference?: string;
  expiredAt: string;
  paidAt?: string;
}

export interface OrderSummaryResponse {
  id: number;
  orderDate: string;
  totalAmount: number;
  amountVnd: number;
  shippingFee: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  shipmentStatus?: string;
  receiverName: string;
  receiverPhone: string;
  shippingAddress: string;
  itemCount: number;
  firstProductName?: string;
  firstProductThumbnail?: string;
  expiresAt?: string;
  needsManualRefund?: boolean;
  customerEmail?: string;
  customerName?: string;
}

export interface OrderDetailResponse {
  id: number;
  orderDate: string;
  totalAmount: number;
  amountVnd: number;
  usdToVndRate: number;
  shippingFee: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  receiverName: string;
  receiverPhone: string;
  shippingAddress: string;
  note?: string;
  expiresAt?: string;
  confirmedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  needsManualRefund?: boolean;
  customerEmail?: string;
  customerName?: string;
  items: OrderItemResponse[];
  shipment?: ShipmentResponse;
  activePayment?: PaymentTransactionResponse;
  paymentWarning?: string;
}

export interface PaymentStatusResponse {
  orderId: number;
  paid: boolean;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  message: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
