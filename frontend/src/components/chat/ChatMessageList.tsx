import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import { ChatMessage } from "../../types/chat";
import ProductCardBubble from "./ProductCardBubble";

interface ChatMessageListProps {
  messages: ChatMessage[];
  viewerSide: "CUSTOMER" | "STAFF";
  loading?: boolean;
  hasOlder?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => void;
  emptyTitle?: string;
  emptySubtitle?: string;
}

function formatMessageTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const ChatMessageList = ({
  messages,
  viewerSide,
  loading = false,
  hasOlder = false,
  loadingOlder = false,
  onLoadOlder,
  emptyTitle = "No messages yet",
  emptySubtitle = "Send a message to start the conversation.",
}: ChatMessageListProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(0);
  const prevFirstIdRef = useRef<number | null>(null);
  const prevScrollHeightRef = useRef(0);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const firstId = messages[0]?.id ?? null;
    const isPrepend =
      prevFirstIdRef.current !== null &&
      firstId !== null &&
      firstId !== prevFirstIdRef.current &&
      messages.length > prevLengthRef.current;

    if (isPrepend) {
      const addedHeight = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = Math.max(0, addedHeight);
    } else if (messages.length !== prevLengthRef.current) {
      el.scrollTop = el.scrollHeight;
    }

    prevLengthRef.current = messages.length;
    prevFirstIdRef.current = firstId;
    prevScrollHeightRef.current = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && messages.length > 0 && prevLengthRef.current === 0) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleTriggerOlder = () => {
    const el = scrollRef.current;
    if (el) {
      prevScrollHeightRef.current = el.scrollHeight;
    }
    onLoadOlder?.();
  };

  const lastOwnMessageId = [...messages]
    .reverse()
    .find((m) => {
      if (m.messageType === "SYSTEM") return false;
      return viewerSide === "CUSTOMER"
        ? m.senderRole === "CUSTOMER"
        : m.senderRole === "STAFF" || m.senderRole === "ADMIN";
    })?.id;

  return (
    <>
      <Box
        ref={scrollRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          px: 2,
          py: 1.5,
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
        }}
      >
        {hasOlder && onLoadOlder && (
          <Box sx={{ display: "flex", justifyContent: "center", pb: 0.5 }}>
            <Button
              size="small"
              disabled={loadingOlder}
              onClick={handleTriggerOlder}
              startIcon={
                loadingOlder ? (
                  <CircularProgress size={12} sx={{ color: "#FF6700" }} />
                ) : (
                  <ExpandLessIcon sx={{ fontSize: 15 }} />
                )
              }
              sx={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.68rem",
                color: "#A1A1AA",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "999px",
                px: 1.5,
                "&:hover": {
                  borderColor: "#FF6700",
                  color: "#FF6700",
                },
              }}
            >
              {loadingOlder ? "Loading..." : "Load earlier messages"}
            </Button>
          </Box>
        )}

        {loading && messages.length === 0 ? (
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              py: 6,
            }}
          >
            <CircularProgress size={26} sx={{ color: "#FF6700" }} />
          </Box>
        ) : messages.length === 0 ? (
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              px: 2,
              py: 4,
              gap: 0.75,
            }}
          >
            <ChatBubbleOutlineIcon sx={{ fontSize: 28, color: "#71717A" }} />
            <Typography sx={{ color: "#E4E4E7", fontSize: "0.88rem", fontWeight: 700 }}>
              {emptyTitle}
            </Typography>
            <Typography sx={{ color: "#A1A1AA", fontSize: "0.78rem", maxWidth: 260 }}>
              {emptySubtitle}
            </Typography>
          </Box>
        ) : (
          messages.map((msg) => {
            if (msg.messageType === "SYSTEM") {
              return (
                <Box
                  key={msg.id}
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    my: 0.5,
                  }}
                >
                  <Typography
                    sx={{
                      px: 1.5,
                      py: 0.4,
                      borderRadius: "999px",
                      backgroundColor: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.66rem",
                      color: "#A1A1AA",
                      textAlign: "center",
                    }}
                  >
                    {msg.content}
                  </Typography>
                </Box>
              );
            }

            const isOwn =
              viewerSide === "CUSTOMER"
                ? msg.senderRole === "CUSTOMER"
                : msg.senderRole === "STAFF" || msg.senderRole === "ADMIN";

            return (
              <Box
                key={msg.id}
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: isOwn ? "flex-end" : "flex-start",
                  gap: 0.35,
                }}
              >
                {!isOwn && (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 0.5 }}>
                    {(msg.senderRole === "STAFF" || msg.senderRole === "ADMIN") && (
                      <Box
                        component="span"
                        sx={{
                          px: 0.6,
                          py: 0.1,
                          borderRadius: "4px",
                          backgroundColor: "#FF6700",
                          color: "#070709",
                          fontFamily: "var(--font-mono)",
                          fontWeight: 900,
                          fontSize: "0.58rem",
                          lineHeight: 1.2,
                        }}
                      >
                        SPECIALIST
                      </Box>
                    )}
                    <Typography
                      sx={{
                        fontFamily: "var(--font-body)",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: "#A1A1AA",
                      }}
                    >
                      {msg.senderName}
                    </Typography>
                  </Box>
                )}

                {msg.messageType === "PRODUCT_CARD" && msg.productSnapshot && (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.6, alignItems: isOwn ? "flex-end" : "flex-start" }}>
                    <ProductCardBubble product={msg.productSnapshot} compact={viewerSide === "CUSTOMER"} />
                    {msg.content && (
                      <Box
                        sx={{
                          maxWidth: "85%",
                          px: 1.5,
                          py: 0.9,
                          borderRadius: isOwn ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                          backgroundColor: isOwn ? "#FF6700" : "#16161D",
                          color: isOwn ? "#070709" : "#F4F4F5",
                          border: isOwn ? "none" : "1px solid rgba(255, 255, 255, 0.10)",
                        }}
                      >
                        <Typography sx={{ fontSize: "0.84rem", fontWeight: isOwn ? 600 : 400, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                          {msg.content}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}

                {msg.messageType === "IMAGE" && msg.attachmentUrl && (
                  <Box
                    sx={{
                      maxWidth: "82%",
                      borderRadius: isOwn ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                      overflow: "hidden",
                      backgroundColor: isOwn ? "#FF6700" : "#16161D",
                      border: isOwn ? "1px solid rgba(255, 103, 0, 0.55)" : "1px solid rgba(255, 255, 255, 0.12)",
                    }}
                  >
                    <Box
                      component="img"
                      src={msg.attachmentUrl}
                      alt={msg.content || "Chat attachment"}
                      onClick={() => setPreviewImageUrl(msg.attachmentUrl || null)}
                      sx={{
                        display: "block",
                        maxWidth: "100%",
                        maxHeight: 220,
                        objectFit: "cover",
                        cursor: "zoom-in",
                        backgroundColor: "#070709",
                      }}
                    />
                    {msg.content && (
                      <Typography
                        sx={{
                          px: 1.4,
                          py: 0.75,
                          fontSize: "0.82rem",
                          fontWeight: isOwn ? 600 : 400,
                          color: isOwn ? "#070709" : "#F4F4F5",
                          wordBreak: "break-word",
                        }}
                      >
                        {msg.content}
                      </Typography>
                    )}
                  </Box>
                )}

                {msg.messageType === "TEXT" && (
                  <Box
                    sx={{
                      maxWidth: "84%",
                      px: 1.5,
                      py: 0.9,
                      borderRadius: isOwn ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                      backgroundColor: isOwn ? "#FF6700" : "#16161D",
                      color: isOwn ? "#070709" : "#F4F4F5",
                      border: isOwn ? "none" : "1px solid rgba(255, 255, 255, 0.10)",
                    }}
                  >
                    <Typography
                      sx={{
                        fontFamily: "var(--font-body)",
                        fontSize: "0.85rem",
                        fontWeight: isOwn ? 600 : 400,
                        lineHeight: 1.45,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {msg.content}
                    </Typography>
                  </Box>
                )}

                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 0.5 }}>
                  <Typography
                    className="tabular-nums"
                    sx={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.62rem",
                      color: "#71717A",
                    }}
                  >
                    {formatMessageTime(msg.createdAt)}
                  </Typography>
                  {isOwn && msg.id === lastOwnMessageId && (
                    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.3, color: msg.isRead ? "#FF6700" : "#71717A" }}>
                      <DoneAllIcon sx={{ fontSize: 12 }} />
                      <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem" }}>
                        {msg.isRead ? "Seen" : "Sent"}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Box>
            );
          })
        )}
      </Box>

      <Dialog
        open={Boolean(previewImageUrl)}
        onClose={() => setPreviewImageUrl(null)}
        maxWidth="md"
        PaperProps={{
          sx: {
            backgroundColor: "#0F0F14",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: "14px",
            overflow: "hidden",
            position: "relative",
          },
        }}
      >
        <IconButton
          onClick={() => setPreviewImageUrl(null)}
          aria-label="Close image preview"
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            backgroundColor: "rgba(7, 7, 9, 0.72)",
            color: "#F4F4F5",
            "&:hover": { backgroundColor: "#FF6700", color: "#070709" },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
        {previewImageUrl && (
          <Box
            component="img"
            src={previewImageUrl}
            alt="Full size chat attachment"
            sx={{
              display: "block",
              maxWidth: "90vw",
              maxHeight: "82vh",
              objectFit: "contain",
            }}
          />
        )}
      </Dialog>
    </>
  );
};

export default ChatMessageList;
