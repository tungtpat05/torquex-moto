import { z } from "zod";

export const addressSchema = z.object({
  receiverName: z
    .string()
    .trim()
    .min(2, "Receiver name is required")
    .max(100, "Receiver name must not exceed 100 characters"),
  receiverPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,20}$/, "Enter a valid phone number (8-20 characters)"),
  provinceCity: z
    .string()
    .trim()
    .min(2, "Province/City is required")
    .max(100, "Province/City must not exceed 100 characters"),
  district: z
    .string()
    .trim()
    .min(2, "District is required")
    .max(100, "District must not exceed 100 characters"),
  ward: z
    .string()
    .trim()
    .min(1, "Ward is required")
    .max(100, "Ward must not exceed 100 characters"),
  detailAddress: z
    .string()
    .trim()
    .min(4, "Street / detail address is required")
    .max(255, "Detail address must not exceed 255 characters"),
  isDefault: z.boolean(),
});

export type AddressFormValues = z.infer<typeof addressSchema>;
