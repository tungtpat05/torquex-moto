import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LivestreamForm from "../../components/staff/livestream/LivestreamForm";
import StaffBreadcrumbs from "../../components/staff/common/StaffBreadcrumbs";
import { getStaffLivestreamById } from "../../services/livestreamService";
import { LivestreamStaffSession } from "../../types/livestream";

interface StaffLivestreamFormPageProps {
  mode?: "add" | "edit";
}

const StaffLivestreamFormPage = ({ mode: propMode }: StaffLivestreamFormPageProps) => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const isEditPath = location.pathname.includes("/edit") || id !== undefined;
  const mode = propMode || (isEditPath ? "edit" : "add");

  const [loading, setLoading] = useState(false);
  const [sessionData, setSessionData] = useState<LivestreamStaffSession | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchSession = useCallback(async () => {
    if (mode !== "edit" || !id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getStaffLivestreamById(Number(id));
      setSessionData(data);
    } catch (err: unknown) {
      const errorObj = err as { message?: string };
      setLoadError(errorObj?.message || "Failed to load livestream details.");
    } finally {
      setLoading(false);
    }
  }, [mode, id]);

  useEffect(() => {
    void fetchSession();
  }, [fetchSession]);

  if (loading) {
    return (
      <Box>
        <StaffBreadcrumbs
          items={[{ label: "Livestreams", to: "/staff/livestream" }, { label: "Edit Broadcast" }]}
        />
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 280, gap: 2 }}>
          <CircularProgress sx={{ color: "#FF6700" }} />
          <Typography variant="body2" sx={{ color: "#A1A1AA", fontWeight: 600 }}>
            Loading broadcast configuration...
          </Typography>
        </Box>
      </Box>
    );
  }

  if (loadError) {
    return (
      <Box>
        <StaffBreadcrumbs
          items={[{ label: "Livestreams", to: "/staff/livestream" }, { label: "Edit Broadcast" }]}
        />
        <Alert
          severity="error"
          sx={{
            borderRadius: "12px",
            backgroundColor: "rgba(239, 68, 68, 0.10)",
            color: "#FCA5A5",
            border: "1px solid rgba(239, 68, 68, 0.28)",
            mb: 2,
          }}
        >
          {loadError}
        </Alert>
        <Box sx={{ display: "flex", gap: 1.5 }}>
          <Button
            variant="contained"
            startIcon={<RefreshIcon />}
            onClick={() => void fetchSession()}
            sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 800, borderRadius: "8px" }}
          >
            Retry
          </Button>
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/staff/livestream")}
            sx={{ borderColor: "rgba(255, 255, 255, 0.16)", color: "#F4F4F5", borderRadius: "8px" }}
          >
            Back to Livestreams
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <LivestreamForm mode={mode} sessionId={id} initialData={sessionData} />
    </Box>
  );
};

export default StaffLivestreamFormPage;
