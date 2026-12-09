import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Snackbar,
  Typography,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import StaffBreadcrumbs from "../../components/staff/common/StaffBreadcrumbs";
import SectionCard from "../../components/staff/common/SectionCard";
import ConfirmDialog from "../../components/staff/common/ConfirmDialog";
import HlsRacePlayer from "../../components/livestream/HlsRacePlayer";
import LiveChatPanel from "../../components/livestream/LiveChatPanel";
import { useAuth } from "../../context";
import { useLiveRoomSocket } from "../../hooks/useLiveRoomSocket";
import {
  banLivestreamUser,
  deleteLivestreamMessage,
  endStaffLivestream,
  getLivestreamBans,
  getLivestreamRelayStatus,
  getStaffLivestreamById,
  startStaffLivestream,
  switchStaffLivestreamSource,
  togglePinLivestreamMessage,
  unbanLivestreamUser,
} from "../../services/livestreamService";
import {
  LiveChatMessage,
  LivestreamBan,
  LivestreamStaffSession,
  RelayStatus,
} from "../../types/livestream";

const StaffLivestreamControlPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLogin } = useAuth();

  const sessionId = Number(id);

  const [session, setSession] = useState<LivestreamStaffSession | null>(null);
  const [bans, setBans] = useState<LivestreamBan[]>([]);
  const [relayStatus, setRelayStatus] = useState<RelayStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [banTarget, setBanTarget] = useState<LiveChatMessage | null>(null);
  const [toast, setToast] = useState<string | null>(
    (location.state as { toast?: string } | null)?.toast || null
  );

  const loadAll = useCallback(async () => {
    if (!Number.isFinite(sessionId)) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, banList, relay] = await Promise.all([
        getStaffLivestreamById(sessionId),
        getLivestreamBans(sessionId),
        getLivestreamRelayStatus(sessionId),
      ]);
      setSession(detail);
      setBans(banList);
      setRelayStatus(relay);
    } catch (err: unknown) {
      const errObj = err as { message?: string };
      setError(errObj?.message || "Failed to load livestream control room.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshRelayStatus = async () => {
    if (!Number.isFinite(sessionId)) return;
    try {
      const relay = await getLivestreamRelayStatus(sessionId);
      setRelayStatus(relay);
    } catch {
      // Ignore transient poll error
    }
  };

  const {
    messages,
    pinnedMessage,
    viewerCount,
    status,
    playbackUrl,
    connected,
    chatError,
    clearChatError,
    sendMessage,
  } = useLiveRoomSocket({ session, isLogin });

  const handleGoLive = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const updated = await startStaffLivestream(sessionId);
      setSession(updated);
      setToast("Broadcast is now LIVE!");
      window.setTimeout(() => void refreshRelayStatus(), 2500);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(axiosErr?.response?.data?.message || axiosErr?.message || "Failed to start broadcast.");
    } finally {
      setBusy(false);
    }
  };

  const handleEnd = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const updated = await endStaffLivestream(sessionId);
      setSession(updated);
      setConfirmEndOpen(false);
      setToast("Broadcast ended.");
      await refreshRelayStatus();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(axiosErr?.response?.data?.message || axiosErr?.message || "Failed to end broadcast.");
    } finally {
      setBusy(false);
    }
  };

  const handlePin = async (messageId: number) => {
    await togglePinLivestreamMessage(sessionId, messageId);
  };

  const handleDelete = async (messageId: number) => {
    await deleteLivestreamMessage(sessionId, messageId);
  };

  const handleConfirmBan = async () => {
    if (!banTarget) return;
    setBusy(true);
    try {
      await banLivestreamUser(sessionId, {
        userId: banTarget.userId,
        reason: "Moderator action in Control Room",
      });
      setBanTarget(null);
      setBans(await getLivestreamBans(sessionId));
      setToast(`Banned ${banTarget.senderName} from live chat.`);
    } finally {
      setBusy(false);
    }
  };

  const handleUnban = async (userId: number) => {
    await unbanLivestreamUser(sessionId, userId);
    setBans(await getLivestreamBans(sessionId));
    setToast("User unbanned.");
  };

  const handleSwitchBackupSource = async (index: number, label: string) => {
    setBusy(true);
    setActionError(null);
    try {
      const updated = await switchStaffLivestreamSource(sessionId, index);
      setSession(updated);
      setToast(`Switched active video source to "${label}".`);
      window.setTimeout(() => void refreshRelayStatus(), 2500);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setActionError(
        axiosErr?.response?.data?.message || axiosErr?.message || "Failed to switch video source."
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress sx={{ color: "#FF6700" }} />
      </Box>
    );
  }

  if (error || !session) {
    return (
      <Box>
        <StaffBreadcrumbs
          items={[{ label: "Livestreams", to: "/staff/livestream" }, { label: "Control Room" }]}
        />
        <Alert severity="error" sx={{ mb: 2 }}>
          {error || "Livestream session not found."}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <StaffBreadcrumbs
        items={[
          { label: "Livestreams", to: "/staff/livestream" },
          { label: `Control Room : ${session.title}` },
        ]}
      />

      {/* Top Control Header */}
      <SectionCard>
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
          <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <Chip
                size="small"
                label={status}
                sx={{
                  backgroundColor: status === "LIVE" ? "#FF6700" : "rgba(255,255,255,0.08)",
                  color: status === "LIVE" ? "#070709" : "#F4F4F5",
                  fontFamily: "var(--font-mono)",
                  fontWeight: 900,
                }}
              />
              <Typography sx={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", color: "#A1A1AA" }}>
                {session.sourceType} • /{session.streamPath}
              </Typography>
            </Box>
            <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: "1.25rem", color: "#F4F4F5" }}>
              {session.title}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 1.25, flexWrap: "wrap" }}>
            {status === "SCHEDULED" && (
              <Button
                variant="contained"
                startIcon={<PlayArrowIcon />}
                disabled={busy}
                onClick={() => void handleGoLive()}
                sx={{
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  fontWeight: 900,
                  borderRadius: "8px",
                  "&:hover": { backgroundColor: "#FF7D24" },
                }}
              >
                {busy ? "Starting..." : "Go Live"}
              </Button>
            )}
            {status === "LIVE" && (
              <Button
                variant="contained"
                color="error"
                startIcon={<StopIcon />}
                disabled={busy}
                onClick={() => setConfirmEndOpen(true)}
                sx={{ fontWeight: 800, borderRadius: "8px" }}
              >
                End Broadcast
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<EditOutlinedIcon />}
              onClick={() => navigate(`/staff/livestream/edit/${session.id}`)}
              sx={{ borderColor: "rgba(255,255,255,0.16)", color: "#F4F4F5", borderRadius: "8px" }}
            >
              Edit Source
            </Button>
            <Button
              variant="outlined"
              startIcon={<OpenInNewIcon />}
              onClick={() => navigate(`/live/${session.id}`)}
              sx={{ borderColor: "rgba(255, 103, 0, 0.45)", color: "#FF6700", borderRadius: "8px" }}
            >
              Public Watch Page
            </Button>
          </Box>
        </Box>
      </SectionCard>

      {actionError && (
        <Alert severity="error" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 7 }} sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
          <HlsRacePlayer
            title={session.title}
            status={status}
            playbackUrl={playbackUrl}
            thumbnailUrl={session.thumbnailUrl}
            scheduledAt={session.scheduledAt}
            viewerCount={viewerCount}
          />

          {/* Relay Telemetry & Staff-only Source Failover */}
          <SectionCard title="Video Source & MediaMTX Telemetry">
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
              <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", fontFamily: "var(--font-mono)", fontSize: "0.78rem" }}>
                <Box>
                  <Typography variant="caption" sx={{ color: "#71717A", display: "block" }}>
                    RELAY READY
                  </Typography>
                  <Typography sx={{ color: relayStatus?.ready ? "#4ADE80" : "#FACC15", fontWeight: 700 }}>
                    {relayStatus?.ready ? "READY (ONLINE)" : "STANDBY / WAITING"}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: "#71717A", display: "block" }}>
                    PUBLIC STREAM URL (SINGLE SERVER)
                  </Typography>
                  <Typography sx={{ color: "#E4E4E7", wordBreak: "break-all" }}>
                    {playbackUrl || "Not assigned"}
                  </Typography>
                </Box>
                {session.sourceIngestUrl && (
                  <Box>
                    <Typography variant="caption" sx={{ color: "#71717A", display: "block" }}>
                      ACTIVE INGEST SOURCE (STAFF ONLY)
                    </Typography>
                    <Typography sx={{ color: "#A1A1AA", wordBreak: "break-all" }}>
                      {session.sourceIngestUrl}
                    </Typography>
                  </Box>
                )}
              </Box>

              <Button
                size="small"
                startIcon={<RefreshIcon />}
                onClick={() => void refreshRelayStatus()}
                sx={{ color: "#FF6700", fontFamily: "var(--font-mono)" }}
              >
                Check Relay
              </Button>
            </Box>

            {session.backupSources && session.backupSources.length > 0 && (
              <Box sx={{ mt: 2.5, pt: 2, borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
                <Typography
                  sx={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    color: "#A1A1AA",
                    mb: 1.25,
                  }}
                >
                  BACKUP VIDEO SOURCES (STAFF ONLY — HOT FAILOVER)
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {session.backupSources.map((src, idx) => {
                    const isCurrent =
                      session.sourceType === "RELAY_HLS"
                        ? session.sourceIngestUrl === src.url
                        : playbackUrl === src.url;
                    return (
                      <Box
                        key={`${src.label}-${idx}`}
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 1.5,
                          p: 1.25,
                          borderRadius: "8px",
                          backgroundColor: "#16161D",
                          border: isCurrent
                            ? "1px solid rgba(255, 103, 0, 0.45)"
                            : "1px solid rgba(255, 255, 255, 0.08)",
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: "0.84rem", color: "#F4F4F5" }}>
                            {src.label} {isCurrent ? "• ACTIVE" : ""}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#71717A",
                              fontFamily: "var(--font-mono)",
                              display: "block",
                              wordBreak: "break-all",
                            }}
                          >
                            {src.url}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant={isCurrent ? "outlined" : "contained"}
                          disabled={busy || isCurrent}
                          startIcon={<SwapHorizIcon />}
                          onClick={() => void handleSwitchBackupSource(idx, src.label)}
                          sx={{
                            flexShrink: 0,
                            borderRadius: "8px",
                            fontWeight: 700,
                            ...(isCurrent
                              ? { borderColor: "rgba(255, 103, 0, 0.45)", color: "#FF6700" }
                              : {
                                  backgroundColor: "#FF6700",
                                  color: "#070709",
                                  "&:hover": { backgroundColor: "#FF7D24" },
                                }),
                          }}
                        >
                          {isCurrent ? "Active" : "Switch Source"}
                        </Button>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}
          </SectionCard>

          {/* Banned Users */}
          <SectionCard title={`Banned Users (${bans.length})`}>
            {bans.length === 0 ? (
              <Typography variant="body2" sx={{ color: "#71717A" }}>
                No banned users in this livestream session.
              </Typography>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {bans.map((b) => (
                  <Box
                    key={b.id}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      p: 1.25,
                      borderRadius: "8px",
                      backgroundColor: "#16161D",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: "0.86rem", color: "#F4F4F5" }}>
                        {b.userName} ({b.userEmail})
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#A1A1AA" }}>
                        Banned by {b.bannedByName} {b.reason ? `• ${b.reason}` : ""}
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => void handleUnban(b.userId)}
                      sx={{ borderColor: "rgba(255,255,255,0.16)", color: "#F4F4F5" }}
                    >
                      Unban
                    </Button>
                  </Box>
                ))}
              </Box>
            )}
          </SectionCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <LiveChatPanel
            messages={messages}
            pinnedMessage={pinnedMessage}
            status={status}
            connected={connected}
            isLogin={isLogin}
            canModerate
            chatError={chatError}
            onClearError={clearChatError}
            onSendMessage={sendMessage}
            onPinMessage={(msgId) => void handlePin(msgId)}
            onDeleteMessage={(msgId) => void handleDelete(msgId)}
            onBanUser={setBanTarget}
          />
        </Grid>
      </Grid>

      <ConfirmDialog
        open={confirmEndOpen}
        title={`End "${session.title}"?`}
        description="Stopping the broadcast terminates any active MediaMTX relay and closes live chat."
        confirmLabel="End Broadcast"
        cancelLabel="Cancel"
        tone="danger"
        loading={busy}
        onConfirm={() => void handleEnd()}
        onCancel={() => setConfirmEndOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(banTarget)}
        title={`Ban ${banTarget?.senderName || "user"}?`}
        description="This user will be blocked from posting messages in this livestream."
        confirmLabel="Ban User"
        cancelLabel="Cancel"
        tone="danger"
        loading={busy}
        onConfirm={() => void handleConfirmBan()}
        onCancel={() => setBanTarget(null)}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert severity="success" onClose={() => setToast(null)} sx={{ borderRadius: "10px", fontWeight: 600 }}>
          {toast}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default StaffLivestreamControlPage;
