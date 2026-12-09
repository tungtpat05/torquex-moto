export type ConversationStatus = "WAITING" | "ACTIVE" | "CLOSED";
export type ChatContextType = "GENERAL" | "PRODUCT" | "ORDER";
export type ChatMessageType = "TEXT" | "IMAGE" | "PRODUCT_CARD" | "SYSTEM";
export type StaffChatTab = "WAITING" | "MY_ACTIVE" | "ALL_ACTIVE" | "CLOSED";

export interface ChatParticipantSummary {
  id: number;
  fullName: string;
  email: string;
  role: string;
}

export interface ProductCardSnapshot {
  id: number;
  productName: string;
  slug: string;
  brandName?: string | null;
  categoryName?: string | null;
  basePrice: number;
  discountPrice?: number | null;
  thumbnail: string;
}

export interface ChatContextSnapshot {
  contextType: ChatContextType;
  contextId?: number | null;
  product?: ProductCardSnapshot | null;
  orderStatus?: string | null;
  orderTotalAmount?: number | null;
  orderDate?: string | null;
}

export interface ChatConversation {
  id: number;
  customer: ChatParticipantSummary;
  assignedStaff?: ChatParticipantSummary | null;
  contextType: ChatContextType;
  contextId?: number | null;
  contextDetail?: ChatContextSnapshot | null;
  status: ConversationStatus;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  customerUnreadCount: number;
  staffUnreadCount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId?: number | null;
  senderName: string;
  senderRole: "CUSTOMER" | "STAFF" | "ADMIN" | "SYSTEM" | string;
  messageType: ChatMessageType;
  content?: string | null;
  attachmentUrl?: string | null;
  attachmentPublicId?: string | null;
  productSnapshot?: ProductCardSnapshot | null;
  isRead: boolean;
  createdAt: string;
}

export interface ChatReadReceipt {
  conversationId: number;
  readerRole: string;
  readerId: number;
  readAt: string;
}

export type ChatSocketEventType =
  | "NEW_MESSAGE"
  | "NEW_CONVERSATION"
  | "WAITING_MESSAGE"
  | "CONVERSATION_CLAIMED"
  | "CONVERSATION_TRANSFERRED"
  | "CONVERSATION_CLOSED"
  | "MESSAGE_READ";

export interface ChatSocketEvent<T = unknown> {
  eventType: ChatSocketEventType;
  conversationId: number;
  timestamp: string;
  data: T;
}

export interface ChatStaffSummary {
  waitingCount: number;
  myActiveCount: number;
  myUnreadCount: number;
  closedCount: number;
}

export interface ChatConversationCreatePayload {
  contextType?: ChatContextType;
  contextId?: number | null;
  initialMessage?: string;
  attachProductCard?: boolean;
}

export interface ChatMessageSendPayload {
  conversationId: number;
  messageType: Exclude<ChatMessageType, "SYSTEM">;
  content?: string;
  attachmentUrl?: string;
  attachmentPublicId?: string;
  productId?: number;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}
