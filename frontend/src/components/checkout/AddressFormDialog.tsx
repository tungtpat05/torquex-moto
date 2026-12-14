import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  TextField,
} from "@mui/material";
import { addressSchema, AddressFormValues } from "@/schemas/addressSchema";
import { UserAddress, UserAddressRequest } from "@/types/address";

interface AddressFormProps {
  initialValue?: UserAddress | null;
  submitting?: boolean;
  submitLabel?: string;
  onSubmitAddress: (payload: UserAddressRequest) => Promise<void>;
  onCancel?: () => void;
}

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#16161D",
    borderRadius: "8px",
    color: "#F4F4F5",
    "& fieldset": { borderColor: "rgba(255, 255, 255, 0.14)" },
    "&:hover fieldset": { borderColor: "rgba(255, 255, 255, 0.28)" },
    "&.Mui-focused fieldset": { borderColor: "#FF6700" },
  },
  "& .MuiInputLabel-root": { color: "#A1A1AA" },
  "& .MuiInputLabel-root.Mui-focused": { color: "#FF6700" },
};

export const AddressForm = ({
  initialValue,
  submitting = false,
  submitLabel = "Save Delivery Address",
  onSubmitAddress,
  onCancel,
}: AddressFormProps) => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      receiverName: initialValue?.receiverName || "",
      receiverPhone: initialValue?.receiverPhone || "",
      provinceCity: initialValue?.provinceCity || "",
      district: initialValue?.district || "",
      ward: initialValue?.ward || "",
      detailAddress: initialValue?.detailAddress || "",
      isDefault: initialValue?.isDefault ?? true,
    },
  });

  useEffect(() => {
    reset({
      receiverName: initialValue?.receiverName || "",
      receiverPhone: initialValue?.receiverPhone || "",
      provinceCity: initialValue?.provinceCity || "",
      district: initialValue?.district || "",
      ward: initialValue?.ward || "",
      detailAddress: initialValue?.detailAddress || "",
      isDefault: initialValue?.isDefault ?? true,
    });
  }, [initialValue, reset]);

  const onValidSubmit = async (values: AddressFormValues) => {
    await onSubmitAddress(values);
  };

  return (
    <Box component="form" onSubmit={(e) => void handleSubmit(onValidSubmit)(e)} noValidate>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Controller
            name="receiverName"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Receiver Full Name"
                fullWidth
                size="small"
                error={Boolean(errors.receiverName)}
                helperText={errors.receiverName?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Controller
            name="receiverPhone"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Phone Number"
                fullWidth
                size="small"
                error={Boolean(errors.receiverPhone)}
                helperText={errors.receiverPhone?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Controller
            name="provinceCity"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Province / City"
                fullWidth
                size="small"
                error={Boolean(errors.provinceCity)}
                helperText={errors.provinceCity?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Controller
            name="district"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="District"
                fullWidth
                size="small"
                error={Boolean(errors.district)}
                helperText={errors.district?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Controller
            name="ward"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Ward"
                fullWidth
                size="small"
                error={Boolean(errors.ward)}
                helperText={errors.ward?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Controller
            name="detailAddress"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Street Address / House No."
                fullWidth
                size="small"
                error={Boolean(errors.detailAddress)}
                helperText={errors.detailAddress?.message}
                sx={fieldSx}
              />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Controller
            name="isDefault"
            control={control}
            render={({ field }) => (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={Boolean(field.value)}
                    onChange={(e) => field.onChange(e.target.checked)}
                    sx={{ color: "#71717A", "&.Mui-checked": { color: "#FF6700" } }}
                  />
                }
                label="Set as default delivery address"
                sx={{ color: "#D4D4D8" }}
              />
            )}
          />
        </Grid>
      </Grid>

      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5, mt: 2.5 }}>
        {onCancel && (
          <Button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            sx={{ color: "#A1A1AA", fontFamily: "var(--font-mono)", fontWeight: 700 }}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          variant="contained"
          disabled={submitting}
          sx={{
            backgroundColor: "#FF6700",
            color: "#070709",
            fontFamily: "var(--font-display)",
            fontWeight: 900,
            textTransform: "uppercase",
            borderRadius: "8px",
            px: 3,
            "&:hover": { backgroundColor: "#FF7D24" },
          }}
        >
          {submitting ? "Saving..." : submitLabel}
        </Button>
      </Box>
    </Box>
  );
};

interface AddressFormDialogProps {
  open: boolean;
  initialValue?: UserAddress | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmitAddress: (payload: UserAddressRequest) => Promise<void>;
}

const AddressFormDialog = ({
  open,
  initialValue,
  submitting = false,
  onClose,
  onSubmitAddress,
}: AddressFormDialogProps) => {
  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: "#0F0F14",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          borderRadius: "16px",
          color: "#F4F4F5",
        },
      }}
    >
      <DialogTitle
        sx={{
          fontFamily: "var(--font-display)",
          fontWeight: 900,
          textTransform: "uppercase",
          letterSpacing: "-0.01em",
        }}
      >
        {initialValue ? "Edit Delivery Address" : "Add Delivery Address"}
      </DialogTitle>
      <DialogContent sx={{ pt: "12px !important" }}>
        <AddressForm
          initialValue={initialValue}
          submitting={submitting}
          submitLabel={initialValue ? "Update Address" : "Save Address"}
          onSubmitAddress={onSubmitAddress}
          onCancel={onClose}
        />
      </DialogContent>
    </Dialog>
  );
};

export default AddressFormDialog;
