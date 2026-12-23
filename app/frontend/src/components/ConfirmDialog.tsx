import { Dialog } from "./Dialog";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  isConfirming?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  isConfirming = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <Dialog
      label={title}
      descriptionId="confirm-dialog-description"
      className="dialog-card"
      onDismiss={() => { if (!isConfirming) onCancel(); }}
    >
      <div className="dialog-body">
        <h2>{title}</h2>
        <p id="confirm-dialog-description">{message}</p>
        <div className="button-row dialog-actions">
          <button type="button" className="ghost-button" onClick={onCancel} disabled={isConfirming}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === "danger" ? "danger-button" : "primary-button"}
            disabled={isConfirming}
            onClick={onConfirm}
          >
            {isConfirming ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
