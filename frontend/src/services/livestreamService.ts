import { axiosClient } from "../lib/axiosClient";
import {
  LivestreamBan,
  LivestreamPublicSession,
  LivestreamSessionPayload,
  LivestreamStaffSession,
  RelayStatus,
} from "../types/livestream";

export const getPublicLivestreams = async (): Promise<LivestreamPublicSession[]> => {
  const response = await axiosClient.get<LivestreamPublicSession[]>("/livestreams");
  return response.data;
};

export const getPublicLivestreamById = async (id: number): Promise<LivestreamPublicSession> => {
  const response = await axiosClient.get<LivestreamPublicSession>(`/livestreams/${id}`);
  return response.data;
};

export const getStaffLivestreams = async (): Promise<LivestreamStaffSession[]> => {
  const response = await axiosClient.get<LivestreamStaffSession[]>("/staff/livestreams");
  return response.data;
};

export const getStaffLivestreamById = async (id: number): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.get<LivestreamStaffSession>(`/staff/livestreams/${id}`);
  return response.data;
};

export const createStaffLivestream = async (
  payload: LivestreamSessionPayload
): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.post<LivestreamStaffSession>("/staff/livestreams", payload);
  return response.data;
};

export const updateStaffLivestream = async (
  id: number,
  payload: LivestreamSessionPayload
): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.put<LivestreamStaffSession>(`/staff/livestreams/${id}`, payload);
  return response.data;
};

export const startStaffLivestream = async (id: number): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.patch<LivestreamStaffSession>(`/staff/livestreams/${id}/start`);
  return response.data;
};

export const endStaffLivestream = async (id: number): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.patch<LivestreamStaffSession>(`/staff/livestreams/${id}/end`);
  return response.data;
};

export const switchStaffLivestreamSource = async (
  id: number,
  index: number
): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.post<LivestreamStaffSession>(
    `/staff/livestreams/${id}/switch-source`,
    null,
    { params: { index } }
  );
  return response.data;
};

export const deleteStaffLivestream = async (id: number): Promise<void> => {
  await axiosClient.delete(`/staff/livestreams/${id}`);
};

export const getLivestreamRelayStatus = async (id: number): Promise<RelayStatus> => {
  const response = await axiosClient.get<RelayStatus>(`/staff/livestreams/${id}/relay-status`);
  return response.data;
};

export const togglePinLivestreamMessage = async (
  sessionId: number,
  messageId: number
): Promise<LivestreamStaffSession> => {
  const response = await axiosClient.patch<LivestreamStaffSession>(
    `/staff/livestreams/${sessionId}/messages/${messageId}/pin`
  );
  return response.data;
};

export const deleteLivestreamMessage = async (
  sessionId: number,
  messageId: number
): Promise<void> => {
  await axiosClient.delete(`/staff/livestreams/${sessionId}/messages/${messageId}`);
};

export const getLivestreamBans = async (sessionId: number): Promise<LivestreamBan[]> => {
  const response = await axiosClient.get<LivestreamBan[]>(`/staff/livestreams/${sessionId}/bans`);
  return response.data;
};

export const banLivestreamUser = async (
  sessionId: number,
  payload: { userId: number; reason?: string; durationMinutes?: number }
): Promise<LivestreamBan> => {
  const response = await axiosClient.post<LivestreamBan>(`/staff/livestreams/${sessionId}/bans`, payload);
  return response.data;
};

export const unbanLivestreamUser = async (sessionId: number, userId: number): Promise<void> => {
  await axiosClient.delete(`/staff/livestreams/${sessionId}/bans/${userId}`);
};
