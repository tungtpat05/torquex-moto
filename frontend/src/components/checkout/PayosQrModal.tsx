import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloseIcon from "@mui/icons-material/Close";
import { QRCodeSVG } from "qrcode.react";
import { OrderDetailResponse } from "@/types/order";
import { syncOrderPaymentStatus } from "@/services/orderService";

interface PayosQrModalProps {
  open: boolean;
  order: OrderDetailResponse | null;
  onClose: () => void;
  onPaid: (orderId: number) => void;
}

function formatCountdown(targetIso?: string): string {
  if (!targetIso) return "24:00:00";
  const diffMs = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hours, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

const PayosQrModal = ({ open, order, onClose, onPaid }: PayosQrModalProps) => {
  const payment = order?.activePayment;
  const [countdown, setCountdown] = useState(() => formatCountdown(payment?.expiredAt || order?.expiresAt));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [paidConfirmed, setPaidConfirmed] = useState(false);
  const [terminalError, setTerminalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) {
      setPaidConfirmed(false);
      setTerminalError(null);
      setStatusMessage(null);
      return;
    }
    setCountdown(formatCountdown(payment?.expiredAt || order?.expiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(payment?.expiredAt || order?.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, payment?.expiredAt, order?.expiresAt]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open || !order?.id || paidConfirmed || terminalError) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await syncOrderPaymentStatus(order.id);
        if (cancelled) return;
        if (res.paid) {
          setPaidConfirmed(true);
          onPaidRef.current(order.id);
        } else if (res.orderStatus === "CANCELLED") {
          setTerminalError(res.message || "This order has expired or been cancelled.");
        }
      } catch {
        // Keep polling quietly; manual check surfaces errors
      }
    };

    const interval = setInterval(() => {
      void poll();
    }, 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [open, order?.id, paidConfirmed, terminalError]);

  const handleManualCheck = async () => {
    if (!order?.id) return;
    setChecking(true);
    setStatusMessage(null);
    try {
      const res = await syncOrderPaymentStatus(order.id);
      if (res.paid) {
        setPaidConfirmed(true);
        onPaidRef.current(order.id);
      } else if (res.orderStatus === "CANCELLED") {
        setTerminalError(res.message || "This order has expired or been cancelled.");
      } else {
        setStatusMessage("Payment not detected yet. Please complete the QR transfer and retry in a few seconds.");
      }
    } catch (err: any) {
      setStatusMessage(err?.response?.data?.message || "Unable to verify PayOS payment status.");
    } finally {
      setChecking(false);
    }
  };

  const handleCopy = (key: string, value?: string) => {
    if (!value) return;
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!order) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: "#0F0F14",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderTop: "1px solid rgba(255, 103, 0, 0.45)",
          borderRadius: "16px",
          color: "#F4F4F5",
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pb: 1,
        }}
      >
        <Box>
          <Typography
            sx={{
              fontFamily: "var(--font-display)",
              fontWeight: 900,
              fontSize: "1.2rem",
              textTransform: "uppercase",
            }}
          >
            PayOS VietQR Checkout — Order #{order.id}
          </Typography>
          <Chip
            size="small"
            label={`TEST MODE: 1 USD = ${order.usdToVndRate || 1} VND`}
            sx={{
              mt: 0.75,
              backgroundColor: "rgba(255, 103, 0, 0.16)",
              color: "#FF6700",
              border: "1px solid rgba(255, 103, 0, 0.45)",
              fontFamily: "var(--font-mono)",
              fontWeight: 800,
              fontSize: "0.68rem",
            }}
          />
        </Box>
        <IconButton onClick={onClose} aria-label="Close payment modal" sx={{ color: "#A1A1AA" }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 1 }}>
        {paidConfirmed ? (
          <Box sx={{ py: 5, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <CheckCircleOutlineIcon sx={{ fontSize: 64, color: "#10B981" }} />
            <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.4rem", color: "#FFFFFF" }}>
              Payment Confirmed
            </Typography>
            <Typography sx={{ color: "#A1A1AA", fontSize: "0.9rem" }}>
              Order #{order.id} is confirmed and queued for TorqueX Showroom Fleet dispatch.
            </Typography>
          </Box>
        ) : terminalError ? (
          <Box sx={{ py: 3, display: "flex", flexDirection: "column", gap: 2 }}>
            <Alert severity="error" sx={{ borderRadius: "10px" }}>
              {terminalError}
            </Alert>
            <Button variant="outlined" onClick={onClose} sx={{ alignSelf: "flex-end", borderColor: "rgba(255,255,255,0.22)", color: "#F4F4F5" }}>
              Close
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                p: 2,
                borderRadius: "12px",
                backgroundColor: "#16161D",
                border: "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              <Box>
                <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "#A1A1AA", textTransform: "uppercase" }}>
                  Payable Amount (${Number(order.totalAmount).toLocaleString()} USD)
                </Typography>
                <Typography
                  className="tabular-nums"
                  sx={{ fontFamily: "var(--font-mono)", fontWeight: 900, fontSize: "1.5rem", color: "#FF6700" }}
                >
                  {Number(payment?.amountVnd ?? order.amountVnd).toLocaleString("vi-VN")} VND
                </Typography>
              </Box>
              <Box sx={{ textAlign: "right" }}>
                <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", color: "#A1A1AA", textTransform: "uppercase" }}>
                  Hold Expires In
                </Typography>
                <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#F4F4F5" }}>
                  {countdown}
                </Typography>
              </Box>
            </Box>

            {payment?.qrCode ? (
              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", py: 1.5 }}>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: "14px",
                    backgroundColor: "#FFFFFF",
                    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
                  }}
                >
                  <QRCodeSVG
                    data-testid="payos-qr-svg"
                    value={payment.qrCode}
                    size={212}
                    level="M"
                  />
                </Box>
                <Typography sx={{ mt: 1.25, fontSize: "0.78rem", color: "#A1A1AA", textAlign: "center" }}>
                  Scan with any Vietnamese banking app (VietQR / Napas 24/7)
                </Typography>
              </Box>
            ) : (
              <Alert severity="warning">
                QR data is currently unavailable. Use the hosted link or retry from My Orders.
              </Alert>
            )}

            {payment && (
              <Box
                sx={{
                  p: 2,
                  borderRadius: "12px",
                  backgroundColor: "#16161D",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.1,
                  fontSize: "0.82rem",
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography sx={{ color: "#A1A1AA", fontSize: "0.8rem" }}>Account Name</Typography>
                  <Typography sx={{ fontWeight: 700 }}>{payment.accountName || "PayOS Account"}</Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography sx={{ color: "#A1A1AA", fontSize: "0.8rem" }}>Account Number</Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                    <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 800 }}>
                      {payment.accountNumber}
                    </Typography>
                    <IconButton size="small" onClick={() => handleCopy("acc", payment.accountNumber)} sx={{ color: "#FF6700" }}>
                      {copiedKey === "acc" ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                    </IconButton>
                  </Box>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography sx={{ color: "#A1A1AA", fontSize: "0.8rem" }}>Transfer Description</Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                    <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#FF6700" }}>
                      {payment.description}
                    </Typography>
                    <IconButton size="small" onClick={() => handleCopy("desc", payment.description)} sx={{ color: "#FF6700" }}>
                      {copiedKey === "desc" ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                    </IconButton>
                  </Box>
                </Box>
              </Box>
            )}

            {statusMessage && (
              <Alert severity="info" sx={{ borderRadius: "8px" }}>
                {statusMessage}
              </Alert>
            )}

            <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)" }} />

            <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 1.5 }}>
              <Button
                variant="contained"
                onClick={() => void handleManualCheck()}
                disabled={checking}
                startIcon={checking ? <CircularProgress size={16} /> : <RefreshIcon />}
                sx={{
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  textTransform: "uppercase",
                  borderRadius: "8px",
                  "&:hover": { backgroundColor: "#FF7D24" },
                }}
              >
                Check Payment Status
              </Button>

              {payment?.checkoutUrl && (
                <Button
                  component="a"
                  href={payment.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="outlined"
                  endIcon={<OpenInNewIcon />}
                  sx={{
                    borderColor: "rgba(255, 255, 255, 0.22)",
                    color: "#F4F4F5",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.72rem",
                    borderRadius: "8px",
                  }}
                >
                  Open PayOS Hosted Page
                </Button>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PayosQrModal;
