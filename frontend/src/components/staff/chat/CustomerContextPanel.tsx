import { Avatar, Box, Divider, Typography } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import TwoWheelerIcon from "@mui/icons-material/TwoWheeler";
import { ChatConversation } from "../../../types/chat";
import ProductCardBubble from "../../chat/ProductCardBubble";

interface CustomerContextPanelProps {
  conversation: ChatConversation | null;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CustomerContextPanel = ({ conversation }: CustomerContextPanelProps) => {
  if (!conversation) {
    return (
      <Box
        sx={{
          height: "100%",
          p: 2.5,
          backgroundColor: "rgba(15, 15, 20, 0.92)",
          border: "1px solid rgba(255, 255, 255, 0.10)",
          borderTop: "1px solid rgba(255, 255, 255, 0.22)",
          borderRadius: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <Typography sx={{ color: "#71717A", fontSize: "0.84rem" }}>
          Customer profile and bike inquiry context appear here once a thread is selected.
        </Typography>
      </Box>
    );
  }

  const productContext = conversation.contextDetail?.product;
  const isOrderContext = conversation.contextType === "ORDER" && conversation.contextId;

  return (
    <Box
      sx={{
        height: "100%",
        overflowY: "auto",
        p: 2.25,
        backgroundColor: "rgba(15, 15, 20, 0.92)",
        border: "1px solid rgba(255, 255, 255, 0.10)",
        borderTop: "1px solid rgba(255, 255, 255, 0.22)",
        borderRadius: "16px",
        display: "flex",
        flexDirection: "column",
        gap: 2.25,
      }}
    >
      {/* Customer Identity */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Avatar
          sx={{
            width: 44,
            height: 44,
            backgroundColor: "rgba(255, 103, 0, 0.16)",
            color: "#FF6700",
            border: "1px solid rgba(255, 103, 0, 0.35)",
            fontFamily: "var(--font-display)",
            fontWeight: 800,
          }}
        >
          {conversation.customer.fullName?.charAt(0).toUpperCase() || <PersonOutlineIcon />}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: "0.95rem",
              color: "#FFFFFF",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {conversation.customer.fullName}
          </Typography>
          <Typography
            sx={{
              fontSize: "0.78rem",
              color: "#A1A1AA",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {conversation.customer.email}
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)" }} />

      {/* Session Telemetry */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.1 }}>
        <Typography
          sx={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.66rem",
            fontWeight: 800,
            letterSpacing: "0.1em",
            color: "#FF6700",
            textTransform: "uppercase",
          }}
        >
          Session Telemetry
        </Typography>

        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
          <Typography sx={{ fontSize: "0.78rem", color: "#71717A" }}>Context</Typography>
          <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.76rem", color: "#F4F4F5" }}>
            {conversation.contextType}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
          <Typography sx={{ fontSize: "0.78rem", color: "#71717A" }}>Opened</Typography>
          <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.76rem", color: "#F4F4F5" }}>
            {formatDateTime(conversation.createdAt)}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
          <Typography sx={{ fontSize: "0.78rem", color: "#71717A" }}>Specialist</Typography>
          <Typography sx={{ fontSize: "0.78rem", color: "#F4F4F5", textAlign: "right" }}>
            {conversation.assignedStaff?.fullName || "Unclaimed"}
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)" }} />

      {/* Product / Order Inquiry Context */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
          {isOrderContext ? (
            <ReceiptLongOutlinedIcon sx={{ fontSize: 16, color: "#FF6700" }} />
          ) : (
            <TwoWheelerIcon sx={{ fontSize: 16, color: "#FF6700" }} />
          )}
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              fontSize: "0.66rem",
              fontWeight: 800,
              letterSpacing: "0.1em",
              color: "#FF6700",
              textTransform: "uppercase",
            }}
          >
            {isOrderContext ? "Order Context" : "Motorcycle Context"}
          </Typography>
        </Box>

        {productContext ? (
          <ProductCardBubble product={productContext} />
        ) : isOrderContext ? (
          <Box
            sx={{
              p: 1.5,
              borderRadius: "10px",
              backgroundColor: "#16161D",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "#FFFFFF" }}>
              Order #{conversation.contextId}
            </Typography>
            <Typography sx={{ fontSize: "0.78rem", color: "#A1A1AA", mt: 0.35 }}>
              Status: {conversation.contextDetail?.orderStatus || "Unknown"}
            </Typography>
            {conversation.contextDetail?.orderTotalAmount != null && (
              <Typography sx={{ fontSize: "0.78rem", color: "#F4F4F5", mt: 0.2 }}>
                Total: ${Number(conversation.contextDetail.orderTotalAmount).toLocaleString()}
              </Typography>
            )}
          </Box>
        ) : (
          <Typography sx={{ fontSize: "0.8rem", color: "#71717A" }}>
            General showroom inquiry. You can send any KTM model card directly inside the thread.
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default CustomerContextPanel;
