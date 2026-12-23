import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";

import { useAuth } from "../auth/AuthProvider";
import { useToast } from "../../hooks/useToast";
import { api } from "../../lib/api";
import { buildPasskeyLabel } from "./buildPasskeyLabel";

function formatPasskeyClientError(error: Error): string {
  if (error.name === "InvalidStateError" || error.message.includes("InvalidStateError")) {
    return "This authenticator already has a passkey for this site. Remove the existing entry first, or use another browser or security key.";
  }
  if (error.message.includes("not allowed by the user agent")) {
    return "The browser blocked the request. Try again and approve the passkey prompt on your device.";
  }
  return error.message;
}

export function useSettingsPage() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({ queryKey: ["app-settings"], queryFn: api.getAppSettings });
  const passkeysQuery = useQuery({
    queryKey: ["auth", "passkeys"],
    queryFn: api.listPasskeys,
  });
  const suggestedLabelQuery = useQuery({
    queryKey: ["auth", "passkeys", "suggested-label"],
    queryFn: api.getPasskeySuggestedLabel,
  });
  const [labelDraft, setPasskeyLabel] = useState<string>();
  const passkeyLabel = labelDraft ?? buildPasskeyLabel(suggestedLabelQuery.data);

  const updateMutation = useMutation({
    mutationFn: api.updateAppSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(["app-settings"], settings);
      toast.push("success", "Settings saved.");
    },
    onError: (error: Error) => toast.push("error", error.message),
  });

  const registerPasskeyMutation = useMutation({
    mutationFn: async () => {
      const { options } = await api.getPasskeyRegistrationOptions({ label: passkeyLabel.trim() });
      const credential = await startRegistration({
        optionsJSON: options,
      });
      return api.verifyPasskeyRegistration({ credential });
    },
    onSuccess: async () => {
      toast.push("success", "Passkey added.");
      await queryClient.invalidateQueries({ queryKey: ["auth", "passkeys"] });
      setPasskeyLabel(undefined);
      await refresh();
    },
    onError: (error: Error) => toast.push("error", formatPasskeyClientError(error)),
  });

  const deletePasskeyMutation = useMutation({
    mutationFn: api.deletePasskey,
    onSuccess: async () => {
      toast.push("success", "Passkey removed.");
      await queryClient.invalidateQueries({ queryKey: ["auth", "passkeys"] });
      await refresh();
    },
    onError: (error: Error) => toast.push("error", error.message),
  });

  return {
    deletePasskeyMutation,
    passkeyLabel,
    passkeysQuery,
    registerPasskeyMutation,
    setPasskeyLabel,
    settingsQuery,
    updateMutation,
    user,
  };
}
