import { Box, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Link } from "react-router-dom";
import { ProductCardSnapshot } from "../../types/chat";

interface ProductCardBubbleProps {
  product: ProductCardSnapshot;
  compact?: boolean;
}

const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);

const ProductCardBubble = ({ product, compact = false }: ProductCardBubbleProps) => {
  const hasDiscount =
    product.discountPrice != null &&
    product.discountPrice > 0 &&
    product.discountPrice < product.basePrice;
  const effectivePrice = hasDiscount ? Number(product.discountPrice) : Number(product.basePrice);

  return (
    <Box
      component={Link}
      to={`/products/${product.id}`}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        p: compact ? 1.1 : 1.35,
        borderRadius: "10px",
        backgroundColor: "#14141C",
        border: "1px solid rgba(255, 103, 0, 0.30)",
        textDecoration: "none",
        color: "#F4F4F5",
        transition: "border-color 0.2s ease, background-color 0.2s ease",
        maxWidth: 320,
        "&:hover": {
          borderColor: "#FF6700",
          backgroundColor: "#1B1B25",
        },
      }}
    >
      <Box
        component="img"
        src={product.thumbnail}
        alt={product.productName}
        sx={{
          width: compact ? 56 : 68,
          height: compact ? 44 : 52,
          objectFit: "cover",
          borderRadius: "8px",
          backgroundColor: "#070709",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          flexShrink: 0,
        }}
      />

      <Box sx={{ minWidth: 0, flex: 1 }}>
        {(product.brandName || product.categoryName) && (
          <Typography
            sx={{
              fontFamily: "var(--font-mono)",
              fontSize: "0.62rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "#FF6700",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {[product.brandName, product.categoryName].filter(Boolean).join(" • ")}
          </Typography>
        )}

        <Typography
          sx={{
            fontFamily: "var(--font-display)",
            fontWeight: 800,
            fontSize: compact ? "0.82rem" : "0.88rem",
            color: "#FFFFFF",
            lineHeight: 1.2,
            mt: 0.15,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {product.productName}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mt: 0.4, gap: 1 }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75 }}>
            <Typography
              className="tabular-nums"
              sx={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.76rem",
                fontWeight: 800,
                color: "#F4F4F5",
              }}
            >
              {formatPrice(effectivePrice)}
            </Typography>
            {hasDiscount && (
              <Typography
                className="tabular-nums"
                sx={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.68rem",
                  color: "#71717A",
                  textDecoration: "line-through",
                }}
              >
                {formatPrice(Number(product.basePrice))}
              </Typography>
            )}
          </Box>

          <OpenInNewIcon sx={{ fontSize: 13, color: "#A1A1AA", flexShrink: 0 }} />
        </Box>
      </Box>
    </Box>
  );
};

export default ProductCardBubble;
