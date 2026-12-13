import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Snackbar,
  TextField,
  Typography,
} from "@mui/material";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { Link, useSearchParams } from "react-router-dom";
import {
  cancelMyOrder,
  getMyOrderDetail,
  getMyOrders,
  recreateOrderPaymentLink,
  syncOrderPaymentStatus,
} from "@/services/orderService";
import { OrderDetailResponse, OrderStatus, OrderSummaryResponse } from "@/types/order";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  ShipmentStatusBadge,
} from "@/components/orders/OrderStatusChip";
import PayosQrModal from "@/components/checkout/PayosQrModal";
import ConfirmDialog from "@/components/staff/common/ConfirmDialog";
import Pagination from "@/components/staff/common/Pagination";

const cardSx = {
  backgroundColor: "rgba(15, 15, 20, 0.90)",
  backdropFilter: "blur(20px)",
  border: "1px solid rgba(255, 255, 255, 0.10)",
  borderTop: "1px solid rgba(255, 255, 255, 0.22)",
  borderRadius: "16px",
  p: { xs: 2.5, md: 3 },
};

const MyOrdersPage = () => {
  const [searchParams] = useSearchParams();
  const highlightId = Number(searchParams.get("highlight") || searchParams.get("orderId") || 0);
  const payosReturnParam = searchParams.get("payos");
  const handledPayosReturnRef = useRef<string | null>(null);

  const [orders, setOrders] = useState<OrderSummaryResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailOrder, setDetailOrder] = useState<OrderDetailResponse | null>(null);
  const [qrOrder, setQrOrder] = useState<OrderDetailResponse | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderSummaryResponse | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; severity: "success" | "error" } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyOrders({
        status: statusFilter,
        page: page - 1,
        size: 10,
      });
      setOrders(res.content || []);
      setTotalPages(Math.max(1, res.totalPages || 1));
      setTotalElements(res.totalElements || 0);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Unable to load your orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!highlightId || !payosReturnParam) return;
    const key = `${highlightId}:${payosReturnParam}`;
    if (handledPayosReturnRef.current === key) return;
    handledPayosReturnRef.current = key;

    if (payosReturnParam === "return") {
      void syncOrderPaymentStatus(highlightId)
        .then((res) => {
          setToast({
            message: res.message || (res.paid ? `Order #${highlightId} confirmed.` : "Awaiting PayOS confirmation."),
            severity: res.paid ? "success" : "error",
          });
          return loadOrders();
        })
        .catch(() => {
          void loadOrders();
        });
    } else if (payosReturnParam === "cancel") {
      setToast({
        message: "PayOS payment was cancelled on the payment page. Use Pay with QR to resume.",
        severity: "error",
      });
    }
  }, [highlightId, payosReturnParam, loadOrders]);

  const handleOpenDetail = async (id: number) => {
    setBusyOrderId(id);
    try {
      const detail = await getMyOrderDetail(id);
      setDetailOrder(detail);
    } catch (err: any) {
      setToast({ message: err?.response?.data?.message || "Unable to load order details.", severity: "error" });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePayWithQr = async (id: number) => {
    setBusyOrderId(id);
    try {
      const detail = await recreateOrderPaymentLink(id);
      setQrOrder(detail);
    } catch (err: any) {
      setToast({ message: err?.response?.data?.message || "Unable to open PayOS QR.", severity: "error" });
      void loadOrders();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyOrderId(cancelTarget.id);
    try {
      await cancelMyOrder(cancelTarget.id, "Cancelled by customer");
      setCancelTarget(null);
      setDetailOrder(null);
      setToast({ message: `Order #${cancelTarget.id} cancelled and stock released.`, severity: "success" });
      await loadOrders();
    } catch (err: any) {
      setToast({ message: err?.response?.data?.message || "Unable to cancel order.", severity: "error" });
      setCancelTarget(null);
      await loadOrders();
    } finally {
      setBusyOrderId(null);
    }
  };

  const startIndex = totalElements === 0 ? 0 : (page - 1) * 10 + 1;
  const endIndex = Math.min(page * 10, totalElements);

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#070709", pt: { xs: 2, md: 3 }, pb: 12 }}>
      <Box sx={{ maxWidth: "1200px", mx: "auto", px: { xs: 2.5, md: 6 } }}>
        <Breadcrumbs separator={<NavigateNextIcon sx={{ fontSize: "0.95rem", color: "#71717A" }} />} sx={{ mb: 3 }}>
          <Typography component={Link} to="/" sx={{ color: "#A1A1AA", textDecoration: "none", fontFamily: "var(--font-mono)", fontSize: "0.7rem" }}>
            HOME
          </Typography>
          <Typography sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 800, fontSize: "0.7rem" }}>
            MY ORDERS
          </Typography>
        </Breadcrumbs>

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 4 }}>
          <Typography
            component="h1"
            sx={{
              fontFamily: "var(--font-display)",
              fontWeight: 950,
              fontSize: { xs: "2rem", md: "2.6rem" },
              color: "#FFFFFF",
              textTransform: "uppercase",
            }}
          >
            My Orders
          </Typography>

          <TextField
            select
            size="small"
            label="Filter Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | "");
              setPage(1);
            }}
            sx={{
              minWidth: 210,
              "& .MuiOutlinedInput-root": {
                backgroundColor: "#16161D",
                color: "#F4F4F5",
                "& fieldset": { borderColor: "rgba(255, 255, 255, 0.14)" },
                "&.Mui-focused fieldset": { borderColor: "#FF6700" },
              },
              "& .MuiInputLabel-root": { color: "#A1A1AA" },
            }}
          >
            <MenuItem value="">All Orders</MenuItem>
            <MenuItem value="PENDING">Pending Payment</MenuItem>
            <MenuItem value="CONFIRMED">Confirmed</MenuItem>
            <MenuItem value="SHIPPING">Shipping</MenuItem>
            <MenuItem value="DELIVERED">Delivered</MenuItem>
            <MenuItem value="DELIVERY_FAILED">Delivery Failed</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ py: 10, display: "flex", justifyContent: "center" }}>
            <CircularProgress sx={{ color: "#FF6700" }} />
          </Box>
        ) : orders.length === 0 ? (
          <Box sx={{ ...cardSx, textAlign: "center", py: 7 }}>
            <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.35rem", color: "#FFFFFF", mb: 1 }}>
              No Orders Found
            </Typography>
            <Typography sx={{ color: "#A1A1AA", mb: 3 }}>
              Explore the KTM fleet to place your first allocation order.
            </Typography>
            <Button component={Link} to="/#fleet" variant="contained" sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 900 }}>
              Explore Lineup
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {orders.map((order) => {
              const canPayOrCancel =
                order.orderStatus === "PENDING" &&
                order.paymentStatus === "UNPAID" &&
                (!order.expiresAt || new Date(order.expiresAt).getTime() > Date.now());
              const isHighlighted = highlightId > 0 && order.id === highlightId;

              return (
                <Box
                  key={order.id}
                  sx={{
                    ...cardSx,
                    borderColor: isHighlighted ? "#FF6700" : "rgba(255, 255, 255, 0.10)",
                  }}
                >
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 2, mb: 2 }}>
                    <Box>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flexWrap: "wrap" }}>
                        <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 900, color: "#FFFFFF" }}>
                          ORDER #{order.id}
                        </Typography>
                        <OrderStatusBadge status={order.orderStatus} />
                        <PaymentStatusBadge status={order.paymentStatus} />
                        <ShipmentStatusBadge status={order.shipmentStatus} />
                      </Box>
                      <Typography sx={{ color: "#A1A1AA", fontSize: "0.78rem", mt: 0.75, fontFamily: "var(--font-mono)" }}>
                        Placed: {new Date(order.orderDate).toLocaleString()}
                      </Typography>
                    </Box>

                    <Box sx={{ textAlign: { xs: "left", sm: "right" } }}>
                      <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 900, fontSize: "1.25rem", color: "#FF6700" }}>
                        ${Number(order.totalAmount).toLocaleString()}
                      </Typography>
                      <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", color: "#A1A1AA" }}>
                        PayOS: {Number(order.amountVnd).toLocaleString("vi-VN")} VND
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                      {order.firstProductThumbnail && (
                        <Box
                          component="img"
                          src={order.firstProductThumbnail}
                          alt={order.firstProductName || "Motorcycle"}
                          sx={{ width: 72, height: 54, objectFit: "contain", backgroundColor: "#16161D", borderRadius: "8px", p: 0.5 }}
                        />
                      )}
                      <Box>
                        <Typography sx={{ fontWeight: 800, color: "#FFFFFF" }}>
                          {order.firstProductName || "Motorcycle Order"}
                          {order.itemCount > 1 ? ` (+${order.itemCount - 1} more)` : ""}
                        </Typography>
                        <Typography sx={{ color: "#A1A1AA", fontSize: "0.84rem" }}>
                          Deliver to: {order.receiverName} · {order.shippingAddress}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: "flex", gap: 1.25, flexWrap: "wrap" }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<VisibilityOutlinedIcon />}
                        disabled={busyOrderId === order.id}
                        onClick={() => void handleOpenDetail(order.id)}
                        sx={{ borderColor: "rgba(255, 255, 255, 0.20)", color: "#F4F4F5", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}
                      >
                        Details
                      </Button>

                      {canPayOrCancel && (
                        <>
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<QrCode2Icon />}
                            disabled={busyOrderId === order.id}
                            onClick={() => void handlePayWithQr(order.id)}
                            sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 900, fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}
                          >
                            Pay with QR
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            disabled={busyOrderId === order.id}
                            onClick={() => setCancelTarget(order)}
                            sx={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}
                          >
                            Cancel Order
                          </Button>
                        </>
                      )}
                    </Box>
                  </Box>
                </Box>
              );
            })}

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalElements}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
              itemLabel="orders"
            />
          </Box>
        )}
      </Box>

      {/* Order Detail Dialog */}
      <Dialog
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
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
        {detailOrder && (
          <>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900 }}>
                ORDER #{detailOrder.id}
              </Typography>
              <IconButton onClick={() => setDetailOrder(null)} sx={{ color: "#A1A1AA" }}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <OrderStatusBadge status={detailOrder.orderStatus} />
                <PaymentStatusBadge status={detailOrder.paymentStatus} />
                <ShipmentStatusBadge status={detailOrder.shipment?.shippingStatus} />
              </Box>

              <Box sx={{ p: 2, borderRadius: "10px", backgroundColor: "#16161D" }}>
                <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.7rem", color: "#FF6700", fontWeight: 800, mb: 0.75 }}>
                  SHOWROOM DELIVERY ADDRESS
                </Typography>
                <Typography sx={{ fontWeight: 700 }}>{detailOrder.receiverName} · {detailOrder.receiverPhone}</Typography>
                <Typography sx={{ color: "#A1A1AA", fontSize: "0.86rem" }}>{detailOrder.shippingAddress}</Typography>
                {detailOrder.note && (
                  <Typography sx={{ color: "#D4D4D8", fontSize: "0.82rem", mt: 0.75 }}>
                    Note: {detailOrder.note}
                  </Typography>
                )}
              </Box>

              {detailOrder.shipment && (
                <Box sx={{ p: 2, borderRadius: "10px", backgroundColor: "#16161D" }}>
                  <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.7rem", color: "#10B981", fontWeight: 800, mb: 0.75 }}>
                    SHOWROOM FLEET TRACKING
                  </Typography>
                  <Typography sx={{ fontSize: "0.86rem" }}>Provider: {detailOrder.shipment.shippingProvider}</Typography>
                  {detailOrder.shipment.trackingNumber && (
                    <Typography sx={{ fontSize: "0.86rem" }}>Dispatch Ref: {detailOrder.shipment.trackingNumber}</Typography>
                  )}
                  {detailOrder.shipment.estimatedDeliveryDate && (
                    <Typography sx={{ fontSize: "0.86rem" }}>
                      ETA: {new Date(detailOrder.shipment.estimatedDeliveryDate).toLocaleString()}
                    </Typography>
                  )}
                  {detailOrder.shipment.deliveryNote && (
                    <Typography sx={{ fontSize: "0.84rem", color: "#A1A1AA", mt: 0.5 }}>
                      Update: {detailOrder.shipment.deliveryNote}
                    </Typography>
                  )}
                </Box>
              )}

              <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)" }} />

              {detailOrder.items.map((item) => (
                <Box key={item.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Box>
                    <Typography sx={{ fontWeight: 700 }}>{item.productName}</Typography>
                    <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "#A1A1AA" }}>
                      {item.sku} · {item.colorName || "Standard"} · Qty {item.quantity}
                    </Typography>
                  </Box>
                  <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 800 }}>
                    ${Number(item.lineTotal).toLocaleString()}
                  </Typography>
                </Box>
              ))}
            </DialogContent>
          </>
        )}
      </Dialog>

      <PayosQrModal
        open={Boolean(qrOrder)}
        order={qrOrder}
        onClose={() => {
          setQrOrder(null);
          void loadOrders();
        }}
        onPaid={() => {
          setTimeout(() => {
            setQrOrder(null);
            void loadOrders();
          }, 1000);
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel Unpaid Order #${cancelTarget?.id ?? ""}?`}
        description="This will cancel the PayOS VietQR link and release the reserved motorcycles back to inventory."
        confirmLabel="Cancel Order"
        tone="danger"
        loading={Boolean(cancelTarget && busyOrderId === cancelTarget.id)}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3500}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setToast(null)} severity={toast?.severity || "info"} variant="filled">
          {toast?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default MyOrdersPage;
