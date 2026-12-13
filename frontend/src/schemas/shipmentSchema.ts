import { z } from "zod";

export const shipmentUpdateSchema = z.object({
  shippingStatus: z.enum(["SHIPPING", "DELIVERED", "FAILED"]),
  trackingNumber: z
    .string()
    .trim()
    .max(100, "Reference must not exceed 100 characters")
    .optional(),
  estimatedDeliveryDate: z.string().trim().optional(),
  deliveryNote: z
    .string()
    .trim()
    .max(500, "Delivery note must not exceed 500 characters")
    .optional(),
});

export type ShipmentUpdateFormValues = z.infer<typeof shipmentUpdateSchema>;
