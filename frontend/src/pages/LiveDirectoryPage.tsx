import { Alert, Box, Button, CircularProgress, Container, Grid, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import LiveTvIcon from "@mui/icons-material/LiveTv";
import { usePublicLivestreams } from "../hooks/useLivestreams";
import RaceSessionCard from "../components/livestream/RaceSessionCard";

const LiveDirectoryPage = () => {
  const { sessions, loading, error, refetch } = usePublicLivestreams();

  const liveSessions = sessions.filter((s) => s.status === "LIVE");
  const scheduledSessions = sessions.filter((s) => s.status === "SCHEDULED");

  return (
    <Box
      sx={{
        minHeight: "82vh",
        pb: 8,
        backgroundImage: "radial-gradient(ellipse at top, rgba(255, 103, 0, 0.10), transparent 55%)",
      }}
    >
      <Container maxWidth="lg" sx={{ pt: { xs: 2, md: 4 } }}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "flex-start", sm: "flex-end" },
            justifyContent: "space-between",
            gap: 2,
            mb: 4,
            pb: 2.5,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <Box>
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <LiveTvIcon sx={{ color: "#FF6700", fontSize: 20 }} />
              <Typography
                component="h1"
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 950,
                  fontSize: { xs: "1.75rem", md: "2.25rem" },
                  letterSpacing: "-0.02em",
                  color: "#F4F4F5",
                }}
              >
                Live Broadcasts
              </Typography>
            </Box>
            <Typography variant="body2" sx={{ color: "#A1A1AA" }}>
              Watch live racing events and join the real-time chat.
            </Typography>
          </Box>

          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon />}
            onClick={() => void refetch()}
            sx={{
              borderColor: "rgba(255, 255, 255, 0.16)",
              color: "#E4E4E7",
              fontSize: "0.8rem",
              fontWeight: 600,
              textTransform: "none",
              borderRadius: "8px",
              "&:hover": { borderColor: "#FF6700", color: "#FF6700" },
            }}
          >
            Refresh
          </Button>
        </Box>

        {loading && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
            <CircularProgress sx={{ color: "#FF6700" }} />
          </Box>
        )}

        {!loading && error && (
          <Alert
            severity="error"
            sx={{
              borderRadius: "12px",
              backgroundColor: "rgba(239, 68, 68, 0.10)",
              color: "#FCA5A5",
              border: "1px solid rgba(239, 68, 68, 0.28)",
            }}
            action={
              <Button size="small" onClick={() => void refetch()} sx={{ color: "#FF6700", fontWeight: 700 }}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {!loading && !error && sessions.length === 0 && (
          <Box
            sx={{
              py: 10,
              px: 3,
              textAlign: "center",
              borderRadius: "16px",
              backgroundColor: "#0F0F14",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <LiveTvIcon sx={{ fontSize: 48, color: "#A1A1AA", mb: 1.5 }} />
            <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.2rem", mb: 0.75 }}>
              No Live Streams Right Now
            </Typography>
            <Typography variant="body2" sx={{ color: "#A1A1AA" }}>
              Check back soon for upcoming races and watch parties.
            </Typography>
          </Box>
        )}

        {!loading && !error && liveSessions.length > 0 && (
          <Box sx={{ mb: 5 }}>
            <Typography
              sx={{
                fontFamily: "var(--font-display)",
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "#FF6700",
                mb: 2,
              }}
            >
              ● Live Now ({liveSessions.length})
            </Typography>
            <Grid container spacing={3}>
              {liveSessions.map((session) => (
                <Grid key={session.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <RaceSessionCard session={session} />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {!loading && !error && scheduledSessions.length > 0 && (
          <Box>
            <Typography
              sx={{
                fontFamily: "var(--font-display)",
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "#E4E4E7",
                mb: 2,
              }}
            >
              Upcoming ({scheduledSessions.length})
            </Typography>
            <Grid container spacing={3}>
              {scheduledSessions.map((session) => (
                <Grid key={session.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <RaceSessionCard session={session} />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}
      </Container>
    </Box>
  );
};

export default LiveDirectoryPage;
