import { useCallback, useEffect, useRef, useState } from "react";
import { stompManager } from "../lib/stompClient";
import { chatImageFileSchema, chatTextMessageSchema } from "../schemas/chatSchema";
import {
  claimStaffChatConversation,
  closeStaffChatConversation,
  getAssignableChatStaff,
  getChatMessages,
  getStaffChatConversations,
  getStaffChatSummary,
  markChatConversationRead,
  transferStaffChatConversation,
  uploadChatImage,
} from "../services/chatService";
import {
  ChatConversation,
  ChatMessage,
  ChatParticipantSummary,
  ChatReadReceipt,
  ChatSocketEvent,
  ChatStaffSummary,
  StaffChatTab,
} from "../types/chat";

interface UseStaffChatInboxOptions {
  enabled: boolean;
  currentUserId?: number | null;
}

const DEFAULT_SUMMARY: ChatStaffSummary = {
  waitingCount: 0,
  myActiveCount: 0,
  myUnreadCount: 0,
  closedCount: 0,
};

function upsertConversation(list: ChatConversation[], item: ChatConversation): ChatConversation[] {
  const filtered = list.filter((c) => c.id !== item.id);
  return [item, ...filtered];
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

export const useStaffChatInbox = ({ enabled, currentUserId }: UseStaffChatInboxOptions) => {
  const [activeTab, setActiveTab] = useState<StaffChatTab>("WAITING");
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [summary, setSummary] = useState<ChatStaffSummary>(DEFAULT_SUMMARY);
  const [assignableStaff, setAssignableStaff] = useState<ChatParticipantSummary[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTabRef = useRef<StaffChatTab>(activeTab);
  const selectedConvRef = useRef<ChatConversation | null>(selectedConversation);
  const currentUserIdRef = useRef<number | null | undefined>(currentUserId);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    selectedConvRef.current = selectedConversation;
  }, [selectedConversation]);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  const refreshSummary = useCallback(async () => {
    if (!enabled) return;
    try {
      const next = await getStaffChatSummary();
      setSummary(next);
    } catch {
      // Ignore silent background summary refresh errors
    }
  }, [enabled]);

  const fetchTabConversations = useCallback(
    async (tab: StaffChatTab) => {
      if (!enabled) return;
      setLoadingList(true);
      try {
        const page = await getStaffChatConversations(tab, 0, 50);
        setConversations(page.content);
      } catch (err) {
        setError(extractErrorMessage(err, "Failed to load support conversations."));
      } finally {
        setLoadingList(false);
      }
    },
    [enabled]
  );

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
      setError(extractErrorMessage(err, "Failed to load conversation messages."));
    } finally {
      setLoadingMessages(false);
      setLoadingOlder(false);
    }
  }, []);

  const markAsRead = useCallback(
    async (conv: ChatConversation) => {
      if (
        conv.status !== "ACTIVE" ||
        !conv.assignedStaff ||
        conv.assignedStaff.id !== currentUserIdRef.current
      ) {
        return;
      }

      setConversations((prev) =>
        prev.map((item) => (item.id === conv.id ? { ...item, staffUnreadCount: 0 } : item))
      );
      setSelectedConversation((prev) =>
        prev && prev.id === conv.id ? { ...prev, staffUnreadCount: 0 } : prev
      );

      const published = stompManager.publish("/app/chat.1on1.read", { conversationId: conv.id });
      if (!published) {
        try {
          await markChatConversationRead(conv.id);
        } catch {
          // Ignore transient fallback failure
        }
      }
      void refreshSummary();
    },
    [refreshSummary]
  );

  const selectConversation = useCallback(
    async (conv: ChatConversation) => {
      setSelectedConversation(conv);
      selectedConvRef.current = conv;
      setError(null);
      await loadMessagesPage(conv.id, 0);
      if (conv.staffUnreadCount > 0) {
        await markAsRead(conv);
      }
    },
    [loadMessagesPage, markAsRead]
  );

  useEffect(() => {
    if (!enabled) return;
    void fetchTabConversations(activeTab);
    void refreshSummary();
  }, [enabled, activeTab, fetchTabConversations, refreshSummary]);

  useEffect(() => {
    if (!enabled) return;
    void getAssignableChatStaff()
      .then(setAssignableStaff)
      .catch(() => {
        // Non-critical list until Transfer modal opens
      });
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    const unsubConn = stompManager.onConnectionChange(setConnected);

    const handleLifecycleEvent = (event: ChatSocketEvent) => {
      const updated = event.data as ChatConversation;
      if (!updated || !updated.id) return;

      if (selectedConvRef.current?.id === updated.id) {
        setSelectedConversation(updated);
      }

      const tab = activeTabRef.current;
      if (event.eventType === "NEW_CONVERSATION" || event.eventType === "WAITING_MESSAGE") {
        if (tab === "WAITING" && updated.status === "WAITING") {
          setConversations((prev) => upsertConversation(prev, updated));
        }
      } else if (event.eventType === "CONVERSATION_CLAIMED") {
        if (tab === "WAITING") {
          setConversations((prev) => prev.filter((c) => c.id !== updated.id));
        } else if (
          tab === "MY_ACTIVE" &&
          updated.assignedStaff?.id === currentUserIdRef.current
        ) {
          setConversations((prev) => upsertConversation(prev, updated));
        }
      } else if (
        event.eventType === "CONVERSATION_TRANSFERRED" ||
        event.eventType === "CONVERSATION_CLOSED"
      ) {
        void fetchTabConversations(tab);
      }

      void refreshSummary();
    };

    const unsubInbox = stompManager.subscribe("/topic/staff.inbox", (frame) => {
      try {
        const event = JSON.parse(frame.body) as ChatSocketEvent;
        handleLifecycleEvent(event);
      } catch (err) {
        console.error("Failed to parse staff inbox event:", err);
      }
    });

    const unsubUserQueue = stompManager.subscribe("/user/queue/chat.messages", (frame) => {
      try {
        const event = JSON.parse(frame.body) as ChatSocketEvent;
        switch (event.eventType) {
          case "NEW_MESSAGE": {
            const msg = event.data as ChatMessage;
            const currentSelected = selectedConvRef.current;
            if (currentSelected && msg.conversationId === currentSelected.id) {
              setMessages((prev) => appendUniqueMessage(prev, msg));
              if (
                msg.senderRole === "CUSTOMER" &&
                currentSelected.status === "ACTIVE" &&
                currentSelected.assignedStaff?.id === currentUserIdRef.current
              ) {
                void markAsRead(currentSelected);
              }
            } else if (msg.senderRole === "CUSTOMER") {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === msg.conversationId
                    ? {
                        ...c,
                        staffUnreadCount: (c.staffUnreadCount || 0) + 1,
                        lastMessageAt: msg.createdAt,
                        lastMessagePreview: msg.content || c.lastMessagePreview,
                      }
                    : c
                )
              );
              void refreshSummary();
            }
            break;
          }
          case "CONVERSATION_CLAIMED":
          case "CONVERSATION_TRANSFERRED":
          case "CONVERSATION_CLOSED": {
            handleLifecycleEvent(event);
            break;
          }
          case "MESSAGE_READ": {
            const receipt = event.data as ChatReadReceipt;
            if (
              selectedConvRef.current?.id === receipt.conversationId &&
              receipt.readerRole === "CUSTOMER"
            ) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.senderRole === "STAFF" || m.senderRole === "ADMIN"
                    ? { ...m, isRead: true }
                    : m
                )
              );
            }
            break;
          }
        }
      } catch (err) {
        console.error("Failed to parse staff user queue event:", err);
      }
    });

    const unsubErrors = stompManager.subscribe("/user/queue/errors", (frame) => {
      try {
        const payload = JSON.parse(frame.body) as { message?: string };
        if (payload.message) {
          setError(payload.message);
        }
      } catch {
        setError("Unable to process chat operation.");
      }
    });

    return () => {
      unsubConn();
      unsubInbox();
      unsubUserQueue();
      unsubErrors();
    };
  }, [enabled, fetchTabConversations, markAsRead, refreshSummary]);

  const claimSelected = useCallback(async () => {
    const conv = selectedConvRef.current;
    if (!conv) return;
    setActionBusy(true);
    setError(null);
    try {
      const updated = await claimStaffChatConversation(conv.id);
      setSelectedConversation(updated);
      selectedConvRef.current = updated;
      await loadMessagesPage(updated.id, 0);
      if (updated.staffUnreadCount > 0) {
        await markAsRead(updated);
      }
      setActiveTab("MY_ACTIVE");
      await fetchTabConversations("MY_ACTIVE");
      await refreshSummary();
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to claim conversation."));
      await fetchTabConversations(activeTabRef.current);
      await refreshSummary();
    } finally {
      setActionBusy(false);
    }
  }, [fetchTabConversations, loadMessagesPage, markAsRead, refreshSummary]);

  const transferSelected = useCallback(
    async (targetStaffId: number) => {
      const conv = selectedConvRef.current;
      if (!conv) return false;
      setActionBusy(true);
      setError(null);
      try {
        const updated = await transferStaffChatConversation(conv.id, targetStaffId);
        setSelectedConversation(updated);
        selectedConvRef.current = updated;
        await loadMessagesPage(updated.id, 0);
        await fetchTabConversations(activeTabRef.current);
        await refreshSummary();
        return true;
      } catch (err) {
        setError(extractErrorMessage(err, "Unable to transfer conversation."));
        return false;
      } finally {
        setActionBusy(false);
      }
    },
    [fetchTabConversations, loadMessagesPage, refreshSummary]
  );

  const closeSelected = useCallback(async () => {
    const conv = selectedConvRef.current;
    if (!conv) return false;
    setActionBusy(true);
    setError(null);
    try {
      const updated = await closeStaffChatConversation(conv.id);
      setSelectedConversation(updated);
      selectedConvRef.current = updated;
      await loadMessagesPage(updated.id, 0);
      await fetchTabConversations(activeTabRef.current);
      await refreshSummary();
      return true;
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to close conversation."));
      return false;
    } finally {
      setActionBusy(false);
    }
  }, [fetchTabConversations, loadMessagesPage, refreshSummary]);

  const sendTextMessage = useCallback((rawText: string): boolean => {
    const conv = selectedConvRef.current;
    if (!conv) return false;
    const parsed = chatTextMessageSchema.safeParse(rawText);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid message");
      return false;
    }
    setError(null);
    const sent = stompManager.publish("/app/chat.1on1.send", {
      conversationId: conv.id,
      messageType: "TEXT",
      content: parsed.data,
    });
    if (!sent) {
      setError("Realtime connection is reconnecting. Please try again.");
    }
    return sent;
  }, []);

  const sendImageFile = useCallback(async (file: File): Promise<boolean> => {
    const conv = selectedConvRef.current;
    if (!conv) return false;
    const parsed = chatImageFileSchema.safeParse(file);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid image file");
      return false;
    }

    setUploadingImage(true);
    setError(null);
    try {
      const uploaded = await uploadChatImage(parsed.data);
      const sent = stompManager.publish("/app/chat.1on1.send", {
        conversationId: conv.id,
        messageType: "IMAGE",
        attachmentUrl: uploaded.url,
        attachmentPublicId: uploaded.publicId,
      });
      if (!sent) {
        setError("Image uploaded, but realtime connection is reconnecting. Please retry.");
      }
      return sent;
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to upload image."));
      return false;
    } finally {
      setUploadingImage(false);
    }
  }, []);

  const sendProductCard = useCallback((productId: number, note?: string): boolean => {
    const conv = selectedConvRef.current;
    if (!conv) return false;
    setError(null);
    const sent = stompManager.publish("/app/chat.1on1.send", {
      conversationId: conv.id,
      messageType: "PRODUCT_CARD",
      productId,
      content: note?.trim() || undefined,
    });
    if (!sent) {
      setError("Realtime connection is reconnecting. Please try again.");
    }
    return sent;
  }, []);

  const loadOlderMessages = useCallback(async () => {
    if (!selectedConvRef.current || !hasOlderMessages || loadingOlder) return;
    await loadMessagesPage(selectedConvRef.current.id, currentPage + 1);
  }, [currentPage, hasOlderMessages, loadingOlder, loadMessagesPage]);

  return {
    activeTab,
    setActiveTab,
    conversations,
    summary,
    assignableStaff,
    selectedConversation,
    messages,
    hasOlderMessages,
    loadingList,
    loadingMessages,
    loadingOlder,
    actionBusy,
    uploadingImage,
    connected,
    error,
    clearError: () => setError(null),
    refreshInbox: () => {
      void fetchTabConversations(activeTab);
      void refreshSummary();
    },
    selectConversation,
    claimSelected,
    transferSelected,
    closeSelected,
    sendTextMessage,
    sendImageFile,
    sendProductCard,
    loadOlderMessages,
  };
};
