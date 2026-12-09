import React, { ReactNode, useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context";
import {
  OpenSupportChatOptions,
  SupportChatContext,
} from "../../context/SupportChatContext";
import { useCustomerChat } from "../../hooks/useCustomerChat";
import { normalizeRole } from "../../utils/role";
import ChatMessageList from "./ChatMessageList";

interface ChatWidgetProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  chatState: ReturnType<typeof useCustomerChat>;
}

function getStatusBadge(status?: string, staffName?: string | null) {
  if (status === "ACTIVE") {
    return {
      label: staffName ? `Specialist: ${staffName}` : "Connected",
      bg: "rgba(34, 197, 94, 0.12)",
      color: "#4ADE80",
      border: "rgba(34, 197, 94, 0.30)",
    };
  }
  if (status === "CLOSED") {
    return {
      label: "Closed",
      bg: "rgba(161, 161, 170, 0.14)",
      color: "#A1A1AA",
      border: "rgba(255, 255, 255, 0.16)",
    };
  }
  return {
    label: "Waiting for Specialist",
    bg: "rgba(255, 103, 0, 0.14)",
    color: "#FF6700",
    border: "rgba(255, 103, 0, 0.38)",
  };
}

const ChatWidget = ({ isOpen, onToggleOpen, chatState }: ChatWidgetProps) => {
  const { isLogin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [draft, setDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalizedRole = normalizeRole(user?.role);
  const isInternalUser = isLogin && (normalizedRole === "STAFF" || normalizedRole === "ADMIN");
  if (isInternalUser) {
    return null;
  }

  const isCustomer = isLogin && normalizedRole === "CUSTOMER";
  const {
    conversation,
    messages,
    unreadCount,
    hasOlderMessages,
    loadingConversation,
    loadingMessages,
    loadingOlder,
    uploadingImage,
    connected,
    error,
    clearError,
    openOrStartConversation,
    sendTextMessage,
    sendImageFile,
    loadOlderMessages,
  } = chatState;

  const statusMeta = getStatusBadge(conversation?.status, conversation?.assignedStaff?.fullName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft("");
    const ok = await sendTextMessage(text);
    if (!ok) {
      setDraft(text);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await sendImageFile(file);
  };

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: { xs: 16, md: 24 },
        right: { xs: 16, md: 24 },
        zIndex: 1250,
      }}
    >
      {isOpen ? (
        <Paper
          elevation={0}
          role="dialog"
          aria-label="TorqueX Support Chat"
          sx={{
            width: { xs: "calc(100vw - 32px)", sm: 392 },
            height: { xs: "72vh", sm: 548 },
            maxHeight: "calc(100dvh - 48px)",
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#0F0F14",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderTop: "1px solid rgba(255, 255, 255, 0.28)",
            borderRadius: "16px",
            boxShadow: "0 24px 64px rgba(0, 0, 0, 0.85), 0 0 28px rgba(255, 103, 0, 0.14)",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <Box
            sx={{
              px: 2,
              py: 1.5,
              backgroundColor: "#14141B",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "10px",
                  backgroundColor: "rgba(255, 103, 0, 0.16)",
                  border: "1px solid rgba(255, 103, 0, 0.40)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <SupportAgentIcon sx={{ fontSize: 19, color: "#FF6700" }} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                  <Typography
                    sx={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 800,
                      fontSize: "0.95rem",
                      color: "#FFFFFF",
                      lineHeight: 1.15,
                    }}
                  >
                    TorqueX Support
                  </Typography>
                  {isCustomer && (
                    <Box
                      title={connected ? "Realtime connected" : "Reconnecting"}
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        backgroundColor: connected ? "#22C55E" : "#FACC15",
                      }}
                    />
                  )}
                </Box>
                {isCustomer && conversation && (
                  <Chip
                    size="small"
                    label={statusMeta.label}
                    sx={{
                      mt: 0.4,
                      height: 20,
                      backgroundColor: statusMeta.bg,
                      color: statusMeta.color,
                      border: `1px solid ${statusMeta.border}`,
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.62rem",
                      fontWeight: 700,
                      "& .MuiChip-label": { px: 0.9 },
                    }}
                  />
                )}
              </Box>
            </Box>

            <IconButton
              size="small"
              aria-label="Close support chat"
              onClick={() => onToggleOpen(false)}
              sx={{
                color: "#A1A1AA",
                "&:hover": { color: "#FFFFFF", backgroundColor: "rgba(255,255,255,0.06)" },
              }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>

          {!isCustomer ? (
            <Box
              sx={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                p: 3.5,
                gap: 2,
              }}
            >
              <Box
                sx={{
                  width: 52,
                  height: 52,
                  borderRadius: "14px",
                  backgroundColor: "rgba(255, 103, 0, 0.14)",
                  border: "1px solid rgba(255, 103, 0, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <LockOutlinedIcon sx={{ fontSize: 26, color: "#FF6700" }} />
              </Box>
              <Typography
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 800,
                  fontSize: "1.1rem",
                  color: "#FFFFFF",
                }}
              >
                1-on-1 KTM Specialist Desk
              </Typography>
              <Typography sx={{ color: "#A1A1AA", fontSize: "0.86rem", lineHeight: 1.55 }}>
                Sign in with your TorqueX rider account to ask about motorcycle specs, availability,
                or share photos directly with our showroom team.
              </Typography>
              <Button
                fullWidth
                variant="contained"
                onClick={() => {
                  onToggleOpen(false);
                  navigate("/login", { state: { from: location } });
                }}
                sx={{
                  mt: 1,
                  py: 1.25,
                  borderRadius: "10px",
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  "&:hover": { backgroundColor: "#FF7D24" },
                }}
              >
                Sign In to Chat
              </Button>
            </Box>
          ) : (
            <>
              {/* Context Banner */}
              {conversation?.contextDetail?.product && (
                <Box
                  sx={{
                    px: 2,
                    py: 0.9,
                    backgroundColor: "rgba(255, 103, 0, 0.08)",
                    borderBottom: "1px solid rgba(255, 103, 0, 0.20)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                  }}
                >
                  <Typography
                    sx={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      color: "#FF6700",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    MODEL INQUIRY • {conversation.contextDetail.product.productName}
                  </Typography>
                </Box>
              )}

              {/* Messages */}
              <ChatMessageList
                messages={messages}
                viewerSide="CUSTOMER"
                loading={loadingConversation || loadingMessages}
                hasOlder={hasOlderMessages}
                loadingOlder={loadingOlder}
                onLoadOlder={() => void loadOlderMessages()}
                emptyTitle="Ready to assist"
                emptySubtitle="Send a message below and a TorqueX showroom specialist will claim your thread shortly."
              />

              {error && (
                <Alert
                  severity="warning"
                  onClose={clearError}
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
                  {error}
                </Alert>
              )}

              {/* Footer / Composer */}
              <Box
                sx={{
                  p: 1.5,
                  borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                  backgroundColor: "#14141B",
                }}
              >
                {conversation?.status === "CLOSED" ? (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    <Typography
                      sx={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.7rem",
                        color: "#A1A1AA",
                        textAlign: "center",
                      }}
                    >
                      This support session has been closed.
                    </Typography>
                    <Button
                      fullWidth
                      variant="contained"
                      startIcon={<AddCommentOutlinedIcon />}
                      disabled={loadingConversation}
                      onClick={() => void openOrStartConversation({ contextType: "GENERAL" })}
                      sx={{
                        backgroundColor: "#FF6700",
                        color: "#070709",
                        fontFamily: "var(--font-display)",
                        fontWeight: 800,
                        textTransform: "none",
                        borderRadius: "8px",
                        "&:hover": { backgroundColor: "#FF7D24" },
                      }}
                    >
                      Start New Conversation
                    </Button>
                  </Box>
                ) : (
                  <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      hidden
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileChange}
                    />
                    <Tooltip title="Attach image (max 5MB)">
                      <span>
                        <IconButton
                          size="small"
                          aria-label="Upload chat image"
                          disabled={uploadingImage || loadingConversation}
                          onClick={() => fileInputRef.current?.click()}
                          sx={{
                            color: "#A1A1AA",
                            border: "1px solid rgba(255, 255, 255, 0.14)",
                            borderRadius: "8px",
                            p: 0.85,
                            "&:hover": { color: "#FF6700", borderColor: "#FF6700" },
                          }}
                        >
                          {uploadingImage ? (
                            <CircularProgress size={16} sx={{ color: "#FF6700" }} />
                          ) : (
                            <AddPhotoAlternateOutlinedIcon fontSize="small" />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>

                    <TextField
                      fullWidth
                      size="small"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Ask a TorqueX specialist..."
                      inputProps={{ maxLength: 2000, "aria-label": "Support chat message input" }}
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          backgroundColor: "#1C1C26",
                          color: "#F4F4F5",
                          borderRadius: "8px",
                          fontSize: "0.86rem",
                          "& input::placeholder": {
                            color: "#A1A1AA",
                            opacity: 1,
                          },
                          "& fieldset": { borderColor: "rgba(255, 255, 255, 0.16)" },
                          "&:hover fieldset": { borderColor: "#FF6700" },
                          "&.Mui-focused fieldset": { borderColor: "#FF6700" },
                        },
                      }}
                    />

                    <IconButton
                      type="submit"
                      aria-label="Send support message"
                      disabled={!draft.trim() || uploadingImage || loadingConversation}
                      sx={{
                        backgroundColor: "#FF6700",
                        color: "#070709",
                        borderRadius: "8px",
                        p: 0.9,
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
            </>
          )}
        </Paper>
      ) : (
        <Tooltip title="TorqueX Specialist Support">
          <Badge
            badgeContent={isCustomer ? unreadCount : 0}
            color="error"
            overlap="circular"
            sx={{
              "& .MuiBadge-badge": {
                backgroundColor: "#EF4444",
                color: "#FFFFFF",
                fontFamily: "var(--font-mono)",
                fontWeight: 800,
              },
            }}
          >
            <IconButton
              aria-label="Open support chat"
              onClick={() => onToggleOpen(true)}
              sx={{
                width: 56,
                height: 56,
                borderRadius: "16px",
                backgroundColor: "#FF6700",
                color: "#070709",
                border: "1px solid rgba(255, 255, 255, 0.24)",
                boxShadow: "0 12px 30px rgba(255, 103, 0, 0.42)",
                transition: "transform 0.2s ease, background-color 0.2s ease",
                "&:hover": {
                  backgroundColor: "#FF7D24",
                  transform: "translateY(-2px)",
                },
              }}
            >
              <SupportAgentIcon sx={{ fontSize: 27 }} />
            </IconButton>
          </Badge>
        </Tooltip>
      )}
    </Box>
  );
};

export const SupportChatProvider = ({ children }: { children: ReactNode }) => {
  const { isLogin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const normalizedRole = normalizeRole(user?.role);
  const isCustomer = isLogin && normalizedRole === "CUSTOMER";

  const chatState = useCustomerChat({
    enabled: isCustomer,
    isOpen,
  });

  const openSupportChat = useCallback(
    (options?: OpenSupportChatOptions) => {
      if (!isLogin || !user) {
        navigate("/login", { state: { from: location } });
        return;
      }
      if (normalizedRole === "STAFF" || normalizedRole === "ADMIN") {
        navigate("/staff/chat");
        return;
      }
      setIsOpen(true);
      if (options?.contextType || options?.contextId || options?.initialMessage) {
        void chatState.openOrStartConversation({
          contextType: options.contextType ?? "GENERAL",
          contextId: options.contextId ?? null,
          initialMessage: options.initialMessage,
          attachProductCard: options.contextType === "PRODUCT",
        });
      } else if (!chatState.conversation) {
        void chatState.openOrStartConversation({ contextType: "GENERAL" });
      }
    },
    [chatState, isLogin, location, navigate, normalizedRole, user]
  );

  const closeSupportChat = useCallback(() => setIsOpen(false), []);

  const contextValue = useMemo(
    () => ({
      isOpen,
      openSupportChat,
      closeSupportChat,
    }),
    [closeSupportChat, isOpen, openSupportChat]
  );

  return (
    <SupportChatContext.Provider value={contextValue}>
      {children}
      <ChatWidget isOpen={isOpen} onToggleOpen={setIsOpen} chatState={chatState} />
    </SupportChatContext.Provider>
  );
};

export default ChatWidget;
