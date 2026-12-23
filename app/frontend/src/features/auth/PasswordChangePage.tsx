import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "../../hooks/useToast";
import { api } from "../../lib/api";
import { markBootstrapPasswordChanged } from "./bootstrapState";
import { useAuth } from "./AuthProvider";
import { AuthScreen, PasswordField } from "./AuthScreen";

export function PasswordChangePage() {
  const toast = useToast();
  const { user, refresh } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const changeMutation = useMutation({
    mutationFn: api.changePassword,
    onSuccess: async () => {
      markBootstrapPasswordChanged();
      toast.push("success", "Password changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refresh();
    },
    onError: (error: Error) => toast.push("error", error.message),
  });

  return (
    <AuthScreen>
      <h1 aria-label="Change the bootstrap password">Set a new password</h1>
      <p className="subtle">Choose a password of at least 8 characters for <strong>{user?.username}</strong> to continue.</p>
      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (newPassword !== confirmPassword) {
            toast.push("error", "The new passwords do not match.");
            return;
          }
          changeMutation.mutate({ current_password: currentPassword, new_password: newPassword });
        }}
      >
        <PasswordField label="Current password" value={currentPassword} onChange={setCurrentPassword} />
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} isNew />
        <PasswordField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} isNew />
        <button type="submit" className="primary-button" disabled={changeMutation.isPending}>
          {changeMutation.isPending ? "Saving…" : "Change password"}
        </button>
      </form>
    </AuthScreen>
  );
}
