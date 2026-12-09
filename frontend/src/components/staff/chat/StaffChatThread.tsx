import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import TwoWheelerIcon from "@mui/icons-material/TwoWheeler";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import SearchIcon from "@mui/icons-material/Search";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import { getProducts } from "../../../services/productService";
import { ChatConversation, ChatMessage, ChatParticipantSummary } from "../../../types/chat";
import { Product } from "../../../types/product";
import ChatMessageList from "../../chat/ChatMessageList";
import ConfirmDialog from "../common/ConfirmDialog";

interface StaffChatThreadProps {
  conversation: ChatConversation | null;
  messages: ChatMessage[];
  currentUserId?: number | null;
  assignableStaff: ChatParticipantSummary[];
  loadingMessages: boolean;
  hasOlderMessages: boolean;
  loadingOlder: boolean;
  actionBusy: boolean;
  uploadingImage: boolean;
  error: string | null;
  onClearError: () => void;
  onLoadOlder: () => void;
  onClaim: () => void;
  onTransfer: (targetStaffId: number) => Promise<boolean>;
  onClose: () => Promise<boolean>;
  onSendText: (text: string) => boolean;
  onSendImage: (file: File) => Promise<boolean>;
  onSendProductCard: (productId: number, note?: string) => boolean;
}

const StaffChatThread = ({
  conversation,
  messages,
  currentUserId,
  assignableStaff,
  loadingMessages,
  hasOlderMessages,
  loadingOlder,
  actionBusy,
  uploadingImage,
  error,
  onClearError,
  onLoadOlder,
  onClaim,
  onTransfer,
  onClose,
  onSendText,
  onSendImage,
  onSendProductCard,
}: StaffChatThreadProps) => {
  const [draft, setDraft] = useState("");
  const [transferOpen, setTransferOpen] = useState(false);
  const [targetStaffId, setTargetStaffId] = useState<string>("");
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ((transferOpen || productPickerOpen) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [transferOpen, productPickerOpen]);

  useEffect(() => {
    if (!productPickerOpen || products.length > 0) return;
    setLoadingProducts(true);
    void getProducts()
      .then((list) => setProducts(list.filter((p) => p.isActive !== false)))
      .catch(() => {
        // Ignore silent fetch error; user can retry reopening picker
      })
      .finally(() => setLoadingProducts(false));
  }, [productPickerOpen, products.length]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) ||
        (p.category?.categoryName || "").toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const transferOptions = useMemo(
    () =>
      assignableStaff.filter(
        (s) => s.id !== conversation?.assignedStaff?.id
      ),
    [assignableStaff, conversation?.assignedStaff?.id]
  );

  if (!conversation) {
    return (
      <Box
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          p: 4,
          backgroundColor: "rgba(15, 15, 20, 0.92)",
          border: "1px solid rgba(255, 255, 255, 0.10)",
          borderTop: "1px solid rgba(255, 255, 255, 0.22)",
          borderRadius: "16px",
          gap: 1.25,
        }}
      >
        <SupportAgentIcon sx={{ fontSize: 38, color: "#FF6700" }} />
        <Typography
          sx={{
            fontFamily: "var(--font-display)",
            fontWeight: 800,
            fontSize: "1.1rem",
            color: "#FFFFFF",
          }}
        >
          Select a Customer Thread
        </Typography>
        <Typography sx={{ color: "#A1A1AA", fontSize: "0.86rem", maxWidth: 340 }}>
          Choose a waiting inquiry from the left queue to inspect context and claim the conversation.
        </Typography>
      </Box>
    );
  }

  const isWaiting = conversation.status === "WAITING";
  const isClosed = conversation.status === "CLOSED";
  const isAssignedToMe =
    conversation.status === "ACTIVE" &&
    conversation.assignedStaff?.id != null &&
    conversation.assignedStaff.id === currentUserId;
  const canReply = isAssignedToMe && !isClosed;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !canReply) return;
    if (onSendText(draft)) {
      setDraft("");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !canReply) return;
    await onSendImage(file);
  };

  const handleConfirmTransfer = async () => {
    const id = Number(targetStaffId);
    if (!Number.isFinite(id) || id <= 0) return;
    const ok = await onTransfer(id);
    if (ok) {
      setTransferOpen(false);
      setTargetStaffId("");
    }
  };

  return (
    <>
      <Box
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "rgba(15, 15, 20, 0.92)",
          border: "1px solid rgba(255, 255, 255, 0.10)",
          borderTop: "1px solid rgba(255, 255, 255, 0.22)",
          borderRadius: "16px",
          overflow: "hidden",
        }}
      >
        {/* Thread Header */}
        <Box
          sx={{
            px: 2.25,
            py: 1.5,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            backgroundColor: "#14141B",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
              <Typography
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 800,
                  fontSize: "1rem",
                  color: "#FFFFFF",
                }}
              >
                {conversation.customer.fullName}
              </Typography>
              <Chip
                size="small"
                label={conversation.status}
                sx={{
                  height: 20,
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.62rem",
                  fontWeight: 800,
                  backgroundColor:
                    conversation.status === "ACTIVE"
                      ? "rgba(34, 197, 94, 0.14)"
                      : conversation.status === "WAITING"
                        ? "rgba(255, 103, 0, 0.16)"
                        : "rgba(161, 161, 170, 0.14)",
                  color:
                    conversation.status === "ACTIVE"
                      ? "#4ADE80"
                      : conversation.status === "WAITING"
                        ? "#FF6700"
                        : "#A1A1AA",
                }}
              />
            </Box>
            <Typography sx={{ fontSize: "0.76rem", color: "#A1A1AA", mt: 0.2 }}>
              {conversation.customer.email}
              {conversation.assignedStaff
                ? ` • Assigned to ${conversation.assignedStaff.fullName}`
                : " • Unassigned"}
            </Typography>
          </Box>

          {/* Action Buttons */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {isWaiting && (
              <Button
                size="small"
                variant="contained"
                disabled={actionBusy}
                onClick={onClaim}
                startIcon={<CheckCircleOutlineIcon fontSize="small" />}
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
                Claim Conversation
              </Button>
            )}

            {!isWaiting && !isClosed && isAssignedToMe && (
              <Button
                size="small"
                variant="outlined"
                disabled={actionBusy || transferOptions.length === 0}
                onClick={() => setTransferOpen(true)}
                startIcon={<SwapHorizIcon fontSize="small" />}
                sx={{
                  borderColor: "rgba(255, 255, 255, 0.18)",
                  color: "#E4E4E7",
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: "8px",
                  "&:hover": { borderColor: "#FF6700", color: "#FF6700" },
                }}
              >
                Transfer
              </Button>
            )}

            {!isClosed && (isWaiting || isAssignedToMe) && (
              <Button
                size="small"
                variant="outlined"
                disabled={actionBusy}
                onClick={() => setCloseConfirmOpen(true)}
                sx={{
                  borderColor: "rgba(239, 68, 68, 0.35)",
                  color: "#FCA5A5",
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: "8px",
                  "&:hover": {
                    borderColor: "#EF4444",
                    backgroundColor: "rgba(239, 68, 68, 0.10)",
                  },
                }}
              >
                Close
              </Button>
            )}
          </Box>
        </Box>

        {/* Messages */}
        <ChatMessageList
          messages={messages}
          viewerSide="STAFF"
          loading={loadingMessages}
          hasOlder={hasOlderMessages}
          loadingOlder={loadingOlder}
          onLoadOlder={onLoadOlder}
        />

        {error && (
          <Alert
            severity="warning"
            onClose={onClearError}
            sx={{
              mx: 2,
              mb: 1,
              py: 0.25,
              borderRadius: "8px",
              backgroundColor: "rgba(245, 158, 11, 0.12)",
              color: "#FDE68A",
              border: "1px solid rgba(245, 158, 11, 0.32)",
              fontSize: "0.8rem",
            }}
          >
            {error}
          </Alert>
        )}

        {/* Composer / Gate Banner */}
        <Box
          sx={{
            p: 1.75,
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            backgroundColor: "#14141B",
          }}
        >
          {isWaiting ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1.5,
                p: 1.25,
                borderRadius: "10px",
                backgroundColor: "rgba(255, 103, 0, 0.08)",
                border: "1px solid rgba(255, 103, 0, 0.28)",
              }}
            >
              <Typography sx={{ fontSize: "0.84rem", color: "#F4F4F5" }}>
                Claim this conversation to lock ownership and reply to {conversation.customer.fullName}.
              </Typography>
              <Button
                size="small"
                variant="contained"
                disabled={actionBusy}
                onClick={onClaim}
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
                Claim Now
              </Button>
            </Box>
          ) : isClosed ? (
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, py: 0.75 }}>
              <LockOutlinedIcon sx={{ fontSize: 16, color: "#71717A" }} />
              <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.74rem", color: "#A1A1AA" }}>
                This support thread is closed.
              </Typography>
            </Box>
          ) : !isAssignedToMe ? (
            <Typography sx={{ fontSize: "0.82rem", color: "#A1A1AA", textAlign: "center", py: 0.5 }}>
              Assigned to {conversation.assignedStaff?.fullName}. Ask them to transfer the thread if needed.
            </Typography>
          ) : (
            <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
              />
              <Tooltip title="Upload photo">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Upload photo attachment"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{
                      color: "#A1A1AA",
                      border: "1px solid rgba(255, 255, 255, 0.14)",
                      borderRadius: "8px",
                      p: 0.9,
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

              <Tooltip title="Insert KTM motorcycle card">
                <IconButton
                  size="small"
                  aria-label="Insert KTM motorcycle card"
                  onClick={() => setProductPickerOpen(true)}
                  sx={{
                    color: "#A1A1AA",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    borderRadius: "8px",
                    p: 0.9,
                    "&:hover": { color: "#FF6700", borderColor: "#FF6700" },
                  }}
                >
                  <TwoWheelerIcon fontSize="small" />
                </IconButton>
              </Tooltip>

              <TextField
                fullWidth
                size="small"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Reply to ${conversation.customer.fullName}...`}
                inputProps={{ maxLength: 2000, "aria-label": "Staff reply message input" }}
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
                aria-label="Send staff reply"
                disabled={!draft.trim() || uploadingImage}
                sx={{
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  borderRadius: "8px",
                  p: 0.95,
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
      </Box>

      {/* Transfer Dialog */}
      <Dialog
        open={transferOpen}
        onClose={() => !actionBusy && setTransferOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: "#0F0F14",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: "16px",
            color: "#F4F4F5",
          },
        }}
      >
        <DialogTitle sx={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>
          Transfer Conversation
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: "#A1A1AA", fontSize: "0.85rem", mb: 2 }}>
            Reassign this support thread to another active staff specialist.
          </Typography>
          <TextField
            select
            fullWidth
            size="small"
            label="Target Staff Member"
            value={targetStaffId}
            onChange={(e) => setTargetStaffId(e.target.value)}
            sx={{
              "& .MuiOutlinedInput-root": {
                backgroundColor: "#16161D",
                color: "#F4F4F5",
                "& fieldset": { borderColor: "rgba(255, 255, 255, 0.16)" },
              },
              "& .MuiInputLabel-root": { color: "#A1A1AA" },
            }}
          >
            {transferOptions.map((member) => (
              <MenuItem key={member.id} value={String(member.id)}>
                {member.fullName} ({member.email})
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setTransferOpen(false)} disabled={actionBusy} sx={{ color: "#A1A1AA" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!targetStaffId || actionBusy}
            onClick={() => void handleConfirmTransfer()}
            sx={{
              backgroundColor: "#FF6700",
              color: "#070709",
              fontWeight: 800,
              "&:hover": { backgroundColor: "#FF7D24" },
            }}
          >
            Confirm Transfer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Attach KTM Product Card Dialog */}
      <Dialog
        open={productPickerOpen}
        onClose={() => setProductPickerOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            backgroundColor: "#0F0F14",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: "16px",
            color: "#F4F4F5",
          },
        }}
      >
        <DialogTitle sx={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>
          Insert KTM Model Card
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Filter motorcycles by name or category..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: "#71717A" }} />
                </InputAdornment>
              ),
            }}
            sx={{
              mb: 1.5,
              "& .MuiOutlinedInput-root": {
                backgroundColor: "#16161D",
                color: "#F4F4F5",
                "& fieldset": { borderColor: "rgba(255, 255, 255, 0.16)" },
              },
            }}
          />

          {loadingProducts ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress size={24} sx={{ color: "#FF6700" }} />
            </Box>
          ) : (
            <List sx={{ maxHeight: 320, overflowY: "auto" }}>
              {filteredProducts.map((p) => (
                <ListItemButton
                  key={p.id}
                  onClick={() => {
                    if (onSendProductCard(p.id)) {
                      setProductPickerOpen(false);
                    }
                  }}
                  sx={{
                    borderRadius: "10px",
                    mb: 0.5,
                    border: "1px solid rgba(255, 255, 255, 0.06)",
                    gap: 1.5,
                    "&:hover": {
                      borderColor: "#FF6700",
                      backgroundColor: "rgba(255, 103, 0, 0.08)",
                    },
                  }}
                >
                  <Box
                    component="img"
                    src={p.thumbnail}
                    alt={p.productName}
                    sx={{
                      width: 56,
                      height: 42,
                      objectFit: "cover",
                      borderRadius: "6px",
                      backgroundColor: "#070709",
                    }}
                  />
                  <ListItemText
                    primary={p.productName}
                    secondary={`${p.category?.categoryName || "Motorcycle"} • $${Number(
                      p.discountPrice || p.basePrice
                    ).toLocaleString()}`}
                    primaryTypographyProps={{ fontWeight: 700, color: "#FFFFFF", fontSize: "0.9rem" }}
                    secondaryTypographyProps={{ color: "#A1A1AA", fontSize: "0.78rem" }}
                  />
                </ListItemButton>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setProductPickerOpen(false)} sx={{ color: "#A1A1AA" }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Close Confirmation */}
      <ConfirmDialog
        open={closeConfirmOpen}
        title="Close Support Conversation"
        description={`Close this thread with ${conversation.customer.fullName}? A system record will be added and messaging will be locked.`}
        confirmLabel="Close Thread"
        tone="danger"
        loading={actionBusy}
        onConfirm={() => {
          void onClose().then((ok) => {
            if (ok) setCloseConfirmOpen(false);
          });
        }}
        onCancel={() => setCloseConfirmOpen(false)}
      />
    </>
  );
};

export default StaffChatThread;
