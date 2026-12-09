import { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Chip,
  CircularProgress,
  InputAdornment,
  List,
  ListItemButton,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import {
  ChatConversation,
  ChatStaffSummary,
  ConversationStatus,
  StaffChatTab,
} from "../../../types/chat";

interface ConversationQueueListProps {
  activeTab: StaffChatTab;
  onTabChange: (tab: StaffChatTab) => void;
  conversations: ChatConversation[];
  summary: ChatStaffSummary;
  selectedId?: number | null;
  loading: boolean;
  onSelect: (conversation: ChatConversation) => void;
}

function formatShortTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  return isSameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function renderStatusPill(status: ConversationStatus) {
  if (status === "WAITING") {
    return {
      label: "WAITING",
      bg: "rgba(255, 103, 0, 0.14)",
      color: "#FF6700",
      border: "rgba(255, 103, 0, 0.35)",
    };
  }
  if (status === "ACTIVE") {
    return {
      label: "ACTIVE",
      bg: "rgba(34, 197, 94, 0.12)",
      color: "#4ADE80",
      border: "rgba(34, 197, 94, 0.28)",
    };
  }
  return {
    label: "CLOSED",
    bg: "rgba(161, 161, 170, 0.12)",
    color: "#A1A1AA",
    border: "rgba(255, 255, 255, 0.14)",
  };
}

const ConversationQueueList = ({
  activeTab,
  onTabChange,
  conversations,
  summary,
  selectedId,
  loading,
  onSelect,
}: ConversationQueueListProps) => {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.customer.fullName.toLowerCase().includes(q) ||
        c.customer.email.toLowerCase().includes(q) ||
        (c.lastMessagePreview || "").toLowerCase().includes(q) ||
        (c.contextDetail?.product?.productName || "").toLowerCase().includes(q)
    );
  }, [conversations, search]);

  return (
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
      {/* Queue Tabs */}
      <Tabs
        value={activeTab}
        onChange={(_, val: StaffChatTab) => onTabChange(val)}
        variant="fullWidth"
        sx={{
          minHeight: 46,
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          "& .MuiTabs-indicator": { backgroundColor: "#FF6700", height: 2.5 },
          "& .MuiTab-root": {
            minHeight: 46,
            color: "#A1A1AA",
            fontFamily: "var(--font-mono)",
            fontSize: "0.7rem",
            fontWeight: 700,
            textTransform: "uppercase",
            px: 1,
            "&.Mui-selected": { color: "#FF6700" },
          },
        }}
      >
        <Tab value="WAITING" label={`Waiting (${summary.waitingCount})`} />
        <Tab value="MY_ACTIVE" label={`My Active (${summary.myActiveCount})`} />
        <Tab value="CLOSED" label={`Closed (${summary.closedCount})`} />
      </Tabs>

      {/* Search */}
      <Box sx={{ p: 1.5, borderBottom: "1px solid rgba(255, 255, 255, 0.08)" }}>
        <TextField
          fullWidth
          size="small"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search rider, email, or model..."
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 17, color: "#71717A" }} />
              </InputAdornment>
            ),
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              backgroundColor: "#16161D",
              color: "#F4F4F5",
              borderRadius: "8px",
              fontSize: "0.82rem",
              "& fieldset": { borderColor: "rgba(255, 255, 255, 0.12)" },
              "&:hover fieldset": { borderColor: "#FF6700" },
              "&.Mui-focused fieldset": { borderColor: "#FF6700" },
            },
          }}
        />
      </Box>

      {/* Conversation List */}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        {loading && conversations.length === 0 ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress size={24} sx={{ color: "#FF6700" }} />
          </Box>
        ) : filtered.length === 0 ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              px: 2.5,
              py: 6,
              gap: 0.75,
            }}
          >
            <ChatBubbleOutlineIcon sx={{ fontSize: 26, color: "#71717A" }} />
            <Typography sx={{ color: "#E4E4E7", fontSize: "0.86rem", fontWeight: 700 }}>
              No conversations in this queue
            </Typography>
            <Typography sx={{ color: "#71717A", fontSize: "0.76rem" }}>
              {activeTab === "WAITING"
                ? "New customer inquiries will appear here in real time."
                : "Claim a waiting conversation to start assisting riders."}
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {filtered.map((conv) => {
              const isSelected = conv.id === selectedId;
              const pill = renderStatusPill(conv.status);
              const timestamp = formatShortTime(conv.lastMessageAt || conv.createdAt);

              return (
                <ListItemButton
                  key={conv.id}
                  onClick={() => onSelect(conv)}
                  selected={isSelected}
                  sx={{
                    alignItems: "flex-start",
                    flexDirection: "column",
                    gap: 0.65,
                    px: 1.75,
                    py: 1.4,
                    borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                    borderLeft: isSelected ? "3px solid #FF6700" : "3px solid transparent",
                    backgroundColor: isSelected ? "rgba(255, 103, 0, 0.08)" : "transparent",
                    "&.Mui-selected": {
                      backgroundColor: "rgba(255, 103, 0, 0.10)",
                      "&:hover": { backgroundColor: "rgba(255, 103, 0, 0.14)" },
                    },
                    "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.04)" },
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Typography
                      sx={{
                        fontFamily: "var(--font-display)",
                        fontWeight: 700,
                        fontSize: "0.88rem",
                        color: "#FFFFFF",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {conv.customer.fullName}
                    </Typography>
                    <Typography
                      className="tabular-nums"
                      sx={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.66rem",
                        color: "#71717A",
                        flexShrink: 0,
                      }}
                    >
                      {timestamp}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: "0.78rem",
                        color: "#A1A1AA",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flex: 1,
                      }}
                    >
                      {conv.lastMessagePreview ||
                        (conv.contextDetail?.product
                          ? `Inquiry: ${conv.contextDetail.product.productName}`
                          : "Opened support session")}
                    </Typography>

                    {conv.staffUnreadCount > 0 && (
                      <Badge
                        badgeContent={conv.staffUnreadCount}
                        sx={{
                          ml: 1,
                          "& .MuiBadge-badge": {
                            position: "static",
                            transform: "none",
                            backgroundColor: "#FF6700",
                            color: "#070709",
                            fontFamily: "var(--font-mono)",
                            fontWeight: 900,
                            fontSize: "0.66rem",
                            height: 18,
                            minWidth: 18,
                          },
                        }}
                      />
                    )}
                  </Box>

                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                    <Chip
                      size="small"
                      label={pill.label}
                      sx={{
                        height: 18,
                        backgroundColor: pill.bg,
                        color: pill.color,
                        border: `1px solid ${pill.border}`,
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.58rem",
                        fontWeight: 800,
                        "& .MuiChip-label": { px: 0.75 },
                      }}
                    />
                    {conv.contextDetail?.product && (
                      <Chip
                        size="small"
                        label={conv.contextDetail.product.productName}
                        sx={{
                          height: 18,
                          maxWidth: 180,
                          backgroundColor: "rgba(255, 255, 255, 0.05)",
                          color: "#D4D4D8",
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.58rem",
                          "& .MuiChip-label": { px: 0.75 },
                        }}
                      />
                    )}
                  </Box>
                </ListItemButton>
              );
            })}
          </List>
        )}
      </Box>
    </Box>
  );
};

export default ConversationQueueList;
