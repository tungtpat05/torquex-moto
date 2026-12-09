import { axiosClient } from "../lib/axiosClient";
import {
  ChatConversation,
  ChatConversationCreatePayload,
  ChatMessage,
  ChatParticipantSummary,
  ChatStaffSummary,
  SpringPage,
  StaffChatTab,
} from "../types/chat";
import { ImageUploadResponse } from "./imageService";

export const openOrGetChatConversation = async (
  payload: ChatConversationCreatePayload = {}
): Promise<ChatConversation> => {
  const response = await axiosClient.post<ChatConversation>("/chats/conversations", payload);
  return response.data;
};

export const getMyChatConversations = async (
  page = 0,
  size = 20
): Promise<SpringPage<ChatConversation>> => {
  const response = await axiosClient.get<SpringPage<ChatConversation>>("/chats/conversations/my", {
    params: { page, size },
  });
  return response.data;
};

export const getChatConversationDetail = async (
  conversationId: number
): Promise<ChatConversation> => {
  const response = await axiosClient.get<ChatConversation>(`/chats/conversations/${conversationId}`);
  return response.data;
};

export const getChatMessages = async (
  conversationId: number,
  page = 0,
  size = 30
): Promise<SpringPage<ChatMessage>> => {
  const response = await axiosClient.get<SpringPage<ChatMessage>>(
    `/chats/conversations/${conversationId}/messages`,
    { params: { page, size } }
  );
  return response.data;
};

export const markChatConversationRead = async (conversationId: number): Promise<void> => {
  await axiosClient.patch(`/chats/conversations/${conversationId}/read`);
};

export const uploadChatImage = async (file: File): Promise<ImageUploadResponse> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axiosClient.post<ImageUploadResponse>("/chats/upload-image", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const getStaffChatSummary = async (): Promise<ChatStaffSummary> => {
  const response = await axiosClient.get<ChatStaffSummary>("/staff/chats/summary");
  return response.data;
};

export const getAssignableChatStaff = async (): Promise<ChatParticipantSummary[]> => {
  const response = await axiosClient.get<ChatParticipantSummary[]>("/staff/chats/staff-members");
  return response.data;
};

export const getStaffChatConversations = async (
  tab: StaffChatTab,
  page = 0,
  size = 20
): Promise<SpringPage<ChatConversation>> => {
  const response = await axiosClient.get<SpringPage<ChatConversation>>(
    "/staff/chats/conversations",
    { params: { tab, page, size } }
  );
  return response.data;
};

export const claimStaffChatConversation = async (
  conversationId: number
): Promise<ChatConversation> => {
  const response = await axiosClient.patch<ChatConversation>(
    `/staff/chats/conversations/${conversationId}/claim`
  );
  return response.data;
};

export const transferStaffChatConversation = async (
  conversationId: number,
  targetStaffId: number
): Promise<ChatConversation> => {
  const response = await axiosClient.patch<ChatConversation>(
    `/staff/chats/conversations/${conversationId}/transfer`,
    { targetStaffId }
  );
  return response.data;
};

export const closeStaffChatConversation = async (
  conversationId: number
): Promise<ChatConversation> => {
  const response = await axiosClient.patch<ChatConversation>(
    `/staff/chats/conversations/${conversationId}/close`
  );
  return response.data;
};
