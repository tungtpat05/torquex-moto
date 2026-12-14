import { useCallback, useEffect, useState } from "react";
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
  MenuItem,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import StaffBreadcrumbs from "@/components/staff/common/StaffBreadcrumbs";
import SectionCard from "@/components/staff/common/SectionCard";
import FilterBar from "@/components/staff/common/FilterBar";
import SearchBar from "@/components/staff/common/SearchBar";
import Pagination from "@/components/staff/common/Pagination";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  ShipmentStatusBadge,
} from "@/components/orders/OrderStatusChip";
import { shipmentUpdateSchema } from "@/schemas/shipmentSchema";
import {
  getStaffOrderDetail,
  getStaffOrders,
  updateStaffShipment,
} from "@/services/orderService";
import {
  OrderDetailResponse,
  OrderStatus,
  OrderSummaryResponse,
  PaymentStatus,
  ShipmentStatus,
} from "@/types/order";

const StaffOrdersPage = () => {
  const [orders, setOrders] = useState<OrderSummaryResponse[]>([]);
  const [orderStatus, setOrderStatus] = useState<OrderStatus | "">("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<OrderDetailResponse | null>(null);
  const [targetShipmentStatus, setTargetShipmentStatus] = useState<Exclude<ShipmentStatus, "PREPARING">>("SHIPPING");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; severity: "success" | "error" } | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStaffOrders({
        orderStatus,
        paymentStatus,
        search,
        page: page - 1,
        size: 12,
      });
      setOrders(res.content || []);
      setTotalPages(Math.max(1, res.totalPages || 1));
      setTotalElements(res.totalElements || 0);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Unable to load showroom orders.");
    } finally {
      setLoading(false);
    }
  }, [orderStatus, paymentStatus, search, page]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleOpenDetail = async (id: number) => {
    try {
      const detail = await getStaffOrderDetail(id);
      setSelectedOrder(detail);
      const currentShip = detail.shipment?.shippingStatus;
      setTargetShipmentStatus(currentShip === "PREPARING" ? "SHIPPING" : "DELIVERED");
      setTrackingNumber(detail.shipment?.trackingNumber || "");
      setEstimatedDeliveryDate(
        detail.shipment?.estimatedDeliveryDate
          ? detail.shipment.estimatedDeliveryDate.slice(0, 16)
          : ""
      );
      setDeliveryNote(detail.shipment?.deliveryNote || "");
    } catch (err: any) {
      setToast({ message: err?.response?.data?.message || "Unable to load order details.", severity: "error" });
    }
  };

  const handleUpdateShipment = async () => {
    if (!selectedOrder) return;
    const rawPayload = {
      shippingStatus: targetShipmentStatus,
      trackingNumber: trackingNumber.trim() || undefined,
      estimatedDeliveryDate: estimatedDeliveryDate
        ? estimatedDeliveryDate.length === 16
          ? `${estimatedDeliveryDate}:00`
          : estimatedDeliveryDate
        : undefined,
      deliveryNote: deliveryNote.trim() || undefined,
    };
    const parsed = shipmentUpdateSchema.safeParse(rawPayload);
    if (!parsed.success) {
      setToast({
        message: parsed.error.issues[0]?.message || "Invalid delivery update values.",
        severity: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await updateStaffShipment(selectedOrder.id, parsed.data);
      setSelectedOrder(updated);
      setTargetShipmentStatus(updated.orderStatus === "SHIPPING" ? "DELIVERED" : "SHIPPING");
      setToast({
        message: `Order #${updated.id} delivery updated to ${updated.orderStatus}.`,
        severity: "success",
      });
      await fetchOrders();
    } catch (err: any) {
      setToast({
        message: err?.response?.data?.message || "Failed to update shipment status.",
        severity: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const canStaffUpdateShipment =
    selectedOrder &&
    selectedOrder.paymentStatus === "PAID" &&
    (selectedOrder.orderStatus === "CONFIRMED" || selectedOrder.orderStatus === "SHIPPING");

  const startIndex = totalElements === 0 ? 0 : (page - 1) * 12 + 1;
  const endIndex = Math.min(page * 12, totalElements);

  return (
    <Box>
      <StaffBreadcrumbs
        items={[
          { label: "Dashboard", to: "/staff/dashboard" },
          { label: "Orders & Fleet Delivery" },
        ]}
      />

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3, flexWrap: "wrap", gap: 2 }}>
        <Box>
          <Typography
            component="h1"
            sx={{ fontFamily: "var(--font-display)", fontWeight: 950, fontSize: "1.8rem", color: "#FFFFFF" }}
          >
            Orders &amp; Showroom Fleet
          </Typography>
          <Typography sx={{ color: "#A1A1AA", fontSize: "0.88rem" }}>
            Track PayOS settlements and dispatch Showroom Transport deliveries.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={() => void fetchOrders()}
          sx={{ borderColor: "rgba(255, 255, 255, 0.16)", color: "#F4F4F5" }}
        >
          Refresh
        </Button>
      </Box>

      <SectionCard>
        <FilterBar>
          <SearchBar
            placeholder="Search order #, customer, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <TextField
            select
            size="small"
            label="Order Status"
            value={orderStatus}
            onChange={(e) => {
              setOrderStatus(e.target.value as OrderStatus | "");
              setPage(1);
            }}
            sx={{ minWidth: 185 }}
          >
            <MenuItem value="">All Order Statuses</MenuItem>
            <MenuItem value="PENDING">PENDING</MenuItem>
            <MenuItem value="CONFIRMED">CONFIRMED</MenuItem>
            <MenuItem value="SHIPPING">SHIPPING</MenuItem>
            <MenuItem value="DELIVERED">DELIVERED</MenuItem>
            <MenuItem value="DELIVERY_FAILED">DELIVERY_FAILED</MenuItem>
            <MenuItem value="CANCELLED">CANCELLED</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label="Payment Status"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value as PaymentStatus | "");
              setPage(1);
            }}
            sx={{ minWidth: 165 }}
          >
            <MenuItem value="">All Payments</MenuItem>
            <MenuItem value="UNPAID">UNPAID</MenuItem>
            <MenuItem value="PAID">PAID</MenuItem>
            <MenuItem value="REFUNDED">REFUNDED</MenuItem>
          </TextField>
        </FilterBar>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {loading ? (
          <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
            <CircularProgress sx={{ color: "#FF6700" }} />
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>ORDER</TableCell>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>CUSTOMER / RECEIVER</TableCell>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>TOTAL</TableCell>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>STATUS</TableCell>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>PAYMENT</TableCell>
                    <TableCell sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>ACTION</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {orders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5, color: "#A1A1AA" }}>
                        No orders match the current filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    orders.map((o) => (
                      <TableRow key={o.id} hover sx={{ "& td": { borderColor: "rgba(255, 255, 255, 0.06)" } }}>
                        <TableCell sx={{ color: "#FFFFFF", fontFamily: "var(--font-mono)", fontWeight: 800 }}>
                          #{o.id}
                          {o.needsManualRefund && (
                            <Chip
                              size="small"
                              icon={<WarningAmberIcon />}
                              label="LATE PAID"
                              color="error"
                              sx={{ ml: 1, fontSize: "0.62rem" }}
                            />
                          )}
                        </TableCell>
                        <TableCell sx={{ color: "#E4E4E7" }}>
                          <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>{o.receiverName}</Typography>
                          <Typography sx={{ color: "#A1A1AA", fontSize: "0.75rem" }}>
                            {o.receiverPhone} · {o.firstProductName}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 800 }}>
                          ${Number(o.totalAmount).toLocaleString()}
                          <Typography sx={{ color: "#A1A1AA", fontSize: "0.7rem" }}>
                            {Number(o.amountVnd).toLocaleString("vi-VN")} VND
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, alignItems: "flex-start" }}>
                            <OrderStatusBadge status={o.orderStatus} />
                            <ShipmentStatusBadge status={o.shipmentStatus} />
                          </Box>
                        </TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={o.paymentStatus} />
                        </TableCell>
                        <TableCell>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<LocalShippingOutlinedIcon />}
                            onClick={() => void handleOpenDetail(o.id)}
                            sx={{ borderColor: "rgba(255, 103, 0, 0.45)", color: "#FF6700", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}
                          >
                            Manage
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalElements}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
              itemLabel="orders"
            />
          </>
        )}
      </SectionCard>

      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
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
        {selectedOrder && (
          <>
            <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900 }}>
                Manage Order #{selectedOrder.id}
              </Typography>
              <IconButton onClick={() => setSelectedOrder(null)} sx={{ color: "#A1A1AA" }}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {selectedOrder.needsManualRefund && (
                <Alert severity="error" icon={<WarningAmberIcon />}>
                  <strong>Late PayOS Payment Warning:</strong> PayOS transfer settled after this order expired or was cancelled. Handle refund offline per showroom accounting policy.
                </Alert>
              )}

              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <OrderStatusBadge status={selectedOrder.orderStatus} />
                <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                <ShipmentStatusBadge status={selectedOrder.shipment?.shippingStatus} />
              </Box>

              <Box sx={{ p: 2, borderRadius: "10px", backgroundColor: "#16161D", display: "flex", flexDirection: "column", gap: 0.5 }}>
                <Typography sx={{ fontWeight: 800 }}>
                  {selectedOrder.receiverName} · {selectedOrder.receiverPhone}
                </Typography>
                {(selectedOrder.customerName || selectedOrder.customerEmail) && (
                  <Typography sx={{ color: "#D4D4D8", fontSize: "0.78rem" }}>
                    Account: {selectedOrder.customerName || "Customer"}
                    {selectedOrder.customerEmail ? ` (${selectedOrder.customerEmail})` : ""}
                  </Typography>
                )}
                <Typography sx={{ color: "#A1A1AA", fontSize: "0.84rem" }}>
                  {selectedOrder.shippingAddress}
                </Typography>
                {selectedOrder.note && (
                  <Typography sx={{ color: "#FDE68A", fontSize: "0.8rem", mt: 0.5 }}>
                    Customer Note: {selectedOrder.note}
                  </Typography>
                )}
                <Typography sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 800, fontSize: "0.82rem", mt: 0.75 }}>
                  Total: ${Number(selectedOrder.totalAmount).toLocaleString()} USD ({Number(selectedOrder.amountVnd).toLocaleString("vi-VN")} VND) · Delivery FREE ($0)
                </Typography>
                {selectedOrder.activePayment?.payosOrderCode && (
                  <Typography sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)", fontSize: "0.75rem" }}>
                    PayOS Order Code: {selectedOrder.activePayment.payosOrderCode} · Ref: {selectedOrder.activePayment.providerReference || "N/A"}
                  </Typography>
                )}
              </Box>

              {selectedOrder.items && selectedOrder.items.length > 0 && (
                <Box sx={{ p: 2, borderRadius: "10px", backgroundColor: "#16161D", display: "flex", flexDirection: "column", gap: 1 }}>
                  <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.7rem", color: "#A1A1AA", textTransform: "uppercase", fontWeight: 800 }}>
                    Motorcycles ({selectedOrder.items.length})
                  </Typography>
                  {selectedOrder.items.map((item) => (
                    <Box key={item.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.5 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: "0.86rem", color: "#FFFFFF" }}>
                          {item.productName}
                        </Typography>
                        <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "#A1A1AA" }}>
                          SKU: {item.sku || "N/A"} · {item.colorName || "Standard"} · Qty {item.quantity}
                        </Typography>
                      </Box>
                      <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#FFFFFF" }}>
                        ${Number(item.lineTotal).toLocaleString()}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}

              <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.08)" }} />

              {canStaffUpdateShipment ? (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", color: "#FF6700", fontWeight: 800 }}>
                    UPDATE SHOWROOM FLEET DELIVERY
                  </Typography>
                  <TextField
                    select
                    size="small"
                    label="Next Delivery Status"
                    value={targetShipmentStatus}
                    onChange={(e) => setTargetShipmentStatus(e.target.value as Exclude<ShipmentStatus, "PREPARING">)}
                    sx={{
                      "& .MuiOutlinedInput-root": { backgroundColor: "#16161D", color: "#F4F4F5" },
                      "& .MuiInputLabel-root": { color: "#A1A1AA" },
                    }}
                  >
                    {selectedOrder.orderStatus === "CONFIRMED" && (
                      <MenuItem value="SHIPPING">Dispatch Showroom Truck (SHIPPING)</MenuItem>
                    )}
                    {selectedOrder.orderStatus === "SHIPPING" && (
                      <MenuItem value="DELIVERED">Customer Received Bike (DELIVERED)</MenuItem>
                    )}
                    {selectedOrder.orderStatus === "SHIPPING" && (
                      <MenuItem value="FAILED">Customer Refused / Not Received (DELIVERY_FAILED)</MenuItem>
                    )}
                  </TextField>

                  <TextField
                    size="small"
                    label="Showroom Truck / Driver Reference"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    sx={{
                      "& .MuiOutlinedInput-root": { backgroundColor: "#16161D", color: "#F4F4F5" },
                      "& .MuiInputLabel-root": { color: "#A1A1AA" },
                    }}
                  />

                  <TextField
                    size="small"
                    type="datetime-local"
                    label="Estimated Handover Time"
                    InputLabelProps={{ shrink: true }}
                    value={estimatedDeliveryDate}
                    onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                    sx={{
                      "& .MuiOutlinedInput-root": { backgroundColor: "#16161D", color: "#F4F4F5" },
                      "& .MuiInputLabel-root": { color: "#A1A1AA" },
                    }}
                  />

                  <TextField
                    size="small"
                    multiline
                    rows={2}
                    label="Delivery / Handover Note"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    sx={{
                      "& .MuiOutlinedInput-root": { backgroundColor: "#16161D", color: "#F4F4F5" },
                      "& .MuiInputLabel-root": { color: "#A1A1AA" },
                    }}
                  />

                  <Button
                    variant="contained"
                    disabled={saving}
                    onClick={() => void handleUpdateShipment()}
                    sx={{
                      backgroundColor: "#FF6700",
                      color: "#070709",
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      "&:hover": { backgroundColor: "#FF7D24" },
                    }}
                  >
                    {saving ? "Updating..." : "Save Delivery Update"}
                  </Button>
                </Box>
              ) : (
                <Alert severity="info">
                  {selectedOrder.paymentStatus !== "PAID"
                    ? "Waiting for customer PayOS payment before showroom dispatch."
                    : `Order is in final status (${selectedOrder.orderStatus}).`}
                </Alert>
              )}
            </DialogContent>
          </>
        )}
      </Dialog>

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

export default StaffOrdersPage;
