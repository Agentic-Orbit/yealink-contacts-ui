import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Save } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import type { AppSettings, Source, SourceCreatePayload, SourceType } from "../../types/api";
import {
  buildSourcePayload,
  getSourceFormDefaults,
  getSourceSchema,
  sourceLabels,
  type SourceFormInput,
  type SourceFormValues,
} from "./formState";

function ConnectionHelp({ type }: { type: SourceType }) {
  return (
    <div className="form-heading full-span">
      <h3>Set up {sourceLabels[type]}</h3>
      {type === "google" ? (
        <details>
          <summary>Where do I get Google credentials?</summary>
          <ol className="instruction-list subtle">
            <li>
              Create a Web application OAuth client in{" "}
              <a className="text-link" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">
                Google Cloud Console <ExternalLink size={14} aria-hidden="true" />
              </a>.
            </li>
            <li>
              Enable the{" "}
              <a className="text-link" href="https://console.cloud.google.com/apis/library/people.googleapis.com" target="_blank" rel="noreferrer">
                People API <ExternalLink size={14} aria-hidden="true" />
              </a>{" "}
              in the same project.
            </li>
            <li>Register the redirect URI below, then copy the client ID and secret here.</li>
          </ol>
        </details>
      ) : type === "nextcloud_carddav" ? (
        <p className="subtle">
          Use the CardDAV URL from Nextcloud Contacts and create an{" "}
          <a className="text-link" href="https://docs.nextcloud.com/server/latest/user_manual/en/session_management.html#managing-devices" target="_blank" rel="noreferrer">
            app password <ExternalLink size={14} aria-hidden="true" />
          </a>.
        </p>
      ) : (
        <p className="subtle">Use your CardDAV server or address book URL, not a VCF file.</p>
      )}
    </div>
  );
}

export function SourceForm({
  source,
  defaults,
  preferredType,
  onSubmit,
  onCancel,
  saving = false,
  saveError,
  submitLabel,
}: {
  source?: Source;
  defaults?: AppSettings;
  preferredType?: SourceType;
  onSubmit: (payload: SourceCreatePayload) => void;
  onCancel?: () => void;
  saving?: boolean;
  saveError?: string;
  submitLabel: string;
}) {
  const form = useForm<SourceFormInput, unknown, SourceFormValues>({
    resolver: zodResolver(getSourceSchema(source)),
    defaultValues: getSourceFormDefaults(source, defaults, preferredType),
  });
  const {
    formState: { errors, isSubmitting },
  } = form;
  const selectedType = useWatch({ control: form.control, name: "type" });
  const strategy = useWatch({ control: form.control, name: "merge_strategy" });
  const busy = saving || isSubmitting;
  const keepSecret = source?.type === "google" && source.credential_summary.google_client_secret_configured;

  return (
    <form
      className="form-grid source-form"
      noValidate
      aria-busy={busy}
      onSubmit={busy ? (event) => event.preventDefault() : form.handleSubmit((values) => onSubmit(buildSourcePayload(values, source)))}
    >
      <label className="full-span">
        <span>Type</span>
        <select
          {...form.register("type")}
          disabled={Boolean(source)}
          aria-invalid={Boolean(errors.type)}
          className={errors.type ? "input-invalid" : undefined}
        >
          {Object.entries(sourceLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        {source ? <span className="field-help">To change the provider, add a new source.</span> : null}
        {errors.type ? <span className="field-error">{errors.type.message}</span> : null}
      </label>
      <label>
        <span>Name</span>
        <input
          {...form.register("name")}
          required
          aria-invalid={Boolean(errors.name)}
          className={errors.name ? "input-invalid" : undefined}
          placeholder="Company CardDAV"
        />
        {errors.name ? <span className="field-error">{errors.name.message}</span> : null}
      </label>
      <label>
        <span>Slug</span>
        <span className="field-help">A unique short name for the API.</span>
        <input
          {...form.register("slug")}
          required
          aria-invalid={Boolean(errors.slug)}
          className={errors.slug ? "input-invalid" : undefined}
          placeholder="company-carddav"
        />
        {errors.slug ? <span className="field-error">{errors.slug.message}</span> : null}
      </label>

      <ConnectionHelp type={selectedType} />

      {selectedType !== "google" ? (
        <>
          <label className="full-span">
            <span>Server URL</span>
            <input
              {...form.register("server_url")}
              type="url"
              required
              aria-invalid={Boolean(errors.server_url)}
              className={errors.server_url ? "input-invalid" : undefined}
              placeholder="https://cloud.example.com/remote.php/dav/addressbooks/users/demo/"
            />
            {errors.server_url ? <span className="field-error">{errors.server_url.message}</span> : null}
          </label>
          <label>
            <span>Username</span>
            <input
              {...form.register("username")}
              required
              autoComplete="off"
              aria-invalid={Boolean(errors.username)}
              className={errors.username ? "input-invalid" : undefined}
              placeholder="jonas"
            />
            {errors.username ? <span className="field-error">{errors.username.message}</span> : null}
          </label>
          <label>
            <span>Password / app password</span>
            {source ? <span className="field-help">Leave blank to keep the saved password.</span> : null}
            <input
              type="password"
              {...form.register("password")}
              required={!source}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              className={errors.password ? "input-invalid" : undefined}
            />
            {errors.password ? <span className="field-error">{errors.password.message}</span> : null}
          </label>
        </>
      ) : (
        <>
          <label>
            <span>Google Client ID</span>
            <input
              {...form.register("google_client_id")}
              required
              aria-invalid={Boolean(errors.google_client_id)}
              className={errors.google_client_id ? "input-invalid" : undefined}
              placeholder="1234567890-abcdefg.apps.googleusercontent.com"
            />
            {errors.google_client_id ? <span className="field-error">{errors.google_client_id.message}</span> : null}
          </label>
          <label>
            <span>Google Client Secret</span>
            {keepSecret ? <span className="field-help">Leave blank to keep the saved secret.</span> : null}
            <input
              type="password"
              {...form.register("google_client_secret")}
              required={!keepSecret}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.google_client_secret)}
              className={errors.google_client_secret ? "input-invalid" : undefined}
            />
            {errors.google_client_secret ? <span className="field-error">{errors.google_client_secret.message}</span> : null}
          </label>
          <label className="full-span">
            <span>Redirect URI</span>
            <span className="field-help">Must match the authorized redirect URI in Google Cloud exactly.</span>
            <input
              {...form.register("google_redirect_uri")}
              type="url"
              required
              aria-invalid={Boolean(errors.google_redirect_uri)}
              className={errors.google_redirect_uri ? "input-invalid" : undefined}
              placeholder="http://localhost:8000/api/sources/oauth/google/callback"
            />
            {errors.google_redirect_uri ? <span className="field-error">{errors.google_redirect_uri.message}</span> : null}
          </label>
          <details className="full-span">
            <summary>Advanced OAuth settings</summary>
            <div className="form-grid">
              <label>
                <span>Auth URI</span>
                <input type="url" {...form.register("google_auth_uri")} />
              </label>
              <label>
                <span>Token URI</span>
                <input type="url" {...form.register("token_uri")} />
              </label>
            </div>
          </details>
        </>
      )}

      <h3 className="form-heading full-span">Sync settings</h3>
      <label>
        <span>Merge strategy</span>
        <select {...form.register("merge_strategy")} aria-invalid={Boolean(errors.merge_strategy)}>
          <option value="upsert_only">Import and update only</option>
          <option value="mirror_source">Mirror source</option>
        </select>
        {errors.merge_strategy ? <span className="field-error">{errors.merge_strategy.message}</span> : null}
      </label>
      <label className="checkbox-row">
        <input type="checkbox" {...form.register("is_active")} />
        <span>Source active</span>
      </label>
      {strategy === "mirror_source" ? (
        <div className="warning-box full-span">
          Each successful sync deletes local contacts that are missing from this source.
        </div>
      ) : null}
      <details className="full-span" open={Boolean(source?.tags.length || source?.notes)}>
        <summary>Tags and notes</summary>
        <div className="form-grid">
          <label className="full-span">
            <span>Tags</span>
            <span className="field-help">Separate tags with commas.</span>
            <input {...form.register("tags")} placeholder="private, team, priority" />
          </label>
          <label className="full-span">
            <span>Notes</span>
            <textarea {...form.register("notes")} rows={3} placeholder="Internal notes about this source" />
          </label>
        </div>
      </details>
      {!source ? (
        <p className="subtle full-span">
          {selectedType === "google"
            ? "After saving, authorize Google to share your contacts, then start a sync."
            : "After saving, test the connection and choose address books before your first sync."}
        </p>
      ) : null}
      {saveError ? <div className="error-box full-span" role="alert">{saveError}</div> : null}
      <div className="form-actions full-span">
        {onCancel ? (
          <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>Cancel</button>
        ) : null}
        <button type="submit" className="primary-button" disabled={busy}>
          <Save size={16} aria-hidden="true" />
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
