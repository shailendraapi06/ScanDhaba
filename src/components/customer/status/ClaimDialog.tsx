"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatPaise } from "@/lib/money";

interface ClaimDialogProps {
  open: boolean;
  balancePaise: number;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ClaimDialog({
  open,
  balancePaise,
  loading,
  onConfirm,
  onCancel,
}: ClaimDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title={`Paid ${formatPaise(balancePaise)}?`}
      description="Tap Yes only after your payment is done. Staff will verify it."
      confirmLabel="Yes, I have paid"
      cancelLabel="Cancel"
      destructive={false}
      loading={loading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
