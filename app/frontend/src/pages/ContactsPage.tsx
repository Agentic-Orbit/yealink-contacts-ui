import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable, dataTableFeatures } from "../components/DataTable";
import { Dialog } from "../components/Dialog";
import { QueryStatePanel } from "../components/QueryStatePanel";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useToast } from "../hooks/useToast";
import { api } from "../lib/api";
import type { Contact } from "../types/api";
import "./contacts.css";

const columnHelper = createColumnHelper<typeof dataTableFeatures, Contact>();
const PAGE_SIZE = 25;

function ContactName({ contact }: { contact: Contact }) {
  const name = contact.full_name || "Unnamed";
  const email = contact.emails.find(({ is_primary }) => is_primary) ?? contact.emails[0];
  return (
    <div className="contact-name">
      <span className="avatar" aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
      <div>
        <strong>{name}</strong>
        {email && <p className="subtle">{email.value}</p>}
      </div>
    </div>
  );
}

export function ContactsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [sourceId, setSourceId] = useState("");
  const sources = useQuery({ queryKey: ["sources"], queryFn: api.getSources });
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(0);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Contact | null>(null);
  const contactsQuery = useQuery({
    queryKey: ["contacts", debouncedSearch, page, sourceId],
    queryFn: () => api.getContacts(debouncedSearch, sourceId, { offset: page * PAGE_SIZE, limit: PAGE_SIZE }),
  });
  const selectedContactQuery = useQuery({
    queryKey: ["contact", selectedContactId],
    queryFn: () => api.getContact(selectedContactId as string),
    enabled: Boolean(selectedContactId),
  });
  const data = contactsQuery.data;
  const selectedContact = selectedContactQuery.data;
  const filtered = Boolean(debouncedSearch || sourceId);
  const hasPreviousPage = page > 0;
  const hasNextPage = ((data?.offset ?? 0) + (data?.items.length ?? 0)) < (data?.total ?? 0);
  const deleteMutation = useMutation({
    mutationFn: api.deleteContact,
    onSuccess: async () => {
      toast.push("success", "Contact deleted.");
      setSelectedContactId(null);
      setPendingDelete(null);
      if (data?.items.length === 1 && page > 0) setPage(page - 1);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["contacts"] }),
        queryClient.invalidateQueries({ queryKey: ["contact"] }),
        queryClient.invalidateQueries({ queryKey: ["exports"] }),
        queryClient.invalidateQueries({ queryKey: ["preview"] }),
      ]);
    },
    onError: () => setPendingDelete(null),
  });

  const columns = useMemo<ColumnDef<typeof dataTableFeatures, Contact, any>[]>(
    () => [
      columnHelper.accessor("full_name", { header: "Name", cell: (info) => <ContactName contact={info.row.original} /> }),
      columnHelper.accessor("organization", { header: "Organization", cell: (info) => info.getValue() ?? "—" }),
      columnHelper.display({
        id: "groups",
        header: "Groups",
        cell: (info) => (
          <div className="chip-row">
            {!info.row.original.groups.length && "—"}
            {info.row.original.groups.map((group) => (
              <span key={group} className="chip">
                {group}
              </span>
            ))}
          </div>
        ),
      }),
      columnHelper.display({
        id: "phones",
        header: "Numbers",
        cell: (info) => info.row.original.phone_numbers.map((phone) => phone.normalized_e164 || phone.value).join(", ") || "—",
      }),
      columnHelper.display({
        id: "duplicates",
        header: "Duplicates",
        cell: (info) => info.row.original.duplicate_hints.length || "—",
      }),
      columnHelper.display({
        id: "actions",
        header: "",
        cell: (info) => (
          <button className="text-link" onClick={() => setSelectedContactId(info.row.original.id)}>
            Details <ChevronRight />
          </button>
        ),
      }),
    ],
    [],
  );

  return (
    <div className="page contacts">
      <header className="page-header">
        <div>
          <h1>Contacts</h1>
          <p>Review imported numbers, groups and possible duplicates.</p>
        </div>
      </header>
      <section className="section-card" aria-label="Contact directory">
        <div className="directory-toolbar">
          <label className="input-with-icon">
            <Search />
            <input
              type="search"
              aria-label="Search contacts"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(0); }}
              placeholder="Name, organization, note"
            />
          </label>
          <select
            aria-label="Filter by source"
            value={sourceId}
            onChange={(event) => { setSourceId(event.target.value); setPage(0); }}
            disabled={!sources.data?.length && !sourceId}
          >
            <option value="">All sources</option>
            {sources.data?.map((source) => <option value={source.id} key={source.id}>{source.name}</option>)}
          </select>
        </div>
        {contactsQuery.isPending ? (
          <QueryStatePanel
            message="Loading normalized contacts, duplicate hints, and source data."
            title="Loading contacts"
            tone="loading"
          />
        ) : contactsQuery.error ? (
          <QueryStatePanel
            message={(contactsQuery.error as Error).message}
            title="Could not load contacts"
            tone="error"
            action={<button className="ghost-button" onClick={() => contactsQuery.refetch()}>Try again</button>}
          />
        ) : !data?.items.length ? (
          <QueryStatePanel
            title={filtered ? "No matching contacts" : page > 0 ? "No contacts on this page" : "No contacts yet"}
            message={filtered ? "Try another name or select a different source." : "Start a sync on a connected source to import contacts."}
            action={filtered || page > 0 ? (
              <button className="ghost-button" onClick={() => { setSearch(""); setSourceId(""); setPage(0); }}>Show all contacts</button>
            ) : <Link className="primary-button" to="/sources">Go to sources</Link>}
          />
        ) : (
          <div className="stack">
            <DataTable
              caption="Imported contacts"
              columns={columns}
              data={data.items}
            />
            <div className="button-row pagination-row">
              <button className="ghost-button" aria-label="Previous page" disabled={!hasPreviousPage} onClick={() => setPage((current) => Math.max(current - 1, 0))}>
                <ChevronLeft /> <span>Previous</span>
              </button>
              <span className="subtle" aria-live="polite">
                Showing {data.items.length} of {data.total} contact(s)
              </span>
              <button className="ghost-button" aria-label="Next page" disabled={!hasNextPage} onClick={() => setPage((current) => current + 1)}>
                <span>Next</span> <ChevronRight />
              </button>
            </div>
          </div>
        )}
      </section>
      {selectedContactId && (
        <Dialog label="Contact details" className="contact-drawer" onDismiss={() => setSelectedContactId(null)}>
          <div className="dialog-body">
            <header className="section-header">
              <h2>Contact details</h2>
              <button className="icon-button" aria-label="Close details" onClick={() => setSelectedContactId(null)}><X /></button>
            </header>
        {selectedContactQuery.isPending ? (
          <QueryStatePanel
            message="Loading the selected contact payload and normalized fields."
            title="Loading contact details"
            tone="loading"
          />
        ) : selectedContactQuery.error ? (
          <QueryStatePanel
            message={(selectedContactQuery.error as Error).message}
            title="Could not load contact details"
            tone="error"
          />
        ) : selectedContact ? (
          <div className="stack">
            <ContactName contact={selectedContact} />
            <dl className="contact-properties">
              <dt>Organization</dt><dd>{selectedContact.organization || "—"}</dd>
              <dt>Source</dt><dd>{sources.data?.find((s) => s.id === selectedContact.source_id)?.name || selectedContact.source_id}</dd>
              <dt>Groups</dt><dd>{selectedContact.groups.join(", ") || "—"}</dd>
              <dt>Numbers</dt>
              <dd>{selectedContact.phone_numbers.length ? selectedContact.phone_numbers.map((phone) => (
                <div key={phone.id}>{phone.normalized_e164 || phone.value} <span className="subtle">({phone.type})</span></div>
              )) : "—"}</dd>
              <dt>Possible duplicates</dt><dd>{selectedContact.duplicate_hints.length}</dd>
              {selectedContact.notes && <><dt>Notes</dt><dd>{selectedContact.notes}</dd></>}
            </dl>
            <details>
              <summary>Original source data</summary>
              <textarea aria-label="Raw payload" className="code-area" readOnly rows={12} value={JSON.stringify(selectedContact.raw_payload, null, 2)} />
            </details>
            {deleteMutation.error && <div className="error-box" role="alert">{deleteMutation.error.message}</div>}
            <div className="button-row">
              <button
                className="danger-button"
                onClick={() => { deleteMutation.reset(); setPendingDelete(selectedContact); }}
              >
                <Trash2 /> Delete contact
              </button>
            </div>
          </div>
        ) : null}
          </div>
        </Dialog>
      )}
      <ConfirmDialog
        confirmLabel="Delete contact"
        isConfirming={deleteMutation.isPending}
        message={
          pendingDelete
            ? `Delete ${pendingDelete.full_name || pendingDelete.id}? This removes the local normalized record and updates export previews.`
            : ""
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteMutation.mutate(pendingDelete.id);
          }
        }}
        open={Boolean(pendingDelete)}
        title="Delete contact"
        tone="danger"
      />
    </div>
  );
}
