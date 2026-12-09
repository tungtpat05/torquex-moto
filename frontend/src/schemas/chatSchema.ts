import { z } from "zod";

export const CHAT_ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const CHAT_MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const chatTextMessageSchema = z
  .string()
  .trim()
  .min(1, "Message cannot be empty")
  .max(2000, "Message must not exceed 2000 characters");

export const chatImageFileSchema = z
  .custom<File>((val) => typeof File !== "undefined" && val instanceof File, {
    message: "Please choose a valid image file",
  })
  .refine((file) => file.size > 0, {
    message: "Selected image file is empty",
  })
  .refine((file) => file.size <= CHAT_MAX_IMAGE_SIZE_BYTES, {
    message: "Image size must not exceed 5 MB",
  })
  .refine(
    (file) =>
      CHAT_ALLOWED_IMAGE_TYPES.includes(
        file.type.toLowerCase() as (typeof CHAT_ALLOWED_IMAGE_TYPES)[number]
      ),
    {
      message: "Only JPEG, PNG, WEBP, and GIF images are allowed",
    }
  );
