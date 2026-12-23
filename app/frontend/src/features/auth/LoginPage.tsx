import { useMutation } from "@tanstack/react-query";
import { startAuthentication } from "@simplewebauthn/browser";
import { ArrowRight, Fingerprint, UserRound } from "lucide-react";
import { useState } from "react";

import { api } from "../../lib/api";
import { markBootstrapPasswordChanged } from "./bootstrapState";
import { useAuth } from "./AuthProvider";
import { AuthScreen, PasswordField } from "./AuthScreen";

export function LoginPage() {
  const { refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: async (user) => {
      if (!user.must_change_password) {
        markBootstrapPasswordChanged();
      }
      await refresh();
    },
  });

  const passkeyMutation = useMutation({
    mutationFn: async () => {
      const { options } = await api.getPasskeyAuthenticationOptions();
      const credential = await startAuthentication({
        optionsJSON: options,
      });
      return api.verifyPasskeyAuthentication({ credential });
    },
    onSuccess: async () => {
      await refresh();
    },
  });

  const busy = loginMutation.isPending || passkeyMutation.isPending;
  const error = loginMutation.error ?? passkeyMutation.error;
  return (
    <AuthScreen>
      <h1 aria-label="Sign in to Yealink Contacts Sync">Sign in</h1>
      <p className="subtle">Use your admin account to manage your phonebooks.</p>
      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          passkeyMutation.reset();
          loginMutation.mutate({ username, password });
        }}
      >
        <label className="stack-label">
          Username
          <span className="input-with-icon">
            <UserRound />
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="Enter your username"
              required
            />
          </span>
        </label>
        <PasswordField label="Password" value={password} onChange={setPassword} />
        {error && <div className="error-box" role="alert">{error.message}</div>}
        <button type="submit" className="primary-button" disabled={busy}>
          {loginMutation.isPending ? "Signing in…" : "Sign in"} <ArrowRight />
        </button>
        <div className="auth-divider">or</div>
        <button
          type="button"
          className="ghost-button"
          onClick={() => { loginMutation.reset(); passkeyMutation.mutate(); }}
          disabled={busy}
        >
          <Fingerprint /> {passkeyMutation.isPending ? "Waiting for passkey…" : "Sign in with passkey"}
        </button>
      </form>
      <details className="auth-help">
        <summary>First time signing in?</summary>
        <p className="subtle">Use the initial account from your installation instructions. You’ll set a new password before connecting contacts. You can add a passkey later in Settings.</p>
      </details>
    </AuthScreen>
  );
}
