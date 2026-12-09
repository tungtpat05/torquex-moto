import { useCallback, useEffect, useRef, useState } from "react";
import { stompManager } from "../lib/stompClient";
import { chatImageFileSchema, chatTextMessageSchema } from "../schemas/chatSchema";
import {
  getChatMessages,
  getMyChatConversations,
  markChatConversationRead,
  openOrGetChatConversation,
  uploadChatImage,
} from "../services/chatService";
import {
  ChatConversation,
  ChatConversationCreatePayload,
  ChatMessage,
  ChatReadReceipt,
  ChatSocketEvent,
} from "../types/chat";

interface UseCustomerChatOptions {
  enabled: boolean;
  isOpen: boolean;
}

function appendUniqueMessage(prev: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (prev.some((m) => m.id === incoming.id)) {
    return prev;
  }
  return [...prev, incoming];
}

function extractErrorMessage(err: unknown, fallback: string): string {
  const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
  return axiosErr?.response?.data?.message || axiosErr?.message || fallback;
}

export const useCustomerChat = ({ enabled, isOpen }: UseCustomerChatOptions) => {
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeConvIdRef = useRef<number | null>(null);
  const isOpenRef = useRef<boolean>(isOpen);

  useEffect(() => {
    activeConvIdRef.current = conversation?.id ?? null;
  }, [conversation?.id]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const loadMessagesPage = useCallback(async (conversationId: number, page = 0) => {
    if (page === 0) {
      setLoadingMessages(true);
    } else {
      setLoadingOlder(true);
    }
    try {
      const pageData = await getChatMessages(conversationId, page, 30);
      const chronological = [...pageData.content].reverse();
      setCurrentPage(pageData.number);
      setHasOlderMessages(!pageData.last);
      setMessages((prev) => {
        if (page === 0) return chronological;
        const seen = new Set(prev.map((m) => m.id));
        const olderOnly = chronological.filter((m) => !seen.has(m.id));
        return [...olderOnly, ...prev];
      });
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load chat history."));
    } finally {
      setLoadingMessages(false);
      setLoadingOlder(false);
    }
  }, []);

  const markAsRead = useCallback(async (targetId?: number) => {
    const convId = targetId ?? activeConvIdRef.current;
    if (!convId) return;

    setConversation((prev) =>
      prev && prev.id === convId ? { ...prev, customerUnreadCount: 0 } : prev
    );

    const published = stompManager.publish("/app/chat.1on1.read", { conversationId: convId });
    if (!published) {
      try {
        await markChatConversationRead(convId);
      } catch {
        // Ignore transient mark-read failure
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setConversation(null);
      setMessages([]);
      setCurrentPage(0);
      setHasOlderMessages(false);
      setError(null);
      activeConvIdRef.current = null;
      return;
    }

    let cancelled = false;
    setLoadingConversation(true);
    setError(null);

    void getMyChatConversations(0, 10)
      .then(async (page) => {
        if (cancelled) return;
        const preferred =
          page.content.find((c) => c.status !== "CLOSED") || page.content[0] || null;
        setConversation(preferred);
        if (preferred) {
          await loadMessagesPage(preferred.id, 0);
        } else {
          setMessages([]);
          setHasOlderMessages(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractErrorMessage(err, "Unable to initialize support chat."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingConversation(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, loadMessagesPage]);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    const unsubConn = stompManager.onConnectionChange(setConnected);

    const unsubMessages = stompManager.subscribe("/user/queue/chat.messages", (frame) => {
      try {
        const event = JSON.parse(frame.body) as ChatSocketEvent;
        switch (event.eventType) {
          case "NEW_MESSAGE": {
            const msg = event.data as ChatMessage;
            if (msg.conversationId === activeConvIdRef.current) {
              setMessages((prev) => appendUniqueMessage(prev, msg));
            }
            const isFromStaff = msg.senderRole !== "CUSTOMER" && msg.senderRole !== "SYSTEM";
            if (isFromStaff && msg.conversationId === activeConvIdRef.current && isOpenRef.current) {
              void markAsRead(msg.conversationId);
            } else if (isFromStaff && msg.conversationId === activeConvIdRef.current) {
              setConversation((prev) =>
                prev && prev.id === msg.conversationId
                  ? {
                      ...prev,
                      customerUnreadCount: (prev.customerUnreadCount || 0) + 1,
                      lastMessageAt: msg.createdAt,
                      lastMessagePreview: msg.content || prev.lastMessagePreview,
                    }
                  : prev
              );
            }
            break;
          }
          case "CONVERSATION_CLAIMED":
          case "CONVERSATION_TRANSFERRED":
          case "CONVERSATION_CLOSED": {
            const updated = event.data as ChatConversation;
            if (updated.id === activeConvIdRef.current) {
              setConversation(updated);
            }
            break;
          }
          case "MESSAGE_READ": {
            const receipt = event.data as ChatReadReceipt;
            if (
              receipt.conversationId === activeConvIdRef.current &&
              receipt.readerRole !== "CUSTOMER"
            ) {
              setMessages((prev) =>
                prev.map((m) => (m.senderRole === "CUSTOMER" ? { ...m, isRead: true } : m))
              );
            }
            break;
          }
        }
      } catch (err) {
        console.error("Failed to parse customer chat socket event:", err);
      }
    });

    const unsubErrors = stompManager.subscribe("/user/queue/errors", (frame) => {
      try {
        const payload = JSON.parse(frame.body) as { message?: string };
        if (payload.message) {
          setError(payload.message);
        }
      } catch {
        setError("Unable to deliver message.");
      }
    });

    return () => {
      unsubConn();
      unsubMessages();
      unsubErrors();
    };
  }, [enabled, markAsRead]);

  useEffect(() => {
    if (enabled && isOpen && conversation && conversation.customerUnreadCount > 0) {
      void markAsRead(conversation.id);
    }
  }, [enabled, isOpen, conversation, markAsRead]);

  const openOrStartConversation = useCallback(
    async (payload: ChatConversationCreatePayload = {}) => {
      if (!enabled) return null;
      setLoadingConversation(true);
      setError(null);
      try {
        const conv = await openOrGetChatConversation(payload);
        setConversation(conv);
        activeConvIdRef.current = conv.id;
        await loadMessagesPage(conv.id, 0);
        if (conv.customerUnreadCount > 0) {
          void markAsRead(conv.id);
        }
        return conv;
      } catch (err) {
        setError(extractErrorMessage(err, "Unable to open support conversation."));
        return null;
      } finally {
        setLoadingConversation(false);
      }
    },
    [enabled, loadMessagesPage, markAsRead]
  );

  const sendTextMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const parsed = chatTextMessageSchema.safeParse(rawText);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || "Invalid message");
        return false;
      }
      setError(null);

      let targetConv = conversation;
      if (!targetConv || targetConv.status === "CLOSED") {
        targetConv = await openOrStartConversation({
          contextType: "GENERAL",
          initialMessage: parsed.data,
        });
        return Boolean(targetConv);
      }

      const sent = stompManager.publish("/app/chat.1on1.send", {
        conversationId: targetConv.id,
        messageType: "TEXT",
        content: parsed.data,
      });
      if (!sent) {
        setError("Realtime connection is reconnecting. Please try again.");
      }
      return sent;
    },
    [conversation, openOrStartConversation]
  );

  const sendImageFile = useCallback(
    async (file: File): Promise<boolean> => {
      const parsed = chatImageFileSchema.safeParse(file);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || "Invalid image file");
        return false;
      }

      let targetConv = conversation;
      if (!targetConv || targetConv.status === "CLOSED") {
        targetConv = await openOrStartConversation({ contextType: "GENERAL" });
        if (!targetConv) return false;
      }

      setUploadingImage(true);
      setError(null);
      try {
        const uploaded = await uploadChatImage(parsed.data);
        const sent = stompManager.publish("/app/chat.1on1.send", {
          conversationId: targetConv.id,
          messageType: "IMAGE",
          attachmentUrl: uploaded.url,
          attachmentPublicId: uploaded.publicId,
        });
        if (!sent) {
          setError("Image uploaded, but realtime connection is reconnecting. Please retry.");
        }
        return sent;
      } catch (err) {
        setError(extractErrorMessage(err, "Failed to upload image attachment."));
        return false;
      } finally {
        setUploadingImage(false);
      }
    },
    [conversation, openOrStartConversation]
  );

  const loadOlderMessages = useCallback(async () => {
    if (!conversation || !hasOlderMessages || loadingOlder) return;
    await loadMessagesPage(conversation.id, currentPage + 1);
  }, [conversation, currentPage, hasOlderMessages, loadingOlder, loadMessagesPage]);

  return {
    conversation,
    messages,
    unreadCount: conversation?.customerUnreadCount ?? 0,
    hasOlderMessages,
    loadingConversation,
    loadingMessages,
    loadingOlder,
    uploadingImage,
    connected,
    error,
    clearError: () => setError(null),
    openOrStartConversation,
    sendTextMessage,
    sendImageFile,
    loadOlderMessages,
    markAsRead,
  };
};
