import { useState } from "react";

import { ConfirmDialog } from "../../components/ConfirmDialog";
import type { PasskeyCredential } from "../../types/api";

export function PasskeyList({
  passkeys,
  isDeleting,
  onDelete,
}: {
  passkeys: PasskeyCredential[];
  isDeleting: boolean;
  onDelete: (id: string) => void;
}) {
  const [selected, setSelected] = useState<PasskeyCredential | null>(null);

  if (!passkeys.length) {
    return <p className="subtle">No passkeys registered yet. Add one to sign in with your device or security key.</p>;
  }

  return (
    <div aria-label="Registered passkeys" role="group">
      {passkeys.map((passkey) => (
        <article key={passkey.id} className="list-card">
          <div className="list-card-header">
            <div>
              <strong>{passkey.label}</strong>
              <p className="subtle">
                Added {new Date(passkey.created_at).toLocaleString()}
                {passkey.last_used_at ? ` · Last used ${new Date(passkey.last_used_at).toLocaleString()}` : " · Never used"}
                {passkey.transports.length ? ` · ${passkey.transports.join(", ")}` : ""}
              </p>
            </div>
            <button
              type="button"
              className="danger-button"
              aria-label={`Remove ${passkey.label}`}
              disabled={isDeleting}
              onClick={() => setSelected(passkey)}
            >
              Remove
            </button>
          </div>
        </article>
      ))}
      <ConfirmDialog
        open={!!selected}
        title="Remove passkey?"
        message={`You won’t be able to sign in with “${selected?.label}” anymore. You can still use your password.`}
        confirmLabel="Remove passkey"
        tone="danger"
        onCancel={() => setSelected(null)}
        onConfirm={() => {
          if (selected) onDelete(selected.id);
          setSelected(null);
        }}
      />
    </div>
  );
}
