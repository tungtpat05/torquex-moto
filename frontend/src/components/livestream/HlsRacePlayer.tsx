import { useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import TuneIcon from "@mui/icons-material/Tune";
import RefreshIcon from "@mui/icons-material/Refresh";
import SportsMotorsportsIcon from "@mui/icons-material/SportsMotorsports";
import { useHlsPlayer } from "../../hooks/useHlsPlayer";
import { LivestreamStatus } from "../../types/livestream";

interface HlsRacePlayerProps {
  title: string;
  status: LivestreamStatus;
  playbackUrl?: string | null;
  thumbnailUrl?: string | null;
  scheduledAt?: string | null;
  viewerCount?: number;
}

const HlsRacePlayer = ({
  title,
  status,
  playbackUrl,
  thumbnailUrl,
  scheduledAt,
  viewerCount = 0,
}: HlsRacePlayerProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [qualityAnchor, setQualityAnchor] = useState<HTMLElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isLive = status === "LIVE";

  const {
    levels,
    currentLevel,
    activeLevelHeight,
    isPlaying,
    isMuted,
    isBuffering,
    isLiveContent,
    behindLiveSeconds,
    error,
    togglePlay,
    toggleMute,
    unmute,
    setQualityLevel,
    jumpToLiveEdge,
    retryLoad,
  } = useHlsPlayer({
    videoRef,
    streamUrl: playbackUrl,
    enabled: isLive && Boolean(playbackUrl),
  });

  const handleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const activeQualityLabel =
    currentLevel === -1
      ? activeLevelHeight
        ? `Auto (${activeLevelHeight}p)`
        : "Auto"
      : levels.find((l) => l.index === currentLevel)?.label || "Manual";

  return (
    <Box
      ref={containerRef}
      sx={{
        position: "relative",
        width: "100%",
        aspectRatio: "16 / 9",
        backgroundColor: "#070709",
        borderRadius: "14px",
        overflow: "hidden",
        border: isLive
          ? "1px solid rgba(255, 103, 0, 0.38)"
          : "1px solid rgba(255, 255, 255, 0.10)",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.7)",
        "&:hover .player-controls": { opacity: 1 },
      }}
    >
      {/* Top Telemetry Overlay */}
      <Box
        sx={{
          position: "absolute",
          top: 12,
          left: 12,
          right: 12,
          zIndex: 4,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {isLive ? (
            <Chip
              size="small"
              label={
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                  <Box
                    component="span"
                    className="animate-pulse-subtle"
                    sx={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: "#FFFFFF" }}
                  />
                  LIVE
                </Box>
              }
              sx={{
                backgroundColor: "#FF6700",
                color: "#070709",
                fontFamily: "var(--font-mono)",
                fontWeight: 900,
                fontSize: "0.7rem",
                letterSpacing: "0.08em",
                height: 24,
              }}
            />
          ) : (
            <Chip
              size="small"
              label={status === "SCHEDULED" ? "Upcoming" : "Ended"}
              sx={{
                backgroundColor: "rgba(15, 15, 20, 0.85)",
                color: "#E4E4E7",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                fontFamily: "var(--font-mono)",
                fontWeight: 700,
                fontSize: "0.7rem",
                height: 24,
              }}
            />
          )}

          {isLive && (
            <Box
              className="tabular-nums"
              sx={{
                px: 1.25,
                py: 0.35,
                borderRadius: "6px",
                backgroundColor: "rgba(7, 7, 9, 0.78)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                fontFamily: "var(--font-mono)",
                fontSize: "0.72rem",
                color: "#F4F4F5",
              }}
            >
              {viewerCount.toLocaleString()} watching
            </Box>
          )}
        </Box>
      </Box>

      {/* Video Element or Standby / Ended Slate */}
      {isLive && playbackUrl ? (
        <>
          <Box
            component="video"
            ref={videoRef}
            onClick={togglePlay}
            playsInline
            muted
            autoPlay
            sx={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              backgroundColor: "#000000",
              display: "block",
              cursor: "pointer",
            }}
          />

          {/* Compact Unmute CTA at top-right so lower-third graphics stay clear */}
          {isMuted && !error && (
            <Button
              size="small"
              startIcon={<VolumeOffIcon sx={{ fontSize: "16px !important" }} />}
              onClick={unmute}
              sx={{
                position: "absolute",
                top: 12,
                right: 12,
                zIndex: 5,
                backgroundColor: "rgba(7, 7, 9, 0.82)",
                backdropFilter: "blur(6px)",
                color: "#F4F4F5",
                border: "1px solid rgba(255, 103, 0, 0.55)",
                fontFamily: "var(--font-mono)",
                fontSize: "0.72rem",
                fontWeight: 700,
                textTransform: "none",
                borderRadius: "999px",
                px: 1.5,
                py: 0.45,
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
                "&:hover": {
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  borderColor: "#FF6700",
                },
              }}
            >
              Unmute
            </Button>
          )}

          {/* Buffering Spinner */}
          {isBuffering && !error && (
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(7, 7, 9, 0.35)",
                pointerEvents: "none",
                zIndex: 3,
              }}
            >
              <CircularProgress size={42} sx={{ color: "#FF6700" }} />
            </Box>
          )}

          {/* Playback Error Recovery Slate */}
          {error && (
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                zIndex: 6,
                backgroundColor: "rgba(7, 7, 9, 0.90)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                p: 3,
                textAlign: "center",
                gap: 1.5,
              }}
            >
              <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, color: "#FCA5A5" }}>
                Stream Unavailable
              </Typography>
              <Typography variant="body2" sx={{ color: "#A1A1AA", maxWidth: 440 }}>
                {error}
              </Typography>
              <Button
                variant="contained"
                startIcon={<RefreshIcon />}
                onClick={retryLoad}
                sx={{
                  backgroundColor: "#FF6700",
                  color: "#070709",
                  fontWeight: 800,
                  borderRadius: "8px",
                }}
              >
                Retry
              </Button>
            </Box>
          )}

          {/* Custom Controls Bar */}
          <Box
            className="player-controls"
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 5,
              px: 1.5,
              py: 1,
              background: "linear-gradient(180deg, transparent 0%, rgba(7, 7, 9, 0.92) 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
              opacity: isPlaying ? 0.85 : 1,
              transition: "opacity 0.2s ease",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
              <IconButton
                size="small"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause stream" : "Play stream"}
                sx={{ color: "#F4F4F5", "&:hover": { color: "#FF6700" } }}
              >
                {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
              </IconButton>

              <IconButton
                size="small"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
                sx={{
                  color: isMuted ? "#FF6700" : "#F4F4F5",
                  "&:hover": { color: "#FF6700" },
                }}
              >
                {isMuted ? <VolumeOffIcon /> : <VolumeUpIcon />}
              </IconButton>

              {isLiveContent ? (
                behindLiveSeconds > 4 ? (
                  <Tooltip title="Jump back to live">
                    <Button
                      size="small"
                      onClick={jumpToLiveEdge}
                      sx={{
                        minWidth: "auto",
                        px: 1,
                        py: 0.25,
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "none",
                        color: "#FACC15",
                        "&:hover": { backgroundColor: "rgba(250, 204, 21, 0.12)" },
                      }}
                    >
                      {`Go Live (-${behindLiveSeconds}s)`}
                    </Button>
                  </Tooltip>
                ) : (
                  <Typography
                    sx={{
                      px: 1,
                      fontFamily: "var(--font-mono)",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: "#E4E4E7",
                    }}
                  >
                    ● Live
                  </Typography>
                )
              ) : (
                <Typography
                  sx={{
                    px: 1,
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: "#A1A1AA",
                  }}
                >
                  ● Replay
                </Typography>
              )}
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              {levels.length > 0 && (
                <>
                  <Tooltip title="Quality">
                    <Button
                      size="small"
                      startIcon={<TuneIcon sx={{ fontSize: "15px !important" }} />}
                      onClick={(e) => setQualityAnchor(e.currentTarget)}
                      sx={{
                        color: "#F4F4F5",
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.7rem",
                        textTransform: "none",
                        "&:hover": { color: "#FF6700" },
                      }}
                    >
                      {activeQualityLabel}
                    </Button>
                  </Tooltip>
                  <Menu
                    anchorEl={qualityAnchor}
                    open={Boolean(qualityAnchor)}
                    onClose={() => setQualityAnchor(null)}
                    PaperProps={{
                      sx: {
                        backgroundColor: "#0F0F14",
                        color: "#F4F4F5",
                        border: "1px solid rgba(255, 255, 255, 0.14)",
                      },
                    }}
                  >
                    <MenuItem
                      selected={currentLevel === -1}
                      onClick={() => {
                        setQualityLevel(-1);
                        setQualityAnchor(null);
                      }}
                      sx={{ fontSize: "0.82rem", fontFamily: "var(--font-mono)" }}
                    >
                      Auto
                    </MenuItem>
                    {levels.map((lvl) => (
                      <MenuItem
                        key={lvl.index}
                        selected={currentLevel === lvl.index}
                        onClick={() => {
                          setQualityLevel(lvl.index);
                          setQualityAnchor(null);
                        }}
                        sx={{ fontSize: "0.82rem", fontFamily: "var(--font-mono)" }}
                      >
                        {lvl.label}
                      </MenuItem>
                    ))}
                  </Menu>
                </>
              )}

              <IconButton
                size="small"
                onClick={() => void handleFullscreen()}
                aria-label="Toggle fullscreen"
                sx={{ color: "#F4F4F5", "&:hover": { color: "#FF6700" } }}
              >
                {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </IconButton>
            </Box>
          </Box>
        </>
      ) : (
        <Box
          sx={{
            width: "100%",
            height: "100%",
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            p: 3,
            backgroundImage: thumbnailUrl
              ? `linear-gradient(rgba(7,7,9,0.75), rgba(7,7,9,0.9)), url(${thumbnailUrl})`
              : "radial-gradient(circle at center, rgba(255,103,0,0.12), #070709 70%)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <SportsMotorsportsIcon sx={{ fontSize: 48, color: "#FF6700", mb: 1.5 }} />
          <Typography
            sx={{
              fontFamily: "var(--font-display)",
              fontWeight: 900,
              fontSize: { xs: "1.2rem", md: "1.5rem" },
              color: "#F4F4F5",
              mb: 0.75,
            }}
          >
            {status === "SCHEDULED"
              ? "Broadcast Standby"
              : status === "ENDED"
                ? "Broadcast Ended"
                : "Stream Offline"}
          </Typography>
          <Typography variant="body2" sx={{ color: "#A1A1AA", maxWidth: 460 }}>
            {status === "SCHEDULED"
              ? scheduledAt
                ? `Starts ${new Date(scheduledAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.`
                : "Broadcast will start soon."
              : `"${title}" has ended.`}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default HlsRacePlayer;
