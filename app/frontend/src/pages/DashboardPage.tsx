import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, BookOpen, BookUser, Cable, ChevronRight, CircleAlert, Clock3, Cloud,
  ContactRound, Copy, FileCode2, History, PhoneCall, Plus, SlidersHorizontal, UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import { formatSourceErrorMessage } from "../features/sources/formatSourceErrorMessage";
import { useToast } from "../hooks/useToast";
import { api } from "../lib/api";
import type { DashboardResponse } from "../types/api";
import "./dashboard.css";

const providers = {
  carddav: { name: "CardDAV", Icon: BookUser },
  google: { name: "Google Contacts", Icon: ContactRound },
  nextcloud_carddav: { name: "Nextcloud Contacts", Icon: Cloud },
};

function nextTask(data: DashboardResponse) {
  if (!data.source_count) {
    return { step: 0, title: "Connect your first source", detail: "Choose where your contacts live to start building your phonebook.", to: "/sources?new=1", action: "Add source" };
  }
  if (data.recent_errors.length || !data.active_source_count) {
    return { step: 0, title: "Check your sources", detail: data.recent_errors.length ? "A source reported an error. Check its connection before syncing again." : "Activate a source to import contacts.", to: "/sources", action: "Review sources" };
  }
  if (!data.contact_count) {
    return { step: 1, title: "Import your contacts", detail: "Check the connection, then start a sync on your source.", to: "/sources", action: "Go to sources" };
  }
  if (!data.export_profile_count) {
    return { step: 2, title: "Set up an export profile", detail: "Choose which contacts and phone numbers to include.", to: "/rules", action: "Set export rules" };
  }
  if (!data.exported_contact_count) {
    return { step: 3, title: "Check your export rules", detail: "No numbers were selected. Check the preview to see which contacts were excluded.", to: "/exports", action: "Review preview" };
  }
  return { step: 4, title: "Your phonebook", detail: "Review the exported contacts and copy the XML URL for your Yealink phone.", to: "/exports", action: "Preview phonebook" };
}

function PhonebookRoute({ data }: { data: DashboardResponse }) {
  const task = nextTask(data);
  const stops = [
    { to: "/sources", label: "Sources", count: data.source_count, Icon: Cable },
    { to: "/contacts", label: "Contacts", count: data.contact_count, Icon: UsersRound },
    { to: "/rules", label: "Profiles", count: data.export_profile_count, Icon: SlidersHorizontal },
    { to: "/exports", label: "Exported", count: data.exported_contact_count, Icon: BookOpen },
    { to: "/exports#setup", label: "Phone setup", Icon: PhoneCall },
  ];
  return (
    <section className="phonebook-route" aria-label="Phonebook setup">
      <div className="route-copy">
        <h2>{task.title}</h2>
        <p>{task.detail}</p>
      </div>
      <Link className="primary-button" to={task.to}>
        {task.step === 0 && !data.source_count && <Plus />}
        {task.action}
        {data.source_count > 0 && <ArrowRight />}
      </Link>
      <ol className="route-stops">
        {stops.map(({ to, label, count, Icon }, index) => (
          <li key={to} className={index < task.step ? "route-past" : undefined}>
            <Link to={to} aria-current={index === task.step ? "step" : undefined}>
              <span className="route-stop"><Icon /></span>
              <span className="route-label">{count !== undefined && <strong>{count.toLocaleString()}</strong>} {label}</span>
              <ChevronRight className="route-chevron" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SourceOverview({ data }: { data: DashboardResponse }) {
  const sources = useQuery({ queryKey: ["sources"], queryFn: api.getSources, enabled: data.source_count > 0 });
  return (
    <SectionCard
      title={data.source_count ? "Contact sources" : "Available sources"}
      actions={data.source_count > 0 && <Link className="text-link" to="/sources">Manage sources <ArrowRight /></Link>}
    >
      {data.source_count === 0 ? (
        Object.entries(providers).map(([type, { name, Icon }]) => (
          <Link className="overview-row" key={type} to={`/sources?new=1&type=${type}`}>
            <Icon /><strong>{name}</strong><ChevronRight />
          </Link>
        ))
      ) : sources.isPending ? (
        <QueryStatePanel title="Loading sources" tone="loading" message="Checking the last sync for each source." />
      ) : sources.error ? (
        <QueryStatePanel title="Could not load sources" tone="error" message={sources.error.message} />
      ) : (
        <>
          <p className="subtle">{data.active_source_count} of {data.source_count} active</p>
          {sources.data.map((source) => {
            const { name, Icon } = providers[source.type];
            return (
              <Link key={source.id} className="overview-row" to="/sources">
                <Icon />
                <div>
                  <strong>{source.name}</strong>
                  <p>{name} · {source.last_successful_sync_at ? new Date(source.last_successful_sync_at).toLocaleString() : "No successful sync yet"}</p>
                </div>
                {source.last_error ? <span className="status-pill status-error">Error</span> : (
                  <span className={`status-pill ${source.is_active ? "status-success" : ""}`}>{source.is_active ? "Active" : "Inactive"}</span>
                )}
              </Link>
            );
          })}
        </>
      )}
    </SectionCard>
  );
}

function PhonebookLinks({ endpoints }: { endpoints: string[] }) {
  const toast = useToast();
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.push("success", "Phonebook URL copied.");
    } catch {
      toast.push("error", "Could not copy automatically. Use the link’s Copy link address option.");
    }
  }
  return (
    <SectionCard title="Phonebook URLs" actions={<Link className="text-link" to="/exports">View exports <ArrowRight /></Link>}>
      {endpoints.length ? (
        <>
          {endpoints.map((path) => {
            const url = new URL(path, window.location.origin);
            const file = url.pathname.split("/").pop();
            return (
              <div key={path} className="overview-row">
                <FileCode2 />
                <a href={url.href} target="_blank" rel="noreferrer" title={url.href}>{file}</a>
                <button className="icon-button" aria-label={`Copy URL for ${file}`} title="Copy URL" onClick={() => copy(url.href)}><Copy /></button>
              </div>
            );
          })}
          {["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) && (
            <p className="subtle">For a desk phone, replace localhost with a server name or IP the phone can reach.</p>
          )}
        </>
      ) : (
        <QueryStatePanel
          title="No phonebook URLs yet"
          message="Each export profile provides a separate XML link."
          action={<Link to="/rules" className="text-link">Create an export profile <ArrowRight /></Link>}
        />
      )}
    </SectionCard>
  );
}

export function DashboardPage() {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: api.getDashboard });
  const { data } = dashboard;
  return (
    <div className="page dashboard">
      <header className="page-header">
        <div>
          <h1>Synchronization status</h1>
          {data && <p><Clock3 /> {data.last_sync ? `Last sync started ${new Date(data.last_sync).toLocaleString()}` : "No sync yet"}</p>}
        </div>
        {data && (data.source_count ? (
          <Link className="ghost-button" to="/sources?new=1"><Plus /> Add source</Link>
        ) : (
          <Link className="ghost-button" to="/exports#setup"><PhoneCall /> Phone setup guide</Link>
        ))}
      </header>
      {dashboard.isPending ? (
        <div className="page-placeholder" role="status" aria-label="Loading dashboard" />
      ) : dashboard.error ? (
        <QueryStatePanel
          title="Could not load dashboard" tone="error" message={dashboard.error.message}
          action={<button className="ghost-button" onClick={() => dashboard.refetch()}>Try again</button>}
        />
      ) : data ? (
        <>
          <PhonebookRoute data={data} />
          {data.recent_errors.length > 0 && (
            <div className="error-box" role="alert">
              <strong><CircleAlert /> Source errors</strong>
              {data.recent_errors.map((error, index) => <p key={index}>{formatSourceErrorMessage(error)}</p>)}
            </div>
          )}
          <div className="dashboard-columns">
            <SourceOverview data={data} />
            <PhonebookLinks endpoints={data.xml_endpoints} />
          </div>
          {data.last_sync && (
            <Link className="history-link" to="/jobs">
              <History /> View sync history and audit logs <ArrowRight />
            </Link>
          )}
        </>
      ) : null}
    </div>
  );
}
