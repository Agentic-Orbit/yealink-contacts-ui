import { AuthScreen } from "./AuthScreen";

export function AccessDeniedPage() {
  return (
    <AuthScreen>
      <h1>This IP range is blocked</h1>
      <p className="subtle">Open the app on the server using localhost, or connect from an allowed network.</p>
      <details>
        <summary>Admin recovery</summary>
        <p>Set <code>ADMIN_ALLOWED_CIDRS_OVERRIDE</code> in the backend environment, restart the backend and correct the admin allowlist in Settings.</p>
      </details>
    </AuthScreen>
  );
}
