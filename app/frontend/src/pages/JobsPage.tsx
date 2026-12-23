import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronDown, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import { api } from "../lib/api";
import type { LogsResponse, SyncJob } from "../types/api";
import "./admin.css";

const PAGE_SIZE = 10;

function label(value: string) {
  return value.replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase());
}

function timestamp(value: string) {
  return <time dateTime={value}>{new Date(value).toLocaleString()}</time>;
}

function isActive(job: SyncJob) {
  return job.status === "pending" || job.status === "running";
}

function JobRow({ job, source }: { job: SyncJob; source: string }) {
  const entries = Object.entries(job.summary);
  const tone = job.status === "success" ? "success" : job.status === "failed" ? "error" : "muted";

  return (
    <article className="list-card admin-job">
      <details>
        <summary>
          <span>
            <strong>{source}</strong>
            <span className="subtle">
              {label(job.trigger_type)} · {job.started_at ? timestamp(job.started_at) : "Not started yet"}
            </span>
          </span>
          <span className={`status-pill status-${tone}`}>{label(job.status)}</span>
          <ChevronDown aria-hidden="true" />
        </summary>
        <div className="stack">
          {entries.length || job.finished_at ? (
            <dl className="admin-facts">
              {entries.map(([key, value]) => (
                <div key={key}>
                  <dt>{label(key)}</dt>
                  <dd>
                    {key === "merge_strategy" && typeof value === "string"
                      ? value === "upsert_only" ? "Import and update only" : label(value)
                      : typeof value === "string" || typeof value === "number" ? String(value) : JSON.stringify(value)}
                  </dd>
                </div>
              ))}
              {job.finished_at && <div><dt>Finished</dt><dd>{timestamp(job.finished_at)}</dd></div>}
            </dl>
          ) : !job.error_message ? (
            <p className="subtle">{isActive(job) ? "Waiting for sync results…" : "No summary recorded for this job."}</p>
          ) : null}
          {job.events.length ? (
            <ul className="admin-job-events">
              {job.events.map((event) => (
                <li key={event.id}>
                  <strong className={event.level === "error" ? "admin-log-error" : undefined}>{label(event.level)}</strong>
                  {" "}
                  {event.message}
                </li>
              ))}
            </ul>
          ) : null}
          {job.status === "failed" && (
            <Link className="text-link" to="/sources">Check source settings <ArrowRight aria-hidden="true" /></Link>
          )}
          {job.status === "success" && (
            <Link className="text-link" to="/contacts">View contacts <ArrowRight aria-hidden="true" /></Link>
          )}
        </div>
      </details>
      {job.error_message && <div className="error-box">{job.error_message}</div>}
    </article>
  );
}

function ActivityList({
  logs,
  sources,
  jobSources,
}: {
  logs: LogsResponse;
  sources: Map<string, string>;
  jobSources: Map<string, string>;
}) {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const activity = [
    ...logs.audit_logs.map((entry) => {
      const name = entry.payload.name ?? entry.payload.full_name ?? entry.payload.label ?? entry.payload.username;
      const entity = typeof name === "string" ? name : sources.get(entry.entity_id);
      return {
        id: `audit-${entry.id}`,
        type: "audit",
        title: label(entry.action),
        context: [label(entry.entity_type), entity].filter(Boolean).join(" · "),
        date: entry.created_at,
        error: entry.action === "sync_failed",
      };
    }),
    ...logs.job_events.map((entry) => ({
      id: `event-${entry.id}`,
      type: "events",
      title: entry.message,
      context: [label(entry.level), jobSources.get(entry.sync_job_id)].filter(Boolean).join(" · "),
      date: entry.created_at,
      error: entry.level === "error",
    })),
  ].filter((entry) => filter === "all" || entry.type === filter)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  return (
    <div className="stack">
      <select
        aria-label="Activity type"
        value={filter}
        onChange={(event) => {
          setFilter(event.target.value);
          setLimit(PAGE_SIZE);
        }}
      >
        <option value="all">All activity</option>
        <option value="audit">Audit log</option>
        <option value="events">Job events</option>
      </select>
      {activity.slice(0, limit).map((entry) => (
        <article key={entry.id} className="list-card">
          <strong className={entry.error ? "admin-log-error" : undefined}>{entry.title}</strong>
          <p className="subtle">{entry.context} · {timestamp(entry.date)}</p>
        </article>
      ))}
      {!activity.length && <p className="subtle" role="status">No entries of this type yet.</p>}
      {activity.length > limit && (
        <button className="ghost-button" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more activity</button>
      )}
    </div>
  );
}

export function JobsPage() {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: api.getJobs,
    refetchOnMount: "always",
    refetchInterval: (query) => query.state.data?.some(isActive) ? 5000 : false,
  });
  const logsQuery = useQuery({ queryKey: ["logs"], queryFn: api.getLogs, refetchOnMount: "always" });
  const sourcesQuery = useQuery({ queryKey: ["sources"], queryFn: api.getSources });
  const jobs = jobsQuery.data ?? [];
  const logs = logsQuery.data;
  const sources = new Map(sourcesQuery.data?.map((source) => [source.id, source.name]));
  const jobSources = new Map(jobs.map((job) => [
    job.id,
    job.source_id ? sources.get(job.source_id) ?? `Source ${job.source_id.slice(0, 8)}` : "Unknown source",
  ]));
  const refreshing = jobsQuery.isFetching || logsQuery.isFetching || sourcesQuery.isFetching;
  const active = jobs.some(isActive);
  const wasActive = useRef(active);
  const { refetch: refetchLogs } = logsQuery;

  useEffect(() => {
    if (wasActive.current && !active) void refetchLogs();
    wasActive.current = active;
  }, [active, refetchLogs]);

  return (
    <div className="page admin-history">
      <header className="page-header">
        <div>
          <h1>Sync history</h1>
          {active && <p role="status">Sync in progress. Job status updates every 5 seconds.</p>}
        </div>
        <button
          className="ghost-button"
          disabled={refreshing}
          onClick={() => {
            void jobsQuery.refetch();
            void refetchLogs();
            void sourcesQuery.refetch();
          }}
        >
          <RefreshCw aria-hidden="true" /> Refresh
        </button>
      </header>
      <div className="two-column">
        <SectionCard
          title="Sync jobs"
          actions={jobs.length ? <Link className="text-link" to="/sources">Manage sources <ArrowRight aria-hidden="true" /></Link> : null}
        >
          <div className="stack">
            {sourcesQuery.error && jobs.length ? (
              <p className="subtle">Source names could not be loaded. Job IDs are shown instead.</p>
            ) : null}
            {jobsQuery.error && (
              <QueryStatePanel
                message={jobsQuery.error.message}
                title="Could not load jobs"
                tone="error"
                action={<button className="ghost-button" onClick={() => jobsQuery.refetch()}>Retry jobs</button>}
              />
            )}
            {jobsQuery.isPending ? (
              <QueryStatePanel message="Checking sync history." title="Loading jobs" tone="loading" />
            ) : jobs.length ? (
              <>
                {jobs.slice(0, limit).map((job) => (
                  <JobRow key={job.id} job={job} source={jobSources.get(job.id) ?? "Unknown source"} />
                ))}
                {jobs.length > limit && (
                  <button className="ghost-button" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more jobs</button>
                )}
              </>
            ) : !jobsQuery.error ? (
              <QueryStatePanel
                title="No jobs yet"
                message="Start a sync from Sources to import contacts and see the result here."
                action={<Link className="primary-button" to="/sources">Go to sources <ArrowRight aria-hidden="true" /></Link>}
              />
            ) : null}
          </div>
        </SectionCard>
        <SectionCard title="Audit log and events">
          <div className="stack">
            {logsQuery.error && (
              <QueryStatePanel
                message={logsQuery.error.message}
                title="Could not load logs"
                tone="error"
                action={<button className="ghost-button" onClick={() => refetchLogs()}>Retry logs</button>}
              />
            )}
            {logsQuery.isPending ? (
              <QueryStatePanel message="Checking recent activity." title="Loading logs" tone="loading" />
            ) : logs && (logs.audit_logs.length || logs.job_events.length) ? (
              <ActivityList logs={logs} sources={sources} jobSources={jobSources} />
            ) : !logsQuery.error ? (
              <QueryStatePanel message="Admin changes and sync events will appear here." title="No logs yet" />
            ) : null}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
