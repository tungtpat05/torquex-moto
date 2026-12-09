import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import PushPinIcon from "@mui/icons-material/PushPin";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import BlockIcon from "@mui/icons-material/Block";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import { useLocation, useNavigate } from "react-router-dom";
import { LiveChatMessage, LivestreamStatus } from "../../types/livestream";

interface LiveChatPanelProps {
  messages: LiveChatMessage[];
  pinnedMessage: LiveChatMessage | null;
  status: LivestreamStatus;
  connected: boolean;
  isLogin: boolean;
  canModerate?: boolean;
  chatError: string | null;
  onClearError: () => void;
  onSendMessage: (content: string) => boolean;
  onPinMessage?: (messageId: number) => void;
  onDeleteMessage?: (messageId: number) => void;
  onBanUser?: (msg: LiveChatMessage) => void;
}

const LiveChatPanel = ({
  messages,
  pinnedMessage,
  status,
  connected,
  isLogin,
  canModerate = false,
  chatError,
  onClearError,
  onSendMessage,
  onPinMessage,
  onDeleteMessage,
  onBanUser,
}: LiveChatPanelProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !autoScroll) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, autoScroll]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoScroll(distanceFromBottom < 48);
  };

  const scrollToBottom = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setAutoScroll(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (onSendMessage(draft)) {
      setDraft("");
      scrollToBottom();
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        height: { xs: 480, lg: "100%" },
        minHeight: 480,
        maxHeight: { lg: 640 },
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#0F0F14",
        border: "1px solid rgba(255, 255, 255, 0.10)",
        borderTop: "1px solid rgba(255, 255, 255, 0.22)",
        borderRadius: "14px",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 2,
          py: 1.5,
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography
          sx={{
            fontFamily: "var(--font-display)",
            fontWeight: 800,
            fontSize: "0.95rem",
            letterSpacing: "0.02em",
            color: "#F4F4F5",
          }}
        >
          PADDOCK LIVE CHAT
        </Typography>

        <Chip
          size="small"
          label={connected ? "CONNECTED" : "CONNECTING"}
          sx={{
            height: 22,
            fontFamily: "var(--font-mono)",
            fontSize: "0.64rem",
            fontWeight: 700,
            backgroundColor: connected ? "rgba(34, 197, 94, 0.12)" : "rgba(250, 204, 21, 0.12)",
            color: connected ? "#4ADE80" : "#FACC15",
            border: connected
              ? "1px solid rgba(34, 197, 94, 0.28)"
              : "1px solid rgba(250, 204, 21, 0.28)",
          }}
        />
      </Box>

      {/* Pinned Message Banner */}
      {pinnedMessage && (
        <Box
          sx={{
            px: 2,
            py: 1.1,
            backgroundColor: "rgba(255, 103, 0, 0.10)",
            borderBottom: "1px solid rgba(255, 103, 0, 0.28)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Box sx={{ display: "flex", gap: 1, minWidth: 0 }}>
            <PushPinIcon sx={{ fontSize: 16, color: "#FF6700", mt: 0.25, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  color: "#FF6700",
                }}
              >
                PINNED • {pinnedMessage.senderName}
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "#F4F4F5", fontSize: "0.82rem", wordBreak: "break-word" }}
              >
                {pinnedMessage.content}
              </Typography>
            </Box>
          </Box>

          {canModerate && onPinMessage && (
            <Tooltip title="Unpin message">
              <IconButton
                size="small"
                onClick={() => onPinMessage(pinnedMessage.id)}
                sx={{ color: "#FF6700", p: 0.4 }}
              >
                <PushPinIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      )}

      {/* Messages Viewport */}
      <Box
        ref={listRef}
        onScroll={handleScroll}
        sx={{
          flex: 1,
          overflowY: "auto",
          px: 1.75,
          py: 1.5,
          display: "flex",
          flexDirection: "column",
          gap: 1,
          position: "relative",
        }}
      >
        {messages.length === 0 ? (
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              px: 2,
            }}
          >
            <Typography variant="body2" sx={{ color: "#71717A", fontSize: "0.85rem" }}>
              {status === "LIVE"
                ? "No messages yet. Start the paddock conversation!"
                : "Chat history is quiet right now."}
            </Typography>
          </Box>
        ) : (
          messages.map((msg) => {
            const isStaffSender = msg.senderRole === "STAFF" || msg.senderRole === "ADMIN";
            return (
              <Box
                key={msg.id}
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 1,
                  px: 1,
                  py: 0.6,
                  borderRadius: "8px",
                  backgroundColor: isStaffSender ? "rgba(255, 103, 0, 0.06)" : "transparent",
                  "&:hover": {
                    backgroundColor: "rgba(255, 255, 255, 0.04)",
                    "& .mod-actions": { opacity: 1 },
                  },
                }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, mr: 0.75 }}>
                    {isStaffSender && (
                      <Box
                        component="span"
                        sx={{
                          px: 0.6,
                          py: 0.15,
                          borderRadius: "4px",
                          backgroundColor: "#FF6700",
                          color: "#070709",
                          fontFamily: "var(--font-mono)",
                          fontWeight: 900,
                          fontSize: "0.6rem",
                          lineHeight: 1.2,
                        }}
                      >
                        {msg.senderRole}
                      </Box>
                    )}
                    <Typography
                      component="span"
                      sx={{
                        fontFamily: "var(--font-body)",
                        fontWeight: 700,
                        fontSize: "0.8rem",
                        color: isStaffSender ? "#FF6700" : "#E4E4E7",
                      }}
                    >
                      {msg.senderName}
                    </Typography>
                  </Box>
                  <Typography
                    component="span"
                    sx={{
                      fontFamily: "var(--font-body)",
                      fontSize: "0.84rem",
                      color: "#D4D4D8",
                      wordBreak: "break-word",
                    }}
                  >
                    {msg.content}
                  </Typography>
                </Box>

                {canModerate && (
                  <Box
                    className="mod-actions"
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.25,
                      opacity: { xs: 1, md: 0.25 },
                      transition: "opacity 0.15s ease",
                      flexShrink: 0,
                    }}
                  >
                    {onPinMessage && (
                      <Tooltip title={pinnedMessage?.id === msg.id ? "Unpin" : "Pin message"}>
                        <IconButton
                          size="small"
                          aria-label="Pin message"
                          onClick={() => onPinMessage(msg.id)}
                          sx={{
                            p: 0.35,
                            color: pinnedMessage?.id === msg.id ? "#FF6700" : "#A1A1AA",
                            "&:hover": { color: "#FF6700" },
                          }}
                        >
                          <PushPinIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {onDeleteMessage && (
                      <Tooltip title="Delete message">
                        <IconButton
                          size="small"
                          aria-label="Delete message"
                          onClick={() => onDeleteMessage(msg.id)}
                          sx={{ p: 0.35, color: "#A1A1AA", "&:hover": { color: "#EF4444" } }}
                        >
                          <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {onBanUser && msg.senderRole === "CUSTOMER" && (
                      <Tooltip title={`Ban ${msg.senderName}`}>
                        <IconButton
                          size="small"
                          aria-label="Ban user"
                          onClick={() => onBanUser(msg)}
                          sx={{ p: 0.35, color: "#A1A1AA", "&:hover": { color: "#EF4444" } }}
                        >
                          <BlockIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                )}
              </Box>
            );
          })
        )}
      </Box>

      {/* Scroll Resume Pill */}
      {!autoScroll && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 0.5, backgroundColor: "#0F0F14" }}>
          <Button
            size="small"
            startIcon={<ArrowDownwardIcon sx={{ fontSize: 14 }} />}
            onClick={scrollToBottom}
            sx={{
              fontFamily: "var(--font-mono)",
              fontSize: "0.68rem",
              color: "#FF6700",
              backgroundColor: "rgba(255, 103, 0, 0.12)",
              borderRadius: "999px",
              px: 1.5,
            }}
          >
            Jump to latest
          </Button>
        </Box>
      )}

      {/* Feedback Error Banner (Rate Limit / Ban) */}
      {chatError && (
        <Alert
          severity="warning"
          onClose={onClearError}
          sx={{
            mx: 1.5,
            mb: 1,
            py: 0.25,
            borderRadius: "8px",
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            color: "#FDE68A",
            border: "1px solid rgba(245, 158, 11, 0.32)",
            fontSize: "0.78rem",
          }}
        >
          {chatError}
        </Alert>
      )}

      {/* Input Area (Option 1: Authenticated users only) */}
      <Box
        sx={{
          p: 1.5,
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
          backgroundColor: "#16161D",
        }}
      >
        {!isLogin ? (
          <Button
            fullWidth
            variant="outlined"
            startIcon={<LockOutlinedIcon fontSize="small" />}
            onClick={() => navigate("/login", { state: { from: location } })}
            sx={{
              py: 1,
              borderRadius: "8px",
              borderColor: "rgba(255, 103, 0, 0.45)",
              color: "#FF6700",
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              textTransform: "none",
              "&:hover": {
                borderColor: "#FF6700",
                backgroundColor: "rgba(255, 103, 0, 0.10)",
              },
            }}
          >
            Sign in to join race chat
          </Button>
        ) : (
          <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", gap: 1 }}>
            <TextField
              fullWidth
              size="small"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== "LIVE"}
              placeholder={
                status === "LIVE"
                  ? "Send a message to the paddock..."
                  : "Chat opens when stream is LIVE"
              }
              inputProps={{ maxLength: 500, "aria-label": "Live chat message input" }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  backgroundColor: "#0F0F14",
                  color: "#F4F4F5",
                  borderRadius: "8px",
                  fontSize: "0.86rem",
                  "& fieldset": { borderColor: "rgba(255, 255, 255, 0.14)" },
                  "&:hover fieldset": { borderColor: "#FF6700" },
                  "&.Mui-focused fieldset": { borderColor: "#FF6700" },
                },
              }}
            />
            <IconButton
              type="submit"
              disabled={status !== "LIVE" || !draft.trim()}
              aria-label="Send chat message"
              sx={{
                backgroundColor: "#FF6700",
                color: "#070709",
                borderRadius: "8px",
                px: 1.25,
                "&:hover": { backgroundColor: "#FF7D24" },
                "&.Mui-disabled": {
                  backgroundColor: "rgba(255, 255, 255, 0.08)",
                  color: "#71717A",
                },
              }}
            >
              <SendIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default LiveChatPanel;
