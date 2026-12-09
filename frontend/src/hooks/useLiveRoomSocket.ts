import { useCallback, useEffect, useRef, useState } from "react";
import { stompManager } from "../lib/stompClient";
import {
  LiveChatMessage,
  LiveRoomEvent,
  LivestreamPublicSession,
  LivestreamStatus,
} from "../types/livestream";

const MAX_RENDERED_MESSAGES = 200;
const RENDER_BATCH_INTERVAL_MS = 200;

interface UseLiveRoomSocketOptions {
  session: LivestreamPublicSession | null;
  isLogin: boolean;
}

export const useLiveRoomSocket = ({ session, isLogin }: UseLiveRoomSocketOptions) => {
  const sessionId = session?.id ?? null;

  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [pinnedMessage, setPinnedMessage] = useState<LiveChatMessage | null>(null);
  const [viewerCount, setViewerCount] = useState(0);
  const [status, setStatus] = useState<LivestreamStatus>("SCHEDULED");
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Buffer incoming chat frames and flush at max 5 renders/sec to keep HLS video frames smooth
  const pendingQueueRef = useRef<LiveChatMessage[]>([]);

  useEffect(() => {
    if (!session) return;
    pendingQueueRef.current = [];
    setMessages((session.recentMessages || []).slice(-MAX_RENDERED_MESSAGES));
    setPinnedMessage(session.pinnedMessage || null);
    setViewerCount(session.currentViewers ?? 0);
    setStatus(session.status);
    setPlaybackUrl(session.playbackUrl || null);
    setChatError(null);
  }, [session]);

  useEffect(() => {
    const unsubConn = stompManager.onConnectionChange(setConnected);
    return unsubConn;
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (pendingQueueRef.current.length === 0) return;
      const incoming = pendingQueueRef.current.splice(0, pendingQueueRef.current.length);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const uniqueIncoming = incoming.filter((m) => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });
        if (uniqueIncoming.length === 0) return prev;
        return [...prev, ...uniqueIncoming].slice(-MAX_RENDERED_MESSAGES);
      });
    }, RENDER_BATCH_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!sessionId) return;

    const unsubRoom = stompManager.subscribe(`/topic/livestream.${sessionId}`, (frame) => {
      try {
        const event = JSON.parse(frame.body) as LiveRoomEvent;
        switch (event.eventType) {
          case "CHAT_MESSAGE": {
            const msg = event.data as LiveChatMessage;
            pendingQueueRef.current.push(msg);
            break;
          }
          case "MESSAGE_DELETED": {
            const { messageId } = event.data as { messageId: number };
            pendingQueueRef.current = pendingQueueRef.current.filter((m) => m.id !== messageId);
            setMessages((prev) => prev.filter((m) => m.id !== messageId));
            setPinnedMessage((prev) => (prev?.id === messageId ? null : prev));
            break;
          }
          case "PIN_MESSAGE": {
            setPinnedMessage(event.data as LiveChatMessage);
            break;
          }
          case "UNPIN_MESSAGE": {
            setPinnedMessage(null);
            break;
          }
          case "VIEWER_COUNT": {
            const { count } = event.data as { count: number };
            if (typeof count === "number") {
              setViewerCount(count);
            }
            break;
          }
          case "STREAM_STATUS_CHANGED": {
            const { status: nextStatus } = event.data as { status: LivestreamStatus };
            if (nextStatus) {
              setStatus(nextStatus);
            }
            break;
          }
          case "STREAM_SOURCE_UPDATED": {
            const payload = event.data as { playbackUrl?: string | null };
            if (payload.playbackUrl !== undefined) {
              setPlaybackUrl(payload.playbackUrl);
            }
            break;
          }
        }
      } catch (err) {
        console.error("Failed to parse livestream event:", err);
      }
    });

    let unsubErrors: (() => void) | undefined;
    if (isLogin) {
      unsubErrors = stompManager.subscribe("/user/queue/errors", (frame) => {
        try {
          const payload = JSON.parse(frame.body) as { message?: string };
          if (payload.message) {
            setChatError(payload.message);
          }
        } catch {
          setChatError("Unable to send chat message.");
        }
      });
    }

    return () => {
      unsubRoom();
      unsubErrors?.();
    };
  }, [sessionId, isLogin]);

  const sendMessage = useCallback(
    (content: string): boolean => {
      if (!sessionId) return false;
      const trimmed = content.trim();
      if (!trimmed) return false;
      setChatError(null);
      const sent = stompManager.publish(`/app/livestream.${sessionId}.chat`, { content: trimmed });
      if (!sent) {
        setChatError("Realtime connection is reconnecting. Please try again.");
      }
      return sent;
    },
    [sessionId]
  );

  return {
    messages,
    pinnedMessage,
    viewerCount,
    status,
    playbackUrl,
    connected,
    chatError,
    clearChatError: () => setChatError(null),
    sendMessage,
  };
};
