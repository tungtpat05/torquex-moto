import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Collapse,
  FormControl,
  Grid,
  IconButton,
  Radio,
  RadioGroup,
  FormControlLabel,
  Snackbar,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { useLocation, useNavigate } from "react-router-dom";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import SectionCard from "../common/SectionCard";
import StaffBreadcrumbs from "../common/StaffBreadcrumbs";
import ConfirmDialog from "../common/ConfirmDialog";
import MediaPreviewStudio from "../common/MediaPreviewStudio";
import { ApiErrorResponse } from "../../../types/apiError";
import { LivestreamStaffSession } from "../../../types/livestream";
import {
  createStaffLivestream,
  updateStaffLivestream,
} from "../../../services/livestreamService";
import { uploadImage } from "../../../services/imageService";
import { livestreamSchema, LivestreamFormValues } from "../../../schemas/livestreamSchema";
import { applyServerValidationErrors } from "../../../schemas/common";

interface LivestreamFormProps {
  mode: "add" | "edit";
  sessionId?: string;
  initialData?: LivestreamStaffSession | null;
}

function toDateTimeLocalInput(iso?: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 16);
}

const LivestreamForm = ({ mode, sessionId, initialData }: LivestreamFormProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(
    (location.state as { toast?: string } | null)?.toast || null
  );

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { isSubmitting, isDirty },
  } = useForm<LivestreamFormValues>({
    resolver: zodResolver(livestreamSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      title: "",
      raceCategory: "MotoGP",
      description: "",
      thumbnailUrl: "",
      thumbnailPublicId: "",
      sourceType: "DIRECT_HLS",
      streamPath: "",
      playbackUrl: "",
      sourceIngestUrl: "",
      refererHeader: "",
      userAgentHeader: "",
      backupSources: [],
      scheduledAt: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "backupSources",
  });

  useEffect(() => {
    if (mode === "edit" && initialData) {
      reset({
        title: initialData.title || "",
        raceCategory: initialData.raceCategory || "",
        description: initialData.description || "",
        thumbnailUrl: initialData.thumbnailUrl || "",
        thumbnailPublicId: initialData.thumbnailPublicId || "",
        sourceType: initialData.sourceType || "DIRECT_HLS",
        streamPath: initialData.streamPath || "",
        playbackUrl: initialData.playbackUrl || "",
        sourceIngestUrl: initialData.sourceIngestUrl || "",
        refererHeader: initialData.sourceHeaders?.Referer || "",
        userAgentHeader: initialData.sourceHeaders?.["User-Agent"] || "",
        backupSources: initialData.backupSources || [],
        scheduledAt: toDateTimeLocalInput(initialData.scheduledAt),
      });
      if (initialData.sourceHeaders?.Referer || initialData.sourceHeaders?.["User-Agent"]) {
        setShowAdvanced(true);
      }
    }
  }, [mode, initialData, reset]);

  const title = watch("title");
  const thumbnailUrl = watch("thumbnailUrl");
  const sourceType = watch("sourceType");

  const handleThumbnailUpload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const response = await uploadImage(file);
      setValue("thumbnailUrl", response.url, { shouldValidate: true, shouldDirty: true });
      setValue("thumbnailPublicId", response.publicId || "", { shouldDirty: true });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setUploadError(
        axiosErr?.response?.data?.message || axiosErr?.message || "Failed to upload thumbnail."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleClearThumbnail = () => {
    setValue("thumbnailUrl", "", { shouldValidate: true, shouldDirty: true });
    setValue("thumbnailPublicId", "", { shouldDirty: true });
    setUploadError(null);
  };

  const handleAttemptLeave = () => {
    if (isDirty && !isSubmitting) {
      setConfirmLeaveOpen(true);
      return;
    }
    navigate("/staff/livestream");
  };

  const onSave = async (values: LivestreamFormValues) => {
    setSubmitError(null);

    const sourceHeaders: Record<string, string> = {};
    if (values.refererHeader?.trim()) sourceHeaders.Referer = values.refererHeader.trim();
    if (values.userAgentHeader?.trim()) sourceHeaders["User-Agent"] = values.userAgentHeader.trim();

    const payload = {
      title: values.title.trim(),
      raceCategory: values.raceCategory?.trim() || undefined,
      description: values.description?.trim() || undefined,
      thumbnailUrl: values.thumbnailUrl?.trim() || undefined,
      thumbnailPublicId: values.thumbnailPublicId?.trim() || undefined,
      sourceType: values.sourceType,
      streamPath: mode === "add" ? values.streamPath?.trim() || undefined : undefined,
      playbackUrl: values.sourceType === "DIRECT_HLS" ? values.playbackUrl?.trim() : undefined,
      sourceIngestUrl:
        values.sourceType === "RELAY_HLS" ? values.sourceIngestUrl?.trim() : undefined,
      sourceHeaders:
        values.sourceType === "RELAY_HLS" && Object.keys(sourceHeaders).length > 0
          ? sourceHeaders
          : undefined,
      backupSources: values.backupSources.map((b) => ({
        label: b.label.trim(),
        url: b.url.trim(),
      })),
      scheduledAt: values.scheduledAt ? `${values.scheduledAt}:00` : null,
    };

    try {
      if (mode === "add") {
        const created = await createStaffLivestream(payload);
        navigate(`/staff/livestream/${created.id}/control`, {
          state: { toast: "Livestream session created. Ready to Go Live!" },
        });
      } else {
        const targetId = Number(sessionId);
        await updateStaffLivestream(targetId, payload);
        reset(values);
        setToastMessage("Livestream settings saved.");
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: ApiErrorResponse }; message?: string };
      const apiData = axiosErr?.response?.data;
      if (apiData && typeof apiData === "object") {
        applyServerValidationErrors(apiData.details, setError);
        setSubmitError(apiData.message || "Failed to save livestream session.");
      } else {
        setSubmitError(axiosErr?.message || "Failed to save livestream session.");
      }
    }
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit(onSave)} sx={{ width: "100%" }}>
      <StaffBreadcrumbs
        items={[
          { label: "Livestreams", onClick: handleAttemptLeave },
          {
            label:
              mode === "add"
                ? "Create Race Broadcast"
                : `Edit : ${initialData?.title || ""}`,
          },
        ]}
      />

      {submitError && (
        <Alert
          severity="error"
          sx={{
            mb: 3,
            borderRadius: "12px",
            backgroundColor: "rgba(239, 68, 68, 0.10)",
            color: "#FCA5A5",
            border: "1px solid rgba(239, 68, 68, 0.28)",
          }}
        >
          {submitError}
        </Alert>
      )}

      <Grid container spacing={3.5}>
        <Grid size={{ xs: 12, lg: 8.5 }} sx={{ display: "flex", flexDirection: "column", gap: 3.5 }}>
          <SectionCard title="Broadcast Details">
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="title"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      id="livestream-title"
                      required
                      fullWidth
                      label="BROADCAST TITLE"
                      placeholder="e.g. MotoGP 2026 - Sepang Race Day Watch Party"
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                      disabled={isSubmitting}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="raceCategory"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      id="livestream-category"
                      fullWidth
                      label="RACE CATEGORY"
                      placeholder="e.g. MotoGP, WSBK, Drift, Track Day"
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                      disabled={isSubmitting}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="scheduledAt"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      id="livestream-scheduled-at"
                      fullWidth
                      type="datetime-local"
                      label="SCHEDULED START (OPTIONAL)"
                      InputLabelProps={{ shrink: true }}
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                      disabled={isSubmitting}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Controller
                  name="description"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      id="livestream-description"
                      multiline
                      rows={3}
                      fullWidth
                      label="DESCRIPTION"
                      placeholder="Brief overview of the race circuit, schedule, or watch party notes..."
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                      disabled={isSubmitting}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </SectionCard>

          <SectionCard
            title="Video Source"
            subtitle="Stream directly from an .m3u8 link, or relay through the server for restricted or HTTP feeds."
          >
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12 }}>
                <FormControl component="fieldset">
                  <Typography
                    component="legend"
                    sx={{
                      color: "#A1A1AA",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      mb: 0.5,
                    }}
                  >
                    DELIVERY MODE
                  </Typography>
                  <Controller
                    name="sourceType"
                    control={control}
                    render={({ field }) => (
                      <RadioGroup row {...field}>
                        <FormControlLabel
                          value="DIRECT_HLS"
                          control={<Radio sx={{ color: "#A1A1AA", "&.Mui-checked": { color: "#FF6700" } }} />}
                          label="Direct Stream (.m3u8)"
                        />
                        <FormControlLabel
                          value="RELAY_HLS"
                          control={<Radio sx={{ color: "#A1A1AA", "&.Mui-checked": { color: "#FF6700" } }} />}
                          label="Server Relay (Proxy / Anti-CORS)"
                        />
                      </RadioGroup>
                    )}
                  />
                </FormControl>
              </Grid>

              {sourceType === "DIRECT_HLS" ? (
                <Grid size={{ xs: 12 }}>
                  <Controller
                    name="playbackUrl"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        id="livestream-playback-url"
                        required
                        fullWidth
                        label="STREAM URL (.M3U8)"
                        placeholder="https://example.com/live/playlist.m3u8"
                        error={Boolean(fieldState.error)}
                        helperText={fieldState.error?.message}
                        disabled={isSubmitting}
                      />
                    )}
                  />
                </Grid>
              ) : (
                <Grid size={{ xs: 12 }}>
                  <Controller
                    name="sourceIngestUrl"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        id="livestream-ingest-url"
                        required
                        fullWidth
                        label="SOURCE STREAM URL"
                        placeholder="https://upstream.example/live.m3u8 or rtsp://..."
                        error={Boolean(fieldState.error)}
                        helperText={fieldState.error?.message}
                        disabled={isSubmitting}
                      />
                    )}
                  />
                </Grid>
              )}

              {/* Advanced Source Options (Progressive Disclosure) */}
              <Grid size={{ xs: 12 }}>
                <Button
                  size="small"
                  onClick={() => setShowAdvanced((prev) => !prev)}
                  endIcon={showAdvanced ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  sx={{
                    color: "#A1A1AA",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    textTransform: "none",
                    px: 0,
                    "&:hover": { color: "#FF6700", backgroundColor: "transparent" },
                  }}
                >
                  Advanced Source Options
                </Button>
                <Collapse in={showAdvanced}>
                  <Grid container spacing={2} sx={{ mt: 0.5 }}>
                    <Grid size={{ xs: 12 }}>
                      <Controller
                        name="streamPath"
                        control={control}
                        render={({ field, fieldState }) => (
                          <TextField
                            {...field}
                            id="livestream-stream-path"
                            fullWidth
                            label="STREAM SLUG (OPTIONAL)"
                            placeholder="Auto-generated from title if left blank"
                            error={Boolean(fieldState.error)}
                            helperText={fieldState.error?.message}
                            disabled={isSubmitting || mode === "edit"}
                          />
                        )}
                      />
                    </Grid>
                    {sourceType === "RELAY_HLS" && (
                      <>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Controller
                            name="refererHeader"
                            control={control}
                            render={({ field, fieldState }) => (
                              <TextField
                                {...field}
                                id="livestream-referer"
                                fullWidth
                                label="REFERER HEADER (OPTIONAL)"
                                placeholder="https://upstream-site.com/"
                                error={Boolean(fieldState.error)}
                                helperText={fieldState.error?.message}
                                disabled={isSubmitting}
                              />
                            )}
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Controller
                            name="userAgentHeader"
                            control={control}
                            render={({ field, fieldState }) => (
                              <TextField
                                {...field}
                                id="livestream-user-agent"
                                fullWidth
                                label="USER-AGENT HEADER (OPTIONAL)"
                                placeholder="Mozilla/5.0 ..."
                                error={Boolean(fieldState.error)}
                                helperText={fieldState.error?.message}
                                disabled={isSubmitting}
                              />
                            )}
                          />
                        </Grid>
                      </>
                    )}
                  </Grid>
                </Collapse>
              </Grid>

              {/* Backup Sources (Control Room Failover Pool) */}
              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.75 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", color: "#E4E4E7" }}>
                    Backup Sources ({fields.length})
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={() => append({ label: `Backup ${fields.length + 1}`, url: "" })}
                    sx={{ color: "#FF6700", fontWeight: 700, textTransform: "none" }}
                  >
                    Add Backup
                  </Button>
                </Box>
                <Typography variant="caption" sx={{ display: "block", color: "#A1A1AA", mb: 1.5 }}>
                  Fallback sources available for live switching inside the Control Room.
                </Typography>

                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                  {fields.map((item, idx) => (
                    <Box key={item.id} sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                      <Controller
                        name={`backupSources.${idx}.label`}
                        control={control}
                        render={({ field, fieldState }) => (
                          <TextField
                            {...field}
                            id={`backup-label-${idx}`}
                            size="small"
                            label="Label"
                            sx={{ width: 190 }}
                            error={Boolean(fieldState.error)}
                            helperText={fieldState.error?.message}
                          />
                        )}
                      />
                      <Controller
                        name={`backupSources.${idx}.url`}
                        control={control}
                        render={({ field, fieldState }) => (
                          <TextField
                            {...field}
                            id={`backup-url-${idx}`}
                            size="small"
                            fullWidth
                            label="Backup Stream URL (.m3u8 / rtsp)"
                            error={Boolean(fieldState.error)}
                            helperText={fieldState.error?.message}
                          />
                        )}
                      />
                      <IconButton
                        size="small"
                        onClick={() => remove(idx)}
                        aria-label="Remove backup source"
                        sx={{ mt: 0.5, color: "#A1A1AA", "&:hover": { color: "#EF4444" } }}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              </Grid>
            </Grid>
          </SectionCard>

          <SectionCard title="Cover Thumbnail">
            <MediaPreviewStudio
              imageUrl={thumbnailUrl}
              alt={title || "Broadcast cover preview"}
              fallbackText={title ? title.charAt(0).toUpperCase() : "TX"}
              uploading={uploading}
              uploadError={uploadError}
              disabled={isSubmitting}
              uploadLabel="Upload Cover Image"
              clearLabel="Clear Cover"
              specHint="16:9 recommended • JPG, PNG, WEBP"
              onUploadFile={handleThumbnailUpload}
              onClear={handleClearThumbnail}
              urlInput={
                <Controller
                  name="thumbnailUrl"
                  control={control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      id="livestream-thumbnail-url"
                      fullWidth
                      label="THUMBNAIL IMAGE URL (OPTIONAL)"
                      placeholder="https://... or /images/..."
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                      disabled={isSubmitting}
                    />
                  )}
                />
              }
            />
          </SectionCard>
        </Grid>

        {/* Right Summary & Actions */}
        <Grid size={{ xs: 12, lg: 3.5 }} sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <SectionCard title="Broadcast Summary">
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Box>
                <Typography variant="caption" sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)" }}>
                  DELIVERY MODE
                </Typography>
                <Typography sx={{ fontWeight: 700, color: "#FF6700" }}>
                  {sourceType === "RELAY_HLS" ? "Server Relay" : "Direct Stream"}
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ color: "#A1A1AA", lineHeight: 1.5 }}>
                New broadcasts start as Upcoming. Go live and switch backup sources anytime from the Control Room.
              </Typography>
            </Box>
          </SectionCard>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isSubmitting || uploading}
              sx={{
                py: 1.25,
                backgroundColor: "#FF6700",
                color: "#070709",
                fontWeight: 800,
                borderRadius: "8px",
                "&:hover": { backgroundColor: "#FF7D24" },
              }}
            >
              {isSubmitting
                ? "Saving..."
                : mode === "add"
                  ? "Create & Open Control Room"
                  : "Save Broadcast Changes"}
            </Button>

            <Button
              fullWidth
              disabled={isSubmitting}
              onClick={handleAttemptLeave}
              sx={{
                py: 1.25,
                color: "#A1A1AA",
                fontWeight: 600,
                borderRadius: "8px",
                "&:hover": { color: "#EF4444", backgroundColor: "rgba(239, 68, 68, 0.08)" },
              }}
            >
              Cancel
            </Button>
          </Box>
        </Grid>
      </Grid>

      <ConfirmDialog
        open={confirmLeaveOpen}
        title="Discard unsaved changes?"
        description="You have modified fields on this broadcast. Leaving now will discard your edits."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        tone="warning"
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          navigate("/staff/livestream");
        }}
        onCancel={() => setConfirmLeaveOpen(false)}
      />

      <Snackbar
        open={Boolean(toastMessage)}
        autoHideDuration={4000}
        onClose={() => setToastMessage(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity="success"
          onClose={() => setToastMessage(null)}
          sx={{ borderRadius: "10px", fontWeight: 600 }}
        >
          {toastMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default LivestreamForm;
