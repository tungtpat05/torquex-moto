import { Box, Card, CardActionArea, Chip, Typography } from "@mui/material";
import SportsMotorsportsIcon from "@mui/icons-material/SportsMotorsports";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { useNavigate } from "react-router-dom";
import { LivestreamPublicSession } from "../../types/livestream";

interface RaceSessionCardProps {
  session: LivestreamPublicSession;
}

const RaceSessionCard = ({ session }: RaceSessionCardProps) => {
  const navigate = useNavigate();
  const isLive = session.status === "LIVE";

  return (
    <Card
      elevation={0}
      sx={{
        backgroundColor: "#0F0F14",
        border: isLive
          ? "1px solid rgba(255, 103, 0, 0.42)"
          : "1px solid rgba(255, 255, 255, 0.10)",
        borderRadius: "14px",
        overflow: "hidden",
        transition: "transform 0.2s ease, border-color 0.2s ease",
        "&:hover": {
          transform: "translateY(-3px)",
          borderColor: "#FF6700",
        },
      }}
    >
      <CardActionArea onClick={() => navigate(`/live/${session.id}`)} sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        <Box
          sx={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            backgroundColor: "#16161D",
            overflow: "hidden",
          }}
        >
          {session.thumbnailUrl ? (
            <Box
              component="img"
              src={session.thumbnailUrl}
              alt={session.title}
              sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <Box
              sx={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundImage: "radial-gradient(circle at center, rgba(255,103,0,0.14), #16161D 70%)",
              }}
            >
              <SportsMotorsportsIcon sx={{ fontSize: 48, color: "#FF6700" }} />
            </Box>
          )}

          <Box sx={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 0.75 }}>
            <Chip
              size="small"
              label={
                isLive ? "LIVE" : session.status === "SCHEDULED" ? "Upcoming" : "Ended"
              }
              sx={{
                backgroundColor: isLive ? "#FF6700" : "rgba(7, 7, 9, 0.85)",
                color: isLive ? "#070709" : "#E4E4E7",
                fontFamily: "var(--font-mono)",
                fontWeight: 800,
                fontSize: "0.7rem",
                height: 22,
              }}
            />
            {session.raceCategory && (
              <Chip
                size="small"
                label={session.raceCategory}
                sx={{
                  backgroundColor: "rgba(7, 7, 9, 0.85)",
                  color: "#F4F4F5",
                  border: "1px solid rgba(255, 255, 255, 0.14)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.68rem",
                  height: 22,
                }}
              />
            )}
          </Box>
        </Box>

        <Box sx={{ p: 2.25, flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 1.5 }}>
          <Box>
            <Typography
              sx={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: "1.08rem",
                color: "#F4F4F5",
                lineHeight: 1.3,
                mb: 0.75,
              }}
            >
              {session.title}
            </Typography>
            {session.description && (
              <Typography
                variant="body2"
                sx={{
                  color: "#A1A1AA",
                  fontSize: "0.84rem",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {session.description}
              </Typography>
            )}
          </Box>

          <Box
            className="tabular-nums"
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              pt: 1.25,
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              color: "#A1A1AA",
            }}
          >
            {isLive ? (
              <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, color: "#FF6700" }}>
                <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
                <span>{session.currentViewers.toLocaleString()} watching</span>
              </Box>
            ) : (
              <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6 }}>
                <ScheduleIcon sx={{ fontSize: 15 }} />
                <span>
                  {session.scheduledAt
                    ? new Date(session.scheduledAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "Upcoming broadcast"}
                </span>
              </Box>
            )}
          </Box>
        </Box>
      </CardActionArea>
    </Card>
  );
};

export default RaceSessionCard;
