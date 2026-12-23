import { useQuery } from "@tanstack/react-query";
import { CodeXml, Copy, ExternalLink, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useInRouterContext, useLocation, useSearchParams } from "react-router-dom";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import "../features/exportProfiles/exports.css";
import { useToast } from "../hooks/useToast";
import { api } from "../lib/api";
import type { ExportPreviewResponse, ExportProfile } from "../types/api";

const PREVIEW_LIMIT = 50;

function phonebookUrl(profile: ExportProfile) {
  const origin = typeof window !== "undefined" ? window.location.origin : api.apiBase;
  return /^https?:\/\//.test(origin) ? `${origin}/api/yealink/phonebook/${profile.slug}.xml` : profile.xml_url;
}

export function ExportsPage() {
  const [profileId, setProfileId] = useState(() => new URLSearchParams(window.location.search).get("profile") ?? "");
  return useInRouterContext() ? (
    <RoutedExports />
  ) : (
    <ExportsView
      profileId={profileId}
      onSelect={setProfileId}
      showSetup={window.location.hash === "#setup"}
      newProfile={<a className="primary-button" href="/rules?new"><Plus aria-hidden="true" /> New profile</a>}
    />
  );
}

function RoutedExports() {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  return (
    <ExportsView
      profileId={params.get("profile") ?? ""}
      onSelect={(id) => setParams(id ? { profile: id } : {}, { replace: true, preventScrollReset: true })}
      showSetup={hash === "#setup"}
      newProfile={<Link className="primary-button" to="/rules?new"><Plus aria-hidden="true" /> New profile</Link>}
    />
  );
}

function ExportsView({ profileId, onSelect, showSetup, newProfile }: {
  profileId: string;
  onSelect: (id: string) => void;
  showSetup: boolean;
  newProfile: ReactNode;
}) {
  const setup = useRef<HTMLDetailsElement>(null);
  const profilesQuery = useQuery({ queryKey: ["profiles"], queryFn: api.getProfiles });
  const profiles = profilesQuery.data ?? [];
  const selected = profiles.find((profile) => profile.id === profileId);
  const previewQuery = useQuery({
    queryKey: ["preview", selected?.id, false],
    queryFn: () => api.getPreview(selected?.id, { previewLimit: PREVIEW_LIMIT, includeXml: false }),
    enabled: profiles.length > 0,
  });
  const loading = profilesQuery.isPending || (profiles.length > 0 && previewQuery.isPending);

  useEffect(() => {
    if (showSetup && !loading && setup.current) {
      setup.current.open = true;
      setup.current.scrollIntoView?.({ block: "start" });
    }
  }, [showSetup, loading]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Export preview</h1>
          <p>Check contacts and copy the phonebook URL for your Yealink phones.</p>
        </div>
        <label className="stack-label export-profile-picker">
          Profile
          <select disabled={!profiles.length} value={selected?.id ?? ""} onChange={(event) => onSelect(event.target.value)}>
            <option value="">Automatic preview</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>{profile.name}</option>
            ))}
          </select>
        </label>
      </header>
      {profilesQuery.isPending ? (
        <QueryStatePanel title="Loading export profiles" message="Fetching phonebook URLs." tone="loading" />
      ) : profilesQuery.error ? (
        <QueryStatePanel
          title="Could not load export profiles"
          message={profilesQuery.error.message}
          tone="error"
          action={<button className="ghost-button" onClick={() => void profilesQuery.refetch()}>Try again</button>}
        />
      ) : !profiles.length ? (
        <section className="section-card">
          <QueryStatePanel
            title="No export profiles yet"
            message="Create an export profile to preview contacts and get a Yealink phonebook URL."
            action={newProfile}
          />
        </section>
      ) : (
        <>
          {profileId && !selected ? (
            <p className="warning-box">This profile is unavailable. Showing the automatic preview.</p>
          ) : null}
          <div className="two-column export-overview">
            <SectionCard title="Contacts">
              {previewQuery.isPending ? (
                <QueryStatePanel title="Loading preview" message="Applying phonebook rules." tone="loading" />
              ) : previewQuery.error ? (
                <QueryStatePanel
                  title="Could not load the preview"
                  message={previewQuery.error.message}
                  tone="error"
                  action={<button className="ghost-button" onClick={() => void previewQuery.refetch()}>Try again</button>}
                />
              ) : (
                <ContactPreview key={selected?.id} preview={previewQuery.data} />
              )}
            </SectionCard>
            <SectionCard
              title="Phonebook URLs"
              actions={
                <a className="text-link" href="#setup" onClick={() => { if (setup.current) setup.current.open = true; }}>
                  Setup guide
                </a>
              }
            >
              <PhonebookLinks key={selected?.id} profiles={profiles} selected={selected} />
            </SectionCard>
          </div>
          <GeneratedXml key={selected?.id} profile={selected} />
        </>
      )}
      <details className="section-card phonebook-setup" id="setup" ref={setup}>
        <summary>How to connect Yealink</summary>
        <SetupGuide profile={selected} />
      </details>
    </div>
  );
}

function ContactPreview({ preview }: { preview: ExportPreviewResponse }) {
  const [group, setGroup] = useState<"exported" | "discarded">("exported");
  const items = preview[group];
  const total = group === "exported" ? preview.exported_total : preview.discarded_total;
  return (
    <div className="stack">
      <div className="export-group" role="group" aria-label="Preview contacts">
        <button aria-pressed={group === "exported"} onClick={() => setGroup("exported")}>
          Exported ({preview.exported_total})
        </button>
        <button aria-pressed={group === "discarded"} onClick={() => setGroup("discarded")}>
          Discarded ({preview.discarded_total})
        </button>
      </div>
      {preview.preview_limit && total > items.length ? (
        <p className="subtle">Showing the first {items.length} {group} contacts out of {total}.</p>
      ) : null}
      {items.length ? (
        <div key={group} className="stack export-scroll" aria-label={`${group} contacts`} role="region" tabIndex={0}>
          {items.map((item) => (
            <article className="list-card" key={item.contact_id}>
              {group === "exported" ? (
                <div className="list-card-header">
                  <strong>{item.display_name || item.original_name || "Unnamed"}</strong>
                  <span className="export-numbers">
                    {item.selected_numbers.map((phone) => phone.normalized_e164 || phone.value).join(", ")}
                  </span>
                </div>
              ) : (
                <strong>{item.original_name || "Unnamed"}</strong>
              )}
              <p className="subtle">{item.explanation.reasons.join(" · ")}</p>
            </article>
          ))}
        </div>
      ) : (
        <QueryStatePanel
          title={`No ${group} contacts`}
          message={
            group === "exported"
              ? "No contacts are currently exported by this profile."
              : "No contacts are currently being discarded for this profile."
          }
        />
      )}
    </div>
  );
}

function PhonebookLinks({ profiles, selected }: { profiles: ExportProfile[]; selected?: ExportProfile }) {
  const toast = useToast();
  const ordered = selected ? [selected, ...profiles.filter((profile) => profile.id !== selected.id)] : profiles;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:|\/)/i.test(phonebookUrl(ordered[0]));

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.push("success", "URL copied to clipboard.");
    } catch {
      toast.push("error", "Failed to copy URL.");
    }
  }

  return (
    <div className="stack">
      {isLocal ? (
        <p className="warning-box">
          <code>localhost</code> only works in the browser on this machine. For a real Yealink phone, the URL must be reachable via hostname or LAN IP.
        </p>
      ) : null}
      <div className="stack export-scroll" aria-label="Phonebook URLs" role="region" tabIndex={0}>
        {ordered.map((profile) => {
          const url = phonebookUrl(profile);
          return (
            <article key={profile.id} className="list-card" aria-label={profile.name}>
              <div className="export-profile-name">
                <strong>{profile.name}</strong>
                <span className={`status-pill ${profile.is_active ? "status-success" : "status-muted"}`}>
                  {profile.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              {profile.description ? <p className="subtle">{profile.description}</p> : null}
              <code className="phonebook-url">{url.split("/").map((part, index) => <span key={`${part}-${index}`}>{index ? "/" : ""}{part}<wbr /></span>)}</code>
              <div className="button-row">
                <button className="ghost-button" onClick={() => void copyText(url)}>
                  <Copy aria-hidden="true" /> Copy URL
                </button>
                <a className="text-link" href={url} target="_blank" rel="noreferrer">
                  Open XML <ExternalLink aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function GeneratedXml({ profile }: { profile?: ExportProfile }) {
  const [visible, setVisible] = useState(false);
  const xml = useQuery({
    queryKey: ["preview", profile?.id, true],
    queryFn: () => api.getPreview(profile?.id, { previewLimit: PREVIEW_LIMIT, includeXml: true }),
    enabled: visible,
  });

  return (
    <SectionCard
      title="Generated XML"
      actions={
        <button className="ghost-button" aria-expanded={visible} onClick={() => setVisible(!visible)}>
          <CodeXml aria-hidden="true" /> {visible ? "Hide XML" : "Load generated XML"}
        </button>
      }
    >
      <div className="stack">
        <p className="subtle">
          {profile
            ? `View the full XML that Yealink fetches for ${profile.name}.`
            : "The XML preview below reflects the backend's automatic/default profile selection. Choose a specific profile above to inspect a fixed profile export."}
        </p>
        {visible && (
          xml.isPending ? (
            <QueryStatePanel title="Loading XML" message="Generating the full phonebook." tone="loading" />
          ) : xml.error || !xml.data.generated_xml ? (
            <QueryStatePanel
              title="Could not load generated XML"
              message={xml.error?.message ?? "The phonebook response did not contain XML."}
              tone="error"
              action={<button className="ghost-button" onClick={() => void xml.refetch()}>Try again</button>}
            />
          ) : (
            <textarea className="code-area" aria-label="Generated XML" value={xml.data.generated_xml} readOnly rows={20} />
          )
        )}
      </div>
    </SectionCard>
  );
}

function SetupGuide({ profile }: { profile?: ExportProfile }) {
  return (
    <div className="stack">
      <p>
        Yealink phones fetch the XML over HTTP or HTTPS. This app doesn’t push contacts to the phone.
        Use a reachable hostname or LAN IP, not <code>localhost</code>. Check DNS, firewall and reverse proxy access.
      </p>
      <div className="two-column">
        <div className="stack">
          <h3>Set up one phone</h3>
          <ol className="instruction-list">
            <li>Sign in to the Yealink web interface as an administrator.</li>
            <li>
              Open <strong>Directory &gt; Remote Phonebook</strong> or, on some firmware,{" "}
              <strong>Contacts &gt; Remote Phone Book</strong>.
            </li>
            <li>Enter <strong>{profile?.name ?? "Team Directory"}</strong> under <strong>Name</strong>.</li>
            <li>
              Paste the URL into <strong>Phone Book URL</strong>.
              {profile ? (
                <code className="phonebook-url">{phonebookUrl(profile)}</code>
              ) : (
                <p className="subtle">Select a specific profile above to pin a fixed XML URL for the phone.</p>
              )}
            </li>
            <li>Click <strong>Confirm</strong>, then open or refresh the phonebook under <strong>Directory</strong> on the phone.</li>
          </ol>
        </div>
        <div className="stack">
          <h3>Provision multiple phones</h3>
          <p>Distribute the phonebook settings through your provisioning service.</p>
          {profile ? (
            <pre>{`remote_phonebook.data.1.name = ${profile.name}\nremote_phonebook.data.1.url = ${phonebookUrl(profile)}`}</pre>
          ) : (
            <p className="subtle">Select a specific profile above before rolling out a fixed provisioning snippet.</p>
          )}
          <p>
            For more profiles, use <code>remote_phonebook.data.2.*</code> and <code>remote_phonebook.data.3.*</code>.
          </p>
        </div>
      </div>
      <div className="button-row">
        <a
          className="text-link"
          href="https://support.yealink.com/document-detail/50c71e649d5747acbb7a43936946dba0"
          target="_blank"
          rel="noreferrer"
        >
          Yealink Remote Phone Book docs <ExternalLink aria-hidden="true" />
        </a>
        <a
          className="text-link"
          href="https://support.yealink.com/forward2filesystem/attachment/upload/attachment/2015-3-12/3/c53258fc-d4b4-496f-88a0-540b328d5c49/Yealink_SIP-T3xG_IP%2BPhone_Family_Administrator_Guide_V70.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Yealink admin guide <ExternalLink aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
