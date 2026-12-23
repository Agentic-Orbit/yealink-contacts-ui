import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Save } from "lucide-react";
import { useForm } from "react-hook-form";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import { PasskeyList } from "../features/settings/PasskeyList";
import {
  buildSettingsPayload,
  getSettingsFormValues,
  settingsSchema,
  type SettingsFormInput,
  type SettingsFormValues,
} from "../features/settings/formState";
import { useSettingsPage } from "../features/settings/useSettingsPage";
import { useI18n } from "../lib/i18n";
import "./admin.css";

export function SettingsPage() {
  const { t } = useI18n();
  const {
    deletePasskeyMutation,
    passkeyLabel,
    passkeysQuery,
    registerPasskeyMutation,
    setPasskeyLabel,
    settingsQuery,
    updateMutation,
    user,
  } = useSettingsPage();
  const form = useForm<SettingsFormInput, unknown, SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    values: getSettingsFormValues(settingsQuery.data),
    resetOptions: { keepDirtyValues: true },
    disabled: settingsQuery.isPending || updateMutation.isPending,
  });
  const {
    formState: { errors, isDirty },
    register,
  } = form;

  const resetSettings = (settings = settingsQuery.data) => {
    form.reset(getSettingsFormValues(settings), { keepDirtyValues: false });
  };
  const saveSettings = form.handleSubmit((values) => {
    updateMutation.mutate(buildSettingsPayload(values), { onSuccess: resetSettings });
  });

  return (
    <div className="page admin-settings">
      <header className="page-header">
        <div>
          <h1>{t("settingsTitle")}</h1>
        </div>
        <nav className="button-row" aria-label="Jump to settings">
          <a className="text-link" href="#security">Security</a>
          <a className="text-link" href="#network-access">Network access</a>
          <a className="text-link" href="#defaults">{t("settingsSection")}</a>
        </nav>
      </header>
      <div id="security" tabIndex={-1}>
        <SectionCard
          title="Security"
          actions={user && <span className="subtle">Signed in as <strong>{user.username}</strong></span>}
        >
          <form
            className="admin-passkey-form"
            onSubmit={(event) => {
              event.preventDefault();
              registerPasskeyMutation.mutate();
            }}
          >
            <label className="stack-label">
              <span>New passkey label</span>
              <input
                value={passkeyLabel}
                onChange={(event) => setPasskeyLabel(event.target.value)}
                placeholder="Office MacBook"
                required
                maxLength={120}
                disabled={registerPasskeyMutation.isPending}
              />
              <span className="field-help">Shown only in this admin UI.</span>
            </label>
            <button
              type="submit"
              className="primary-button"
              disabled={!passkeyLabel.trim() || registerPasskeyMutation.isPending}
            >
              <KeyRound size={17} aria-hidden="true" />
              {registerPasskeyMutation.isPending ? "Waiting for passkey…" : "Add passkey"}
            </button>
          </form>
          {passkeysQuery.isPending ? (
            <p className="subtle" role="status">Loading passkeys…</p>
          ) : passkeysQuery.error ? (
            <QueryStatePanel
              tone="error"
              title="Could not load passkeys"
              message={passkeysQuery.error.message}
              action={<button className="ghost-button" onClick={() => passkeysQuery.refetch()}>Retry</button>}
            />
          ) : (
            <PasskeyList
              passkeys={passkeysQuery.data}
              isDeleting={deletePasskeyMutation.isPending}
              onDelete={(id) => deletePasskeyMutation.mutate(id)}
            />
          )}
        </SectionCard>
      </div>

      {settingsQuery.isPending ? (
        <QueryStatePanel tone="loading" title="Loading settings" message="Checking network access and defaults." />
      ) : null}
      {settingsQuery.isError ? (
        <QueryStatePanel
          tone="error"
          title="Could not load settings"
          message={settingsQuery.error.message}
          action={<button className="ghost-button" onClick={() => settingsQuery.refetch()}>Retry</button>}
        />
      ) : (
        <form className="admin-settings-form" noValidate onSubmit={saveSettings}>
          <div id="network-access" tabIndex={-1}>
            <SectionCard title="Network access">
              <p className="subtle">
                Enter one IP range per line. Keep your own network in the admin list to avoid losing access.
              </p>
              <div className="form-grid">
                <label>
                  <span>Admin allowed CIDRs</span>
                  <textarea
                    rows={3}
                    className="code-area"
                    spellCheck={false}
                    {...register("admin_allowed_cidrs")}
                    aria-invalid={!!errors.admin_allowed_cidrs}
                  />
                  <span className="field-help">Networks that can open this app and use the admin API.</span>
                  {errors.admin_allowed_cidrs && <span className="field-error">{errors.admin_allowed_cidrs.message}</span>}
                </label>
                <label>
                  <span>Yealink XML allowed CIDRs</span>
                  <textarea
                    rows={3}
                    className="code-area"
                    spellCheck={false}
                    {...register("xml_allowed_cidrs")}
                    aria-invalid={!!errors.xml_allowed_cidrs}
                  />
                  <span className="field-help">Networks where phones can download the XML phonebook.</span>
                  {errors.xml_allowed_cidrs && <span className="field-error">{errors.xml_allowed_cidrs.message}</span>}
                </label>
                <label className="checkbox-row full-span">
                  <input type="checkbox" {...register("debug_enabled")} />
                  <span>
                    <strong>Enable debug logging</strong>
                    <span className="field-help">Record client IPs, forwarded headers and network matches during access checks.</span>
                  </span>
                </label>
              </div>
              <details>
                <summary>Troubleshoot access behind a proxy</summary>
                <p className="subtle">
                  Enable debug logging and compare <code>peer_host</code>, <code>x_forwarded_for</code> and{" "}
                  <code>resolved_client_ip</code>. If the app sees the proxy instead of the client, check that{" "}
                  <code>TRUSTED_PROXY_CIDRS</code> includes your proxy’s address.
                </p>
              </details>
            </SectionCard>
          </div>

          <div id="defaults" tabIndex={-1}>
            <SectionCard title={t("settingsSection")}>
              <p className="subtle">Changes here won’t affect existing sources or export profiles.</p>
              <div className="form-grid">
                <h3 className="form-heading full-span">Sources</h3>
                <label>
                  <span>Default source type</span>
                  <select {...register("default_new_source_type")} aria-invalid={!!errors.default_new_source_type}>
                    <option value="carddav">CardDAV</option>
                    <option value="nextcloud_carddav">Nextcloud Contacts</option>
                    <option value="google">Google Contacts</option>
                  </select>
                  {errors.default_new_source_type && <span className="field-error">{errors.default_new_source_type.message}</span>}
                </label>
                <label>
                  <span>Default merge strategy for new sources</span>
                  <select {...register("default_new_source_merge_strategy")} aria-invalid={!!errors.default_new_source_merge_strategy}>
                    <option value="upsert_only">Import and update only</option>
                    <option value="mirror_source">Mirror source</option>
                  </select>
                  <span className="field-help">Mirroring also deletes local contacts removed from the source.</span>
                  {errors.default_new_source_merge_strategy && (
                    <span className="field-error">{errors.default_new_source_merge_strategy.message}</span>
                  )}
                </label>
                <div className="form-heading full-span">
                  <h3>Exported numbers</h3>
                  <p className="subtle">Separate phone types with commas. List the preferred type first in the priority order.</p>
                </div>
                <label>
                  <span>Default allowed phone types</span>
                  <input {...register("default_profile_allowed_types")} placeholder="mobile,work,main,home" />
                </label>
                <label>
                  <span>Default excluded phone types</span>
                  <input {...register("default_profile_excluded_types")} placeholder="fax" />
                </label>
                <label>
                  <span>Default priority order</span>
                  <input {...register("default_profile_priority_order")} placeholder="mobile,work,main,home,other,custom" />
                </label>
                <label>
                  <span>Default max numbers per contact</span>
                  <input
                    type="number"
                    min={1}
                    max={3}
                    {...register("default_profile_max_numbers_per_contact")}
                    aria-invalid={!!errors.default_profile_max_numbers_per_contact}
                    aria-describedby="number-limit-help"
                  />
                  <span id="number-limit-help" className={errors.default_profile_max_numbers_per_contact ? "field-error" : "field-help"}>
                    Enter a whole number from 1 to 3.
                  </span>
                </label>
                <h3 className="form-heading full-span">Display names</h3>
                <label className="full-span">
                  <span>Default name expression</span>
                  <input
                    {...register("default_profile_name_expression")}
                    aria-invalid={!!errors.default_profile_name_expression}
                    placeholder="{full_name}"
                  />
                  <span className="field-help">Use {"{full_name}"} to show the contact’s full name on the phone.</span>
                  {errors.default_profile_name_expression && <span className="field-error">{errors.default_profile_name_expression.message}</span>}
                </label>
                <label>
                  <span>Default prefix</span>
                  <input {...register("default_profile_prefix")} placeholder="VIP - " />
                </label>
                <label>
                  <span>Default suffix</span>
                  <input {...register("default_profile_suffix")} placeholder=" (HQ)" />
                </label>
              </div>
            </SectionCard>
          </div>
          <p className="subtle">
            These defaults apply to new items only.{" "}
            <a className="text-link" href="/sources">Add a source</a>
            {" or "}
            <a className="text-link" href="/exports">review an export profile</a>.
          </p>
          <div className="form-actions admin-save" data-dirty={isDirty}>
            {Object.keys(errors).length ? <span className="field-error" role="alert">Check the highlighted settings.</span> : null}
            {isDirty && (
              <button
                type="button"
                className="ghost-button"
                onClick={() => resetSettings()}
                disabled={updateMutation.isPending}
              >
                Discard changes
              </button>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={!settingsQuery.data || !isDirty || updateMutation.isPending}
            >
              <Save size={17} aria-hidden="true" />
              {updateMutation.isPending ? "Saving…" : "Save settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
