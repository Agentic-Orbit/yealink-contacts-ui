import { BookUser, Cloud, ContactRound, Eye, EyeOff, LockKeyhole, PhoneCall, RefreshCw } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { Brand } from "../../components/Brand";
import { ThemePicker } from "../../components/ThemePicker";
import "./auth.css";

function SyncRoute() {
  return (
    <div className="sync-route" aria-hidden="true">
      <svg viewBox="0 0 500 320" fill="none">
        <g stroke="currentColor" strokeWidth="2.5">
          <path d="M55 44H98Q140 44 140 86V118Q140 160 182 160H445" />
          <path d="M55 276H98Q140 276 140 234V202Q140 160 182 160" />
          <path d="M55 160H182" />
        </g>
        <g fill="white">
          <circle cx="140" cy="99" r="5" />
          <circle cx="140" cy="221" r="5" />
          <circle cx="357" cy="160" r="5" />
        </g>
      </svg>
      <span className="source-node"><Cloud /></span>
      <span className="source-node"><ContactRound /></span>
      <span className="source-node"><BookUser /></span>
      <span className="sync-node"><RefreshCw /></span>
      <span className="phone-node"><PhoneCall /></span>
    </div>
  );
}

export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <main className="auth-screen">
      <div className="auth-content">
        <div className="auth-brand">
          <Brand />
          <ThemePicker />
          <div className="auth-route-compact" aria-hidden="true">
            <span><Cloud /></span>
            <span><ContactRound /></span>
            <span><BookUser /></span>
            <span className="auth-route-sync"><RefreshCw /></span>
            <span><PhoneCall /></span>
          </div>
        </div>
        <section className="auth-card">{children}</section>
      </div>
      <aside className="auth-visual" aria-label="About Yealink Contacts Sync">
        <SyncRoute />
        <div className="auth-caption">
          <h2>Your contacts, in sync.</h2>
          <p>Bring Google Contacts, CardDAV and Nextcloud together in your Yealink phonebook.</p>
        </div>
      </aside>
    </main>
  );
}

export function PasswordField({
  label, value, onChange, isNew = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isNew?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="stack-label">
      <label htmlFor={id}>{label}</label>
      <div className="input-with-icon">
        <LockKeyhole />
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={isNew ? "new-password" : "current-password"}
          placeholder={isNew ? "At least 8 characters" : "Enter your password"}
          minLength={isNew ? 8 : undefined}
          required
        />
        <button
          type="button"
          className="icon-button"
          title={visible ? "Hide password" : "Show password"}
          aria-label={visible ? "Hide characters" : "Show characters"}
          aria-controls={id}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
