import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import SettingsRemoteIcon from "@mui/icons-material/SettingsRemote";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useLocation, useNavigate } from "react-router-dom";
import StaffBreadcrumbs from "../../components/staff/common/StaffBreadcrumbs";
import SectionCard from "../../components/staff/common/SectionCard";
import ConfirmDialog from "../../components/staff/common/ConfirmDialog";
import { useStaffLivestreams } from "../../hooks/useLivestreams";
import {
  deleteStaffLivestream,
  endStaffLivestream,
  startStaffLivestream,
} from "../../services/livestreamService";
import { LivestreamStaffSession, LivestreamStatus } from "../../types/livestream";

function renderStatusChip(status: LivestreamStatus) {
  if (status === "LIVE") {
    return (
      <Chip
        size="small"
        label="LIVE"
        sx={{
          backgroundColor: "rgba(255, 103, 0, 0.18)",
          color: "#FF6700",
          border: "1px solid rgba(255, 103, 0, 0.45)",
          fontFamily: "var(--font-mono)",
          fontWeight: 900,
          fontSize: "0.7rem",
        }}
      />
    );
  }
  if (status === "SCHEDULED") {
    return (
      <Chip
        size="small"
        label="SCHEDULED"
        sx={{
          backgroundColor: "rgba(59, 130, 246, 0.12)",
          color: "#93C5FD",
          border: "1px solid rgba(59, 130, 246, 0.32)",
          fontFamily: "var(--font-mono)",
          fontWeight: 700,
          fontSize: "0.7rem",
        }}
      />
    );
  }
  return (
    <Chip
      size="small"
      label="ENDED"
      sx={{
        backgroundColor: "rgba(113, 113, 122, 0.14)",
        color: "#A1A1AA",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        fontFamily: "var(--font-mono)",
        fontWeight: 700,
        fontSize: "0.7rem",
      }}
    />
  );
}

const StaffLivestreamsPage = () => {
  const { sessions, loading, error, refetch } = useStaffLivestreams();
  const navigate = useNavigate();
  const location = useLocation();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmEndTarget, setConfirmEndTarget] = useState<LivestreamStaffSession | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<LivestreamStaffSession | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(
    (location.state as { toast?: string } | null)?.toast || null
  );

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.raceCategory || "").toLowerCase().includes(q) ||
        s.streamPath.toLowerCase().includes(q);
      const matchesStatus = !statusFilter || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [sessions, search, statusFilter]);

  const handleStart = async (session: LivestreamStaffSession) => {
    setActionError(null);
    setActionBusyId(session.id);
    try {
      await startStaffLivestream(session.id);
      setToastMessage(`"${session.title}" is now LIVE.`);
      await refetch();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(axiosErr?.response?.data?.message || axiosErr?.message || "Failed to start livestream.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmEnd = async () => {
    if (!confirmEndTarget) return;
    setActionError(null);
    setActionBusyId(confirmEndTarget.id);
    try {
      await endStaffLivestream(confirmEndTarget.id);
      setToastMessage(`"${confirmEndTarget.title}" ended.`);
      setConfirmEndTarget(null);
      await refetch();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(axiosErr?.response?.data?.message || axiosErr?.message || "Failed to end livestream.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setActionError(null);
    setActionBusyId(confirmDeleteTarget.id);
    try {
      await deleteStaffLivestream(confirmDeleteTarget.id);
      setToastMessage(`Deleted "${confirmDeleteTarget.title}".`);
      setConfirmDeleteTarget(null);
      await refetch();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(axiosErr?.response?.data?.message || axiosErr?.message || "Failed to delete livestream.");
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <StaffBreadcrumbs items={[{ label: "Staff", to: "/staff/dashboard" }, { label: "Livestreams" }]} />

      {/* Top Filter & Create Bar */}
      <SectionCard>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, flex: 1 }}>
            <TextField
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, or stream path..."
              sx={{ minWidth: 260, flex: 1, maxWidth: 380 }}
            />
            <TextField
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="">All Statuses</MenuItem>
              <MenuItem value="LIVE">LIVE</MenuItem>
              <MenuItem value="SCHEDULED">SCHEDULED</MenuItem>
              <MenuItem value="ENDED">ENDED</MenuItem>
            </TextField>
          </Box>

          <Box sx={{ display: "flex", gap: 1.5 }}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => void refetch()}
              sx={{ borderColor: "rgba(255,255,255,0.16)", color: "#E4E4E7", borderRadius: "8px" }}
            >
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate("/staff/livestream/add")}
              sx={{
                backgroundColor: "#FF6700",
                color: "#070709",
                fontWeight: 800,
                borderRadius: "8px",
                "&:hover": { backgroundColor: "#FF7D24" },
              }}
            >
              New Broadcast
            </Button>
          </Box>
        </Box>
      </SectionCard>

      {actionError && (
        <Alert
          severity="error"
          onClose={() => setActionError(null)}
          sx={{
            borderRadius: "12px",
            backgroundColor: "rgba(239, 68, 68, 0.10)",
            color: "#FCA5A5",
            border: "1px solid rgba(239, 68, 68, 0.28)",
          }}
        >
          {actionError}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress sx={{ color: "#FF6700" }} />
        </Box>
      ) : error ? (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => void refetch()} sx={{ color: "#FF6700", fontWeight: 700 }}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      ) : (
        <SectionCard title={`Race Broadcasts (${filtered.length})`}>
          {filtered.length === 0 ? (
            <Box sx={{ py: 6, textAlign: "center" }}>
              <Typography sx={{ color: "#A1A1AA", mb: 2 }}>
                No livestream sessions found.
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => navigate("/staff/livestream/add")}
                sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 800, borderRadius: "8px" }}
              >
                Create First Broadcast
              </Button>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: "#71717A", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                      BROADCAST
                    </TableCell>
                    <TableCell sx={{ color: "#71717A", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                      SOURCE / PATH
                    </TableCell>
                    <TableCell sx={{ color: "#71717A", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                      STATUS
                    </TableCell>
                    <TableCell sx={{ color: "#71717A", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                      VIEWERS / PEAK
                    </TableCell>
                    <TableCell align="right" sx={{ color: "#71717A", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                      ACTIONS
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.map((s) => (
                    <TableRow key={s.id} hover>
                      <TableCell>
                        <Typography sx={{ fontWeight: 700, color: "#F4F4F5", fontSize: "0.9rem" }}>
                          {s.title}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#71717A", fontFamily: "var(--font-mono)" }}>
                          {s.raceCategory || "General"}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "#E4E4E7" }}>
                          {s.sourceType}
                        </Typography>
                        <Typography variant="caption" sx={{ fontFamily: "var(--font-mono)", color: "#71717A" }}>
                          /{s.streamPath}
                        </Typography>
                      </TableCell>
                      <TableCell>{renderStatusChip(s.status)}</TableCell>
                      <TableCell className="tabular-nums" sx={{ fontFamily: "var(--font-mono)", color: "#E4E4E7" }}>
                        {s.currentViewers} / {s.peakViewers ?? 0}
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                          {s.status === "SCHEDULED" && (
                            <Tooltip title="Go Live">
                              <IconButton
                                size="small"
                                disabled={actionBusyId === s.id}
                                onClick={() => void handleStart(s)}
                                aria-label="Start broadcast"
                                sx={{ color: "#4ADE80" }}
                              >
                                <PlayArrowIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          {s.status === "LIVE" && (
                            <Tooltip title="End Broadcast">
                              <IconButton
                                size="small"
                                disabled={actionBusyId === s.id}
                                onClick={() => setConfirmEndTarget(s)}
                                aria-label="End broadcast"
                                sx={{ color: "#EF4444" }}
                              >
                                <StopIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          <Tooltip title="Open Control Room">
                            <IconButton
                              size="small"
                              onClick={() => navigate(`/staff/livestream/${s.id}/control`)}
                              aria-label="Open control room"
                              sx={{ color: "#FF6700" }}
                            >
                              <SettingsRemoteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Open Public Watch Page">
                            <IconButton
                              size="small"
                              onClick={() => navigate(`/live/${s.id}`)}
                              aria-label="Open public watch page"
                              sx={{ color: "#A1A1AA" }}
                            >
                              <OpenInNewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Edit Broadcast">
                            <IconButton
                              size="small"
                              onClick={() => navigate(`/staff/livestream/edit/${s.id}`)}
                              aria-label="Edit broadcast"
                              sx={{ color: "#A1A1AA" }}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {s.status !== "LIVE" && (
                            <Tooltip title="Delete Broadcast">
                              <IconButton
                                size="small"
                                onClick={() => setConfirmDeleteTarget(s)}
                                aria-label="Delete broadcast"
                                sx={{ color: "#A1A1AA", "&:hover": { color: "#EF4444" } }}
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </SectionCard>
      )}

      <ConfirmDialog
        open={Boolean(confirmEndTarget)}
        title={`End "${confirmEndTarget?.title || ""}"?`}
        description="Ending this broadcast stops the MediaMTX relay (if active) and closes live chat."
        confirmLabel="End Broadcast"
        cancelLabel="Keep Live"
        tone="danger"
        loading={actionBusyId !== null}
        onConfirm={() => void handleConfirmEnd()}
        onCancel={() => setConfirmEndTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteTarget)}
        title={`Delete "${confirmDeleteTarget?.title || ""}"?`}
        description="This permanently removes the broadcast and its chat history."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        tone="danger"
        loading={actionBusyId !== null}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteTarget(null)}
      />

      <Snackbar
        open={Boolean(toastMessage)}
        autoHideDuration={4000}
        onClose={() => setToastMessage(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" onClose={() => setToastMessage(null)} sx={{ borderRadius: "10px", fontWeight: 600 }}>
          {toastMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default StaffLivestreamsPage;
