import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Grid,
  Paper,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context";
import { usePublicLivestreamDetail } from "../hooks/useLivestreams";
import { useLiveRoomSocket } from "../hooks/useLiveRoomSocket";
import HlsRacePlayer from "../components/livestream/HlsRacePlayer";
import LiveChatPanel from "../components/livestream/LiveChatPanel";

const LiveWatchPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isLogin } = useAuth();

  const sessionId = id ? Number(id) : null;
  const { session, loading, error, refetch } = usePublicLivestreamDetail(sessionId);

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

  if (loading) {
    return (
      <Box sx={{ minHeight: "72vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress sx={{ color: "#FF6700" }} />
      </Box>
    );
  }

  if (error || !session) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Alert
          severity="error"
          sx={{
            mb: 2,
            borderRadius: "12px",
            backgroundColor: "rgba(239, 68, 68, 0.10)",
            color: "#FCA5A5",
            border: "1px solid rgba(239, 68, 68, 0.28)",
          }}
        >
          {error || "Livestream session not found."}
        </Alert>
        <Box sx={{ display: "flex", gap: 1.5 }}>
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/live")}
            sx={{ borderColor: "rgba(255,255,255,0.18)", color: "#F4F4F5", borderRadius: "8px" }}
          >
            Back to Live Directory
          </Button>
          <Button
            variant="contained"
            onClick={() => void refetch()}
            sx={{ backgroundColor: "#FF6700", color: "#070709", fontWeight: 800, borderRadius: "8px" }}
          >
            Retry
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Box sx={{ minHeight: "86vh", pb: 6 }}>
      <Container maxWidth="xl" sx={{ pt: { xs: 1.5, md: 3 } }}>
        {/* Back Navigation */}
        <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
          <Button
            size="small"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/live")}
            sx={{
              color: "#A1A1AA",
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              "&:hover": { color: "#FF6700" },
            }}
          >
            All Broadcasts
          </Button>
        </Box>

        <Grid container spacing={2.5} alignItems="stretch">
          {/* Player + Broadcast Info */}
          <Grid size={{ xs: 12, lg: 8.5 }}>
            <HlsRacePlayer
              title={session.title}
              status={status}
              playbackUrl={playbackUrl}
              thumbnailUrl={session.thumbnailUrl}
              scheduledAt={session.scheduledAt}
              viewerCount={viewerCount}
            />

            <Paper
              elevation={0}
              sx={{
                mt: 2,
                p: { xs: 2, md: 2.75 },
                borderRadius: "14px",
                backgroundColor: "#0F0F14",
                border: "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
                {session.raceCategory && (
                  <Chip
                    size="small"
                    label={session.raceCategory}
                    sx={{
                      backgroundColor: "rgba(255, 103, 0, 0.14)",
                      color: "#FF6700",
                      border: "1px solid rgba(255, 103, 0, 0.35)",
                      fontFamily: "var(--font-mono)",
                      fontWeight: 700,
                      fontSize: "0.7rem",
                    }}
                  />
                )}
                <Chip
                  size="small"
                  label="TORQUEX PADDOCK STREAM"
                  sx={{
                    backgroundColor: "rgba(255, 255, 255, 0.05)",
                    color: "#A1A1AA",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.68rem",
                  }}
                />
              </Box>

              <Typography
                component="h1"
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  fontSize: { xs: "1.3rem", md: "1.7rem" },
                  color: "#F4F4F5",
                  mb: 1,
                }}
              >
                {session.title}
              </Typography>

              {session.description && (
                <Typography variant="body2" sx={{ color: "#A1A1AA", lineHeight: 1.6 }}>
                  {session.description}
                </Typography>
              )}
            </Paper>
          </Grid>

          {/* Live Chat (Pure Viewer UI — Staff moderation lives 100% in Staff Portal) */}
          <Grid size={{ xs: 12, lg: 3.5 }}>
            <LiveChatPanel
              messages={messages}
              pinnedMessage={pinnedMessage}
              status={status}
              connected={connected}
              isLogin={isLogin}
              chatError={chatError}
              onClearError={clearChatError}
              onSendMessage={sendMessage}
            />
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};

export default LiveWatchPage;
