import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Divider,
  Grid,
  Radio,
  Snackbar,
  TextField,
  Typography,
} from "@mui/material";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import AddIcon from "@mui/icons-material/Add";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "@/context";
import { createAddress, getMyAddresses } from "@/services/addressService";
import { checkoutOrder } from "@/services/orderService";
import { getProductById } from "@/services/productService";
import { UserAddress, UserAddressRequest } from "@/types/address";
import { CheckoutSelectionItem, OrderDetailResponse } from "@/types/order";
import { clearCheckoutSession, loadCheckoutSession } from "@/utils/checkoutSession";
import AddressFormDialog, { AddressForm } from "@/components/checkout/AddressFormDialog";
import PayosQrModal from "@/components/checkout/PayosQrModal";

const cardSx = {
  backgroundColor: "rgba(15, 15, 20, 0.90)",
  backdropFilter: "blur(20px)",
  border: "1px solid rgba(255, 255, 255, 0.10)",
  borderTop: "1px solid rgba(255, 255, 255, 0.22)",
  borderRadius: "16px",
  p: { xs: 2.5, md: 3.5 },
};

const CheckoutPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { fetchCart } = useCart();

  const checkoutSession = useMemo(() => loadCheckoutSession(location.state), [location.state]);
  const [liveItems, setLiveItems] = useState<CheckoutSelectionItem[]>(() => checkoutSession?.items || []);
  const [stockAlert, setStockAlert] = useState<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [note, setNote] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderDetailResponse | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; severity: "success" | "error" | "warning" } | null>(null);

  const loadAddresses = useCallback(async () => {
    setLoadingAddresses(true);
    try {
      const list = await getMyAddresses();
      setAddresses(list);
      if (list.length > 0) {
        const def = list.find((a) => a.isDefault) || list[0];
        setSelectedAddressId(def.id);
      } else {
        setSelectedAddressId(null);
      }
    } catch (err: any) {
      setToast({
        message: err?.response?.data?.message || "Unable to load saved delivery addresses.",
        severity: "error",
      });
    } finally {
      setLoadingAddresses(false);
    }
  }, []);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setLiveItems(checkoutSession?.items || []);
    setStockAlert(null);
    if (!checkoutSession || checkoutSession.mode !== "BUY_NOW" || checkoutSession.items.length === 0) {
      return;
    }
    let cancelled = false;
    const uniqueProductIds = Array.from(new Set(checkoutSession.items.map((i) => i.productId).filter(Boolean)));
    void Promise.all(uniqueProductIds.map((pid) => getProductById(pid)))
      .then((products) => {
        if (cancelled) return;
        const productMap = new Map(products.map((p) => [p.id, p]));
        let problem: string | null = null;
        const refreshed = checkoutSession.items.map((item) => {
          const prod = productMap.get(item.productId);
          const variant = prod?.variants?.find((v) => v.id === item.variantId);
          if (!prod || !prod.isActive || !variant || !variant.isActive) {
            problem = `${item.productName} is currently unavailable.`;
            return item;
          }
          if (variant.stockQuantity < item.quantity) {
            problem = `Only ${variant.stockQuantity} unit(s) left in stock for ${item.productName}.`;
          }
          const baseOrDiscount =
            prod.discountPrice > 0 && prod.discountPrice < prod.basePrice ? prod.discountPrice : prod.basePrice;
          return {
            ...item,
            productName: prod.productName,
            sku: variant.sku,
            colorName: variant.color?.colorName || item.colorName,
            thumbnail: variant.variantImage || prod.thumbnail || item.thumbnail,
            unitPrice: Number(baseOrDiscount) + Number(variant.additionalPrice || 0),
          };
        });
        setLiveItems(refreshed);
        setStockAlert(problem);
      })
      .catch(() => {
        // Non-blocking fallback; backend validates stock/price authoritatively on submit
      });
    return () => {
      cancelled = true;
    };
  }, [checkoutSession]);

  const subtotalUsd = useMemo(
    () =>
      liveItems.reduce(
        (sum, item) => sum + Number(item.unitPrice) * item.quantity,
        0
      ),
    [liveItems]
  );

  const handleCreateAddress = async (payload: UserAddressRequest) => {
    setSavingAddress(true);
    try {
      const created = await createAddress(payload);
      setAddresses((prev) => {
        const cleaned = created.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
        return [created, ...cleaned];
      });
      setSelectedAddressId(created.id);
      setAddModalOpen(false);
      setToast({ message: "Delivery address saved.", severity: "success" });
    } catch (err: any) {
      setToast({
        message: err?.response?.data?.message || "Failed to save delivery address.",
        severity: "error",
      });
    } finally {
      setSavingAddress(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!checkoutSession || checkoutSession.items.length === 0) {
      navigate("/cart");
      return;
    }
    if (!selectedAddressId) {
      setToast({ message: "Please save or select a delivery address first.", severity: "error" });
      return;
    }

    setSubmittingOrder(true);
    try {
      const createdOrder = await checkoutOrder({
        mode: checkoutSession.mode,
        items: liveItems.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        addressId: selectedAddressId,
        note: note.trim() || undefined,
      });

      if (checkoutSession.mode === "CART") {
        await fetchCart();
      }
      clearCheckoutSession();
      setActiveOrder(createdOrder);

      if (createdOrder.activePayment) {
        setQrModalOpen(true);
      } else {
        setToast({
          message: createdOrder.paymentWarning || "Order created. Open My Orders to complete PayOS payment.",
          severity: "warning",
        });
        navigate(`/orders?highlight=${createdOrder.id}`);
      }
    } catch (err: any) {
      setToast({
        message: err?.response?.data?.message || "Unable to create checkout order.",
        severity: "error",
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (!checkoutSession || checkoutSession.items.length === 0) {
    return (
      <Box sx={{ minHeight: "75vh", backgroundColor: "#070709", display: "flex", alignItems: "center", justifyContent: "center", px: 3 }}>
        <Box sx={{ ...cardSx, maxWidth: 460, textAlign: "center" }}>
          <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.5rem", color: "#FFFFFF", mb: 1.5 }}>
            No Checkout Items Selected
          </Typography>
          <Typography sx={{ color: "#A1A1AA", mb: 3 }}>
            Select motorcycles in your allocation cart or use Buy Now on a model page.
          </Typography>
          <Button
            component={Link}
            to="/cart"
            variant="contained"
            sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 900 }}
          >
            Return to Cart
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#070709", pt: { xs: 2, md: 3 }, pb: 12 }}>
      <Box sx={{ maxWidth: "1360px", mx: "auto", px: { xs: 2.5, md: 6 } }}>
        <Breadcrumbs separator={<NavigateNextIcon sx={{ fontSize: "0.95rem", color: "#71717A" }} />} sx={{ mb: 3 }}>
          <Typography component={Link} to="/" sx={{ color: "#A1A1AA", textDecoration: "none", fontFamily: "var(--font-mono)", fontSize: "0.7rem" }}>
            HOME
          </Typography>
          <Typography component={Link} to="/cart" sx={{ color: "#A1A1AA", textDecoration: "none", fontFamily: "var(--font-mono)", fontSize: "0.7rem" }}>
            CART
          </Typography>
          <Typography sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 800, fontSize: "0.7rem" }}>
            CHECKOUT
          </Typography>
        </Breadcrumbs>

        <Typography
          component="h1"
          sx={{
            fontFamily: "var(--font-display)",
            fontWeight: 950,
            fontSize: { xs: "2rem", md: "2.6rem" },
            color: "#FFFFFF",
            textTransform: "uppercase",
            mb: 4,
          }}
        >
          Showroom Checkout
        </Typography>

        <Grid container spacing={4}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <Box sx={cardSx}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2.5, flexWrap: "wrap", gap: 1 }}>
                  <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.2rem", color: "#FFFFFF", textTransform: "uppercase" }}>
                    1. Home Delivery Address
                  </Typography>
                  {addresses.length > 0 && (
                    <Button
                      size="small"
                      startIcon={<AddIcon />}
                      onClick={() => setAddModalOpen(true)}
                      sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 800 }}
                    >
                      Add Address
                    </Button>
                  )}
                </Box>

                {loadingAddresses ? (
                  <Box sx={{ py: 4, display: "flex", justifyContent: "center" }}>
                    <CircularProgress sx={{ color: "#FF6700" }} size={28} />
                  </Box>
                ) : addresses.length === 0 ? (
                  <Box>
                    <Alert
                      severity="info"
                      sx={{
                        mb: 2.5,
                        backgroundColor: "rgba(255, 103, 0, 0.12)",
                        color: "#F4F4F5",
                        border: "1px solid rgba(255, 103, 0, 0.35)",
                      }}
                    >
                      Add your home delivery address below to continue with Showroom Fleet delivery.
                    </Alert>
                    <AddressForm
                      submitting={savingAddress}
                      submitLabel="Save & Use This Address"
                      onSubmitAddress={handleCreateAddress}
                    />
                  </Box>
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                    {addresses.map((addr) => {
                      const selected = addr.id === selectedAddressId;
                      return (
                        <Box
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          sx={{
                            p: 2,
                            borderRadius: "12px",
                            cursor: "pointer",
                            backgroundColor: selected ? "rgba(255, 103, 0, 0.10)" : "#16161D",
                            border: selected ? "1px solid #FF6700" : "1px solid rgba(255, 255, 255, 0.08)",
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 1.5,
                          }}
                        >
                          <Radio
                            checked={selected}
                            onChange={() => setSelectedAddressId(addr.id)}
                            sx={{ p: 0.25, color: "#71717A", "&.Mui-checked": { color: "#FF6700" } }}
                          />
                          <Box sx={{ flex: 1 }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                              <Typography sx={{ fontWeight: 800, color: "#FFFFFF" }}>{addr.receiverName}</Typography>
                              <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "#D4D4D8" }}>
                                {addr.receiverPhone}
                              </Typography>
                              {addr.isDefault && (
                                <Typography
                                  sx={{
                                    px: 1,
                                    py: 0.2,
                                    borderRadius: "4px",
                                    fontSize: "0.65rem",
                                    fontFamily: "var(--font-mono)",
                                    fontWeight: 800,
                                    backgroundColor: "rgba(255, 103, 0, 0.18)",
                                    color: "#FF6700",
                                  }}
                                >
                                  DEFAULT
                                </Typography>
                              )}
                            </Box>
                            <Typography sx={{ color: "#A1A1AA", fontSize: "0.86rem", mt: 0.5 }}>
                              {addr.fullAddress}
                            </Typography>
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </Box>

              <Box sx={cardSx}>
                <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.2rem", color: "#FFFFFF", textTransform: "uppercase", mb: 2 }}>
                  2. Showroom Delivery &amp; Payment Method
                </Typography>
                <Box
                  sx={{
                    p: 2,
                    mb: 2.5,
                    borderRadius: "12px",
                    backgroundColor: "#16161D",
                    border: "1px solid rgba(16, 185, 129, 0.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <LocalShippingOutlinedIcon sx={{ color: "#10B981" }} />
                    <Box>
                      <Typography sx={{ fontWeight: 800, color: "#FFFFFF" }}>TorqueX Showroom Fleet (Home Delivery)</Typography>
                      <Typography sx={{ fontSize: "0.82rem", color: "#A1A1AA" }}>
                        Dedicated showroom carrier transport directly to your address.
                      </Typography>
                    </Box>
                  </Box>
                  <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 900, color: "#10B981" }}>FREE ($0)</Typography>
                </Box>

                <TextField
                  label="Delivery Note (Optional)"
                  placeholder="Preferred handover time or gate instructions..."
                  fullWidth
                  multiline
                  rows={2}
                  inputProps={{ maxLength: 500 }}
                  helperText={`${note.length}/500`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      backgroundColor: "#16161D",
                      color: "#F4F4F5",
                      "& fieldset": { borderColor: "rgba(255, 255, 255, 0.14)" },
                      "&.Mui-focused fieldset": { borderColor: "#FF6700" },
                    },
                    "& .MuiInputLabel-root": { color: "#A1A1AA" },
                    "& .MuiInputLabel-root.Mui-focused": { color: "#FF6700" },
                  }}
                />
              </Box>
            </Box>
          </Grid>

          <Grid size={{ xs: 12, lg: 5 }}>
            <Box sx={{ ...cardSx, position: "sticky", top: 96 }}>
              <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.2rem", color: "#FFFFFF", textTransform: "uppercase", mb: 2.5 }}>
                Order Summary ({checkoutSession.mode === "BUY_NOW" ? "Buy Now" : "Cart Allocation"})
              </Typography>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mb: 2.5 }}>
                {liveItems.map((item) => (
                  <Box key={item.variantId} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                      {item.thumbnail && (
                        <Box
                          component="img"
                          src={item.thumbnail}
                          alt={item.productName}
                          sx={{ width: 64, height: 48, objectFit: "contain", backgroundColor: "#16161D", borderRadius: "8px", p: 0.5 }}
                        />
                      )}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, color: "#FFFFFF", fontSize: "0.95rem" }} noWrap>
                          {item.productName}
                        </Typography>
                        <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "#A1A1AA" }}>
                          {item.colorName || "Standard"} · Qty {item.quantity}
                        </Typography>
                      </Box>
                    </Box>
                    <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#FFFFFF" }}>
                      ${(Number(item.unitPrice) * item.quantity).toLocaleString()}
                    </Typography>
                  </Box>
                ))}
              </Box>

              <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.10)", my: 2 }} />

              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, mb: 2.5 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)", fontSize: "0.78rem" }}>SUBTOTAL</Typography>
                  <Typography className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#FFFFFF" }}>
                    ${subtotalUsd.toLocaleString()}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)", fontSize: "0.78rem" }}>HOME DELIVERY</Typography>
                  <Typography sx={{ fontFamily: "var(--font-mono)", fontWeight: 800, color: "#10B981" }}>$0</Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", pt: 1 }}>
                  <Typography sx={{ color: "#FFFFFF", fontFamily: "var(--font-mono)", fontWeight: 800, fontSize: "0.86rem" }}>TOTAL</Typography>
                  <Typography className="tabular-nums" sx={{ color: "#FF6700", fontFamily: "var(--font-mono)", fontWeight: 900, fontSize: "1.55rem" }}>
                    ${subtotalUsd.toLocaleString()}
                  </Typography>
                </Box>
              </Box>

              {stockAlert && (
                <Alert severity="error" sx={{ mb: 2, borderRadius: "10px" }}>
                  {stockAlert}
                </Alert>
              )}

              <Alert
                severity="warning"
                sx={{
                  mb: 2.5,
                  backgroundColor: "rgba(255, 103, 0, 0.12)",
                  color: "#FDE68A",
                  border: "1px solid rgba(255, 103, 0, 0.4)",
                  borderRadius: "10px",
                }}
              >
                <strong>PayOS Test Mode:</strong> 1 USD = 1 VND. Amount billed on PayOS QR:{" "}
                <strong>{Math.round(subtotalUsd).toLocaleString("vi-VN")} VND</strong>. Stock is held for 24h; once paid, orders cannot be cancelled.
              </Alert>

              <Button
                fullWidth
                variant="contained"
                disabled={!selectedAddressId || submittingOrder || Boolean(stockAlert)}
                onClick={() => void handlePlaceOrder()}
                startIcon={submittingOrder ? <CircularProgress size={18} /> : <QrCode2Icon />}
                sx={{
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  py: 1.6,
                  borderRadius: "10px",
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  fontSize: "0.95rem",
                  textTransform: "uppercase",
                  "&:hover": { backgroundColor: "#FF7D24" },
                  "&.Mui-disabled": { backgroundColor: "#16161D", color: "#71717A" },
                }}
              >
                {submittingOrder ? "Creating Order..." : "Place Order & Generate PayOS QR"}
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Box>

      <AddressFormDialog
        open={addModalOpen}
        submitting={savingAddress}
        onClose={() => setAddModalOpen(false)}
        onSubmitAddress={handleCreateAddress}
      />

      <PayosQrModal
        open={qrModalOpen}
        order={activeOrder}
        onClose={() => {
          setQrModalOpen(false);
          if (activeOrder) {
            navigate(`/orders?highlight=${activeOrder.id}`);
          }
        }}
        onPaid={(orderId) => {
          if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
          redirectTimerRef.current = setTimeout(() => {
            setQrModalOpen(false);
            navigate(`/orders?highlight=${orderId}`);
          }, 1200);
        }}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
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

export default CheckoutPage;
