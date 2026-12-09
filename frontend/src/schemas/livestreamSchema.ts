import { z } from "zod";
import { MEDIA_PATH_REGEX } from "./common";

const STREAM_PATH_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLAYBACK_URL_REGEX = /^(https?:\/\/.+|\/hls\/.+)$/i;
const INGEST_URL_REGEX = /^(https?|rtsps?|rtmps?|srt):\/\/.+$/i;
const BACKUP_SOURCE_URL_REGEX = /^((https?|rtsps?|rtmps?|srt):\/\/.+|\/hls\/.+)$/i;

export const backupSourceSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Source label is required")
    .max(60, "Source label must not exceed 60 characters"),
  url: z
    .string()
    .trim()
    .min(1, "Backup video source URL is required")
    .max(1000, "Backup video source URL must not exceed 1000 characters")
    .regex(
      BACKUP_SOURCE_URL_REGEX,
      "URL must start with http://, https://, rtsp://, rtmp://, srt://, or /hls/"
    ),
});

export const livestreamSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be between 3 and 200 characters")
      .max(200, "Title must be between 3 and 200 characters"),
    raceCategory: z.string().trim().max(100, "Category must not exceed 100 characters").optional(),
    description: z.string().trim().max(1000, "Description must not exceed 1000 characters").optional(),
    thumbnailUrl: z
      .string()
      .trim()
      .max(500, "Thumbnail URL must not exceed 500 characters")
      .refine((val) => !val || MEDIA_PATH_REGEX.test(val), {
        message: "Thumbnail must start with http://, https://, or /images/",
      })
      .optional(),
    thumbnailPublicId: z.string().trim().optional(),
    sourceType: z.enum(["DIRECT_HLS", "RELAY_HLS"]),
    streamPath: z
      .string()
      .trim()
      .max(100, "Stream path must not exceed 100 characters")
      .refine((val) => !val || STREAM_PATH_REGEX.test(val), {
        message: "Use lowercase letters, numbers, and hyphens only (e.g. motogp-sepang)",
      })
      .optional(),
    playbackUrl: z.string().trim().max(500).optional(),
    sourceIngestUrl: z.string().trim().max(1000).optional(),
    refererHeader: z.string().trim().max(300).optional(),
    userAgentHeader: z.string().trim().max(300).optional(),
    backupSources: z.array(backupSourceSchema),
    scheduledAt: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.sourceType === "DIRECT_HLS") {
      if (!data.playbackUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["playbackUrl"],
          message: "Playback HLS URL (.m3u8) is required for DIRECT_HLS mode",
        });
      } else if (!PLAYBACK_URL_REGEX.test(data.playbackUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["playbackUrl"],
          message: "Must be a valid http://, https://, or /hls/ stream URL",
        });
      }
    }

    if (data.sourceType === "RELAY_HLS") {
      if (!data.sourceIngestUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sourceIngestUrl"],
          message: "Source ingest URL is required for RELAY_HLS mode",
        });
      } else if (!INGEST_URL_REGEX.test(data.sourceIngestUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sourceIngestUrl"],
          message: "Must start with http://, https://, rtsp://, rtmp://, or srt://",
        });
      }
    }
  });

export type LivestreamFormValues = z.infer<typeof livestreamSchema>;
