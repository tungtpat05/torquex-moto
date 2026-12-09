export type LivestreamSourceType = "DIRECT_HLS" | "RELAY_HLS";
export type LivestreamStatus = "SCHEDULED" | "LIVE" | "ENDED";

export interface LivestreamBackupSource {
  label: string;
  url: string;
}

export interface LiveChatMessage {
  id: number;
  sessionId: number;
  userId: number;
  senderName: string;
  senderRole: string;
  content: string;
  createdAt: string;
}

export interface LivestreamPublicSession {
  id: number;
  title: string;
  raceCategory?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  playbackUrl?: string | null;
  status: LivestreamStatus;
  pinnedMessageId?: number | null;
  pinnedMessage?: LiveChatMessage | null;
  currentViewers: number;
  peakViewers?: number | null;
  scheduledAt?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
  recentMessages?: LiveChatMessage[] | null;
}

export interface LivestreamStaffSession extends LivestreamPublicSession {
  thumbnailPublicId?: string | null;
  sourceType: LivestreamSourceType;
  streamPath: string;
  sourceIngestUrl?: string | null;
  sourceHeaders?: Record<string, string> | null;
  backupSources: LivestreamBackupSource[];
  createdByName?: string | null;
  updatedAt?: string | null;
}

export interface LivestreamBan {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  bannedByName: string;
  reason?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface RelayStatus {
  online: boolean;
  ready: boolean;
  bytesReceived: number;
  tracks?: string;
  error?: string;
}

export interface LivestreamSessionPayload {
  title: string;
  raceCategory?: string;
  description?: string;
  thumbnailUrl?: string;
  thumbnailPublicId?: string;
  sourceType: LivestreamSourceType;
  sourceIngestUrl?: string;
  sourceHeaders?: Record<string, string>;
  streamPath?: string;
  playbackUrl?: string;
  backupSources?: LivestreamBackupSource[];
  scheduledAt?: string | null;
}

export interface LiveRoomEvent<T = unknown> {
  eventType:
    | "CHAT_MESSAGE"
    | "MESSAGE_DELETED"
    | "PIN_MESSAGE"
    | "UNPIN_MESSAGE"
    | "VIEWER_COUNT"
    | "STREAM_STATUS_CHANGED"
    | "STREAM_SOURCE_UPDATED";
  sessionId: number;
  timestamp: string;
  data: T;
}
