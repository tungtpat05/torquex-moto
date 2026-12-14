import { Box, Typography, Button, Divider } from "@mui/material";
import KeyboardBackspaceIcon from "@mui/icons-material/KeyboardBackspace";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Link } from "react-router-dom";

interface CartSummaryProps {
  subtotal: number;
  total: number;
  selectedCount: number;
  onCheckout: () => void;
}

const CartSummary = ({ subtotal, total, selectedCount, onCheckout }: CartSummaryProps) => {
  const canCheckout = selectedCount > 0 && total > 0;
  return (
    <Box
      sx={{
        backgroundColor: "rgba(15, 15, 20, 0.90)",
        backdropFilter: "blur(20px)",
        border: "1px solid rgba(255, 255, 255, 0.10)",
        borderTop: "1px solid rgba(255, 255, 255, 0.25)",
        borderRadius: "16px",
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.75)",
        p: { xs: 3, md: 3.5 },
        position: "sticky",
        top: "100px",
        zIndex: 10,
      }}
    >
      <Typography
        component="h2"
        sx={{
          color: "#FFFFFF",
          fontWeight: 900,
          mb: 3,
          fontFamily: "var(--font-display)",
          fontSize: "1.35rem",
          letterSpacing: "-0.02em",
          textTransform: "uppercase",
        }}
      >
        Order Summary
      </Typography>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mb: 3.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              color: "#A1A1AA",
              fontSize: "0.74rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Subtotal
          </Typography>
          <Typography
            className="tabular-nums"
            sx={{
              fontFamily: "var(--font-mono)",
              color: "#FFFFFF",
              fontWeight: 800,
              fontSize: "0.96rem",
            }}
          >
            ${Number(subtotal).toLocaleString()}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2 }}>
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              color: "#A1A1AA",
              fontSize: "0.74rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Showroom Delivery
          </Typography>
          <Typography
            sx={{
              color: "#10B981",
              fontFamily: "var(--font-mono)",
              fontSize: "0.80rem",
              fontWeight: 800,
              textAlign: "right",
            }}
          >
            FREE ($0)
          </Typography>
        </Box>

        <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)", my: 1 }} />

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              color: "#FFFFFF",
              fontWeight: 800,
              fontSize: "0.82rem",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Estimated Total
          </Typography>
          <Typography
            className="tabular-nums"
            sx={{
              color: "#FF6700",
              fontWeight: 900,
              fontSize: "1.5rem",
              lineHeight: 1,
              fontFamily: "var(--font-mono)",
            }}
          >
            ${Number(total).toLocaleString()}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Button
          variant="contained"
          disabled={!canCheckout}
          onClick={onCheckout}
          fullWidth
          endIcon={<ArrowForwardIcon />}
          sx={{
            backgroundColor: "#FF6700",
            color: "#070709",
            fontFamily: "var(--font-display)",
            fontWeight: 900,
            fontSize: "0.88rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            borderRadius: "8px",
            py: 1.55,
            px: 2.25,
            boxShadow: "0 0 24px rgba(255, 103, 0, 0.30)",
            "&:hover": {
              backgroundColor: "#FF7D24",
              boxShadow: "0 0 32px rgba(255, 103, 0, 0.45)",
            },
            "&.Mui-disabled": {
              backgroundColor: "#16161D",
              color: "#71717A",
              boxShadow: "none",
              border: "1px solid rgba(255, 255, 255, 0.12)",
            },
          }}
        >
          Proceed to Checkout ({selectedCount})
        </Button>

        <Typography
          sx={{
            fontFamily: "var(--font-body)",
            fontSize: "0.76rem",
            color: "#A1A1AA",
            lineHeight: 1.5,
            textAlign: "center",
            px: 1,
          }}
        >
          PayOS VietQR 100% settlement (Test rate: 1 USD = 1 VND). Home delivery by TorqueX Showroom Fleet.
        </Typography>

        <Button
          component={Link}
          to="/#fleet"
          variant="text"
          startIcon={<KeyboardBackspaceIcon sx={{ fontSize: "1.05rem" }} />}
          sx={{
            color: "#D4D4D8",
            fontFamily: "var(--font-mono)",
            fontWeight: 700,
            fontSize: "0.74rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            py: 1,
            mt: 0.5,
            "&:hover": {
              backgroundColor: "rgba(255, 103, 0, 0.08)",
              color: "#FF6700",
            },
          }}
        >
          Continue Shopping
        </Button>
      </Box>
    </Box>
  );
};

export default CartSummary;
