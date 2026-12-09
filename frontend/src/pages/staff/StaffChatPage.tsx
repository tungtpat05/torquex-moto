import { Box, Chip, Grid, IconButton, Tooltip, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import StaffBreadcrumbs from "../../components/staff/common/StaffBreadcrumbs";
import ConversationQueueList from "../../components/staff/chat/ConversationQueueList";
import StaffChatThread from "../../components/staff/chat/StaffChatThread";
import CustomerContextPanel from "../../components/staff/chat/CustomerContextPanel";
import { useAuth } from "../../context";
import { useStaffChatInbox } from "../../hooks/useStaffChatInbox";

const StaffChatPage = () => {
  const { isLogin, user } = useAuth();
  const inbox = useStaffChatInbox({
    enabled: isLogin,
    currentUserId: user?.id ?? null,
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "calc(100dvh - 48px)" } }}>
      {/* Header & Breadcrumbs */}
      <Box
        sx={{
          display: "flex",
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 2,
          flexShrink: 0,
        }}
      >
        <Box>
          <StaffBreadcrumbs
            items={[
              { label: "Dashboard", to: "/staff/dashboard" },
              { label: "Support Chat" },
            ]}
          />
          <Typography
            variant="h4"
            sx={{
              fontFamily: "var(--font-display)",
              fontWeight: 900,
              fontSize: { xs: "1.45rem", md: "1.75rem" },
              color: "#FFFFFF",
              letterSpacing: "-0.02em",
            }}
          >
            Customer Support Desk
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Chip
            size="small"
            label={inbox.connected ? "STOMP Live" : "Reconnecting..."}
            sx={{
              fontFamily: "var(--font-mono)",
              fontSize: "0.7rem",
              fontWeight: 700,
              backgroundColor: inbox.connected
                ? "rgba(34, 197, 94, 0.12)"
                : "rgba(250, 204, 21, 0.12)",
              color: inbox.connected ? "#4ADE80" : "#FACC15",
              border: inbox.connected
                ? "1px solid rgba(34, 197, 94, 0.30)"
                : "1px solid rgba(250, 204, 21, 0.30)",
            }}
          />
          <Tooltip title="Refresh queues">
            <IconButton
              size="small"
              aria-label="Refresh chat queues"
              onClick={inbox.refreshInbox}
              sx={{
                color: "#A1A1AA",
                border: "1px solid rgba(255, 255, 255, 0.14)",
                borderRadius: "8px",
                "&:hover": { color: "#FF6700", borderColor: "#FF6700" },
              }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* 3-Column Support Workspace */}
      <Grid
        container
        spacing={2}
        sx={{
          flex: 1,
          minHeight: { xs: 620, md: 0 },
        }}
      >
        <Grid size={{ xs: 12, md: 4, lg: 3.5 }} sx={{ height: { xs: 360, md: "100%" } }}>
          <ConversationQueueList
            activeTab={inbox.activeTab}
            onTabChange={inbox.setActiveTab}
            conversations={inbox.conversations}
            summary={inbox.summary}
            selectedId={inbox.selectedConversation?.id}
            loading={inbox.loadingList}
            onSelect={(conv) => void inbox.selectConversation(conv)}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 8, lg: 5.5 }} sx={{ height: { xs: 540, md: "100%" } }}>
          <StaffChatThread
            conversation={inbox.selectedConversation}
            messages={inbox.messages}
            currentUserId={user?.id}
            assignableStaff={inbox.assignableStaff}
            loadingMessages={inbox.loadingMessages}
            hasOlderMessages={inbox.hasOlderMessages}
            loadingOlder={inbox.loadingOlder}
            actionBusy={inbox.actionBusy}
            uploadingImage={inbox.uploadingImage}
            error={inbox.error}
            onClearError={inbox.clearError}
            onLoadOlder={() => void inbox.loadOlderMessages()}
            onClaim={() => void inbox.claimSelected()}
            onTransfer={inbox.transferSelected}
            onClose={inbox.closeSelected}
            onSendText={inbox.sendTextMessage}
            onSendImage={inbox.sendImageFile}
            onSendProductCard={inbox.sendProductCard}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 12, lg: 3 }} sx={{ height: { xs: "auto", lg: "100%" } }}>
          <CustomerContextPanel conversation={inbox.selectedConversation} />
        </Grid>
      </Grid>
    </Box>
  );
};

export default StaffChatPage;
