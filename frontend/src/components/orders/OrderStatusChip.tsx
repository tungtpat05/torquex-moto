import { Chip } from "@mui/material";
import { OrderStatus, PaymentStatus, ShipmentStatus } from "@/types/order";

export function OrderStatusBadge({ status }: { status: OrderStatus | string }) {
  const palette: Record<string, { bg: string; color: string; border: string; label?: string }> = {
    PENDING: { bg: "rgba(245, 158, 11, 0.14)", color: "#FBBF24", border: "rgba(245, 158, 11, 0.35)", label: "PENDING PAYMENT" },
    CONFIRMED: { bg: "rgba(59, 130, 246, 0.14)", color: "#93C5FD", border: "rgba(59, 130, 246, 0.35)", label: "CONFIRMED" },
    SHIPPING: { bg: "rgba(255, 103, 0, 0.16)", color: "#FF6700", border: "rgba(255, 103, 0, 0.45)", label: "SHIPPING" },
    DELIVERED: { bg: "rgba(16, 185, 129, 0.14)", color: "#34D399", border: "rgba(16, 185, 129, 0.35)", label: "DELIVERED" },
    DELIVERY_FAILED: { bg: "rgba(239, 68, 68, 0.14)", color: "#FCA5A5", border: "rgba(239, 68, 68, 0.35)", label: "DELIVERY FAILED" },
    CANCELLED: { bg: "rgba(113, 113, 122, 0.16)", color: "#A1A1AA", border: "rgba(255, 255, 255, 0.16)", label: "CANCELLED" },
  };
  const cfg = palette[status] || palette.CANCELLED;
  return (
    <Chip
      size="small"
      label={cfg.label || status}
      sx={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        fontFamily: "var(--font-mono)",
        fontWeight: 800,
        fontSize: "0.68rem",
      }}
    />
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus | string }) {
  const palette: Record<string, { bg: string; color: string; border: string }> = {
    UNPAID: { bg: "rgba(245, 158, 11, 0.12)", color: "#FCD34D", border: "rgba(245, 158, 11, 0.32)" },
    PAID: { bg: "rgba(16, 185, 129, 0.14)", color: "#34D399", border: "rgba(16, 185, 129, 0.35)" },
    REFUNDED: { bg: "rgba(59, 130, 246, 0.14)", color: "#93C5FD", border: "rgba(59, 130, 246, 0.35)" },
  };
  const cfg = palette[status] || palette.UNPAID;
  return (
    <Chip
      size="small"
      label={status}
      sx={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        fontFamily: "var(--font-mono)",
        fontWeight: 800,
        fontSize: "0.68rem",
      }}
    />
  );
}

export function ShipmentStatusBadge({ status }: { status?: ShipmentStatus | string | null }) {
  if (!status) return null;
  const palette: Record<string, { bg: string; color: string; border: string }> = {
    PREPARING: { bg: "rgba(59, 130, 246, 0.14)", color: "#93C5FD", border: "rgba(59, 130, 246, 0.35)" },
    SHIPPING: { bg: "rgba(255, 103, 0, 0.16)", color: "#FF6700", border: "rgba(255, 103, 0, 0.45)" },
    DELIVERED: { bg: "rgba(16, 185, 129, 0.14)", color: "#34D399", border: "rgba(16, 185, 129, 0.35)" },
    FAILED: { bg: "rgba(239, 68, 68, 0.14)", color: "#FCA5A5", border: "rgba(239, 68, 68, 0.35)" },
  };
  const cfg = palette[status] || palette.PREPARING;
  return (
    <Chip
      size="small"
      label={`FLEET: ${status}`}
      sx={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        fontFamily: "var(--font-mono)",
        fontWeight: 800,
        fontSize: "0.68rem",
      }}
    />
  );
}
