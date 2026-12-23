import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Pencil, Plug, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import { formatSourceErrorMessage } from "../features/sources/formatSourceErrorMessage";
import { sourceLabels } from "../features/sources/formState";
import { SourceForm } from "../features/sources/SourceForm";
import { selectedBooks, useSourceActions, useSourcesPage } from "../features/sources/useSourcesPage";
import type { Source, SourceType } from "../types/api";

function preferredSourceType(): SourceType | undefined {
  const type = new URLSearchParams(window.location.search).get("type");
  return type === "google" || type === "carddav" || type === "nextcloud_carddav" ? type : undefined;
}
import "../features/sources/sources.css";

function SourceRow({
  source,
  justSaved,
  onEdit,
  onDelete,
}: {
  source: Source;
  justSaved: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { test, books, oauth, sync, job, syncing, syncFeedback, busy } = useSourceActions(source);
  const row = useRef<HTMLElement>(null);
  const google = source.type === "google";
  const needsAuthorization = google && !source.credential_summary.google_refresh_token_configured;
  const selected = selectedBooks(source.addressbooks);
  const hasBooks = !google && selected.length > 0;
  const firstSync = !source.last_successful_sync_at && job?.status !== "success";
  const verify = !needsAuthorization && (firstSync || justSaved) && !test.data?.ok && !hasBooks;
  const load = !google && !hasBooks && test.data?.ok;
  const connectionError = test.error?.message ?? (test.data && !test.data.ok ? test.data.message : null);
  const error = connectionError || oauth.error?.message || books.error?.message;
  const lastError = job?.error_message ?? source.last_error;
  const canViewContacts = !firstSync && !syncing;

  useEffect(() => {
    if (justSaved) row.current?.focus();
  }, [justSaved]);

  return (
    <article
      className="list-card source-row"
      ref={row}
      tabIndex={-1}
      aria-labelledby={`source-${source.id}`}
    >
      <div className="list-card-header">
        <div>
          <div className="source-title">
            <strong id={`source-${source.id}`}>{source.name}</strong>
            <span className={`status-pill ${source.is_active ? "status-success" : "status-muted"}`}>
              {source.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="subtle">
            {sourceLabels[source.type]} · {source.last_successful_sync_at
              ? `Last sync: ${new Date(source.last_successful_sync_at).toLocaleString()}`
              : "No successful sync yet"}
          </p>
        </div>
        <div className="button-row">
          <button className="ghost-button" onClick={onEdit} disabled={busy}>
            <Pencil size={16} aria-hidden="true" />Edit
          </button>
          <button
            className={firstSync && (hasBooks || (google && !needsAuthorization)) ? "primary-button" : "ghost-button"}
            disabled={busy || needsAuthorization}
            onClick={() => sync.mutate()}
          >
            <RefreshCw size={16} aria-hidden="true" />{syncing ? "Sync running…" : "Start sync"}
          </button>
        </div>
      </div>

      {syncFeedback ? (
        <div className={syncFeedback.tone === "error" ? "error-box" : "info-box"} role="status">
          {formatSourceErrorMessage(syncFeedback.message)}
          {job?.status === "pending" || job?.status === "running" ? (
            <> <a className="text-link" href="/jobs">View jobs <ArrowRight size={15} aria-hidden="true" /></a></>
          ) : null}
        </div>
      ) : null}
      {lastError && job?.status !== "success" && !syncing ? (
        <div className="error-box">{formatSourceErrorMessage(lastError)}</div>
      ) : null}
      {canViewContacts ? (
        <a className="text-link" href="/contacts">View contacts <ArrowRight size={15} aria-hidden="true" /></a>
      ) : null}

      <details open={firstSync || needsAuthorization || justSaved || Boolean(lastError)}>
        <summary>
          {google ? "Google connection" : "Connection and address books"}
          {hasBooks ? ` (${selected.length} of ${source.addressbooks.length} selected)` : null}
        </summary>
        <div className="stack source-connection">
          {needsAuthorization ? (
            <p className="subtle">Authorize read-only access to Google Contacts before your first sync.</p>
          ) : test.data?.ok ? (
            <p role="status" className="subtle">
              Connection verified. {load ? "Load address books to choose which contacts to import." : "Start a sync to import contacts."}
            </p>
          ) : verify ? (
            <p className="subtle">Test the connection before importing contacts. A test doesn’t start a sync.</p>
          ) : null}
          <div className="button-row">
            {google ? (
              <button
                className={needsAuthorization ? "primary-button" : "ghost-button"}
                disabled={busy}
                onClick={() => oauth.mutate()}
              >
                <ExternalLink size={16} aria-hidden="true" />
                {oauth.isPending ? "Opening Google…" : needsAuthorization ? "Authorize Google" : "Reconnect Google"}
              </button>
            ) : null}
            <button
              className={verify ? "primary-button" : "ghost-button"}
              disabled={busy || needsAuthorization}
              onClick={() => test.mutate()}
            >
              <Plug size={16} aria-hidden="true" />{test.isPending ? "Testing…" : "Test connection"}
            </button>
            {!google ? (
              <button
                className={load ? "primary-button" : "ghost-button"}
                disabled={busy}
                onClick={() => books.mutate("discover")}
              >
                <BookOpen size={16} aria-hidden="true" />
                {books.isPending && books.variables === "discover" ? "Loading…" : "Load address books"}
              </button>
            ) : null}
          </div>
          {error ? <div className="error-box" role="alert">{formatSourceErrorMessage(error)}</div> : null}
          {oauth.data && needsAuthorization ? (
            <p className="subtle">
              No new tab?{" "}
              <a className="text-link" href={oauth.data.authorization_url} target="_blank" rel="noreferrer">
                Continue to Google <ExternalLink size={15} aria-hidden="true" />
              </a>
            </p>
          ) : null}
          {hasBooks ? (
            <fieldset className="source-books">
              <legend>Address books to sync</legend>
              <p className="subtle" role="status">
                {books.isPending && books.variables !== "discover"
                  ? "Saving selection…"
                  : "Keep at least one selected. Changes save automatically."}
              </p>
              <div className="source-book-options">
                {source.addressbooks.map((book) => {
                  const checked = selected.includes(book);
                  return (
                    <label className="checkbox-row" key={book.href}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={busy || (checked && selected.length === 1)}
                        onChange={() => books.mutate(source.addressbooks.map((item) => ({
                          ...item,
                          is_selected: item === book ? !checked : selected.includes(item),
                        })))}
                      />
                      <span>{book.display_name || book.href}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : !google ? (
            <p className="subtle">Without a selection, sync imports all address books.</p>
          ) : null}
          {source.notes ? <p>{source.notes}</p> : null}
          {source.tags.length ? (
            <div className="chip-row">{source.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}</div>
          ) : null}
          <div className="source-settings">
            <p className="subtle">
              {source.credential_summary.merge_strategy === "mirror_source"
                ? "Mirror source: sync deletes local contacts missing from the source."
                : "Import and update only. Sync keeps existing local contacts."}
            </p>
            <button className="danger-button" onClick={onDelete} disabled={busy}>
              <Trash2 size={16} aria-hidden="true" />Delete
            </button>
          </div>
        </div>
      </details>
    </article>
  );
}

export function SourcesPage({
  initialCreate = false,
  onCloseCreate,
}: {
  initialCreate?: boolean;
  onCloseCreate?: () => void;
}) {
  const {
    appSettingsQuery,
    closeEditor,
    deleteMutation,
    editing,
    editor,
    openEditor,
    pendingDelete,
    saveMutation,
    setPendingDelete,
    sourcesQuery,
  } = useSourcesPage(initialCreate, onCloseCreate);
  const sources = sourcesQuery.data ?? [];

  if (editor) {
    return (
      <div className="page source-editor">
        <header className="page-header">
          <div>
            <h1>{editing ? "Edit source" : "Add source"}</h1>
            <p>{editing ? editing.name : "Connect an account to import its contacts."}</p>
          </div>
          <button className="ghost-button" onClick={closeEditor} disabled={saveMutation.isPending}>
            <ArrowLeft size={16} aria-hidden="true" />Back to sources
          </button>
        </header>
        <SectionCard title="Source details">
          {!editing && appSettingsQuery.isPending ? (
            <QueryStatePanel message="Loading your defaults." title="Preparing source form" tone="loading" />
          ) : !editing && appSettingsQuery.error ? (
            <QueryStatePanel
              message={appSettingsQuery.error.message}
              title="Could not load source defaults"
              tone="error"
              action={<button className="ghost-button" onClick={() => appSettingsQuery.refetch()}>Try again</button>}
            />
          ) : (
            <SourceForm
              key={`${editing?.id ?? "new"}-${preferredSourceType() ?? "default"}`}
              source={editing}
              defaults={appSettingsQuery.data}
              preferredType={editing ? undefined : preferredSourceType()}
              submitLabel={editing ? "Update source" : "Create source"}
              onSubmit={saveMutation.mutate}
              onCancel={closeEditor}
              saving={saveMutation.isPending}
              saveError={saveMutation.error?.message}
            />
          )}
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Sources</h1>
          <p>Manage connections and sync contacts from your address books.</p>
        </div>
        {sourcesQuery.isSuccess && !sources.length ? null : (
          <button className="primary-button" onClick={() => openEditor("new")}>
            <Plus size={17} aria-hidden="true" />Add source
          </button>
        )}
      </header>
      <SectionCard title="Configured sources">
        {sourcesQuery.isPending ? (
          <QueryStatePanel message="Checking connections and sync history." title="Loading sources" tone="loading" />
        ) : sourcesQuery.error ? (
          <QueryStatePanel
            message={sourcesQuery.error.message}
            title="Could not load sources"
            tone="error"
            action={<button className="ghost-button" onClick={() => sourcesQuery.refetch()}>Try again</button>}
          />
        ) : sources.length ? (
          sources.map((source) => (
            <SourceRow
              key={source.id}
              source={source}
              justSaved={saveMutation.data?.id === source.id}
              onEdit={() => openEditor(source)}
              onDelete={() => setPendingDelete(source)}
            />
          ))
        ) : (
          <QueryStatePanel
            message="Add Google Contacts, CardDAV or Nextcloud Contacts to start your first import."
            title="No sources configured yet"
            action={(
              <button className="primary-button" onClick={() => openEditor("new")}>
                <Plus size={17} aria-hidden="true" />Add source
              </button>
            )}
          />
        )}
      </SectionCard>
      <ConfirmDialog
        confirmLabel="Delete source"
        isConfirming={deleteMutation.isPending}
        message={
          pendingDelete
            ? `Delete ${pendingDelete.name}? This removes its local contacts, settings and links to past jobs.`
            : ""
        }
        onCancel={() => {
          if (!deleteMutation.isPending) setPendingDelete(null);
        }}
        onConfirm={() => {
          if (pendingDelete && !deleteMutation.isPending) {
            deleteMutation.mutate(pendingDelete.id);
          }
        }}
        open={Boolean(pendingDelete)}
        title="Delete source"
        tone="danger"
      />
    </div>
  );
}
