import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Eye, Pencil, Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { ExportProfileForm } from "../features/exportProfiles/ExportProfileForm";
import "../features/exportProfiles/exports.css";
import { useToast } from "../hooks/useToast";
import { api } from "../lib/api";
import type { ExportProfile, ExportProfilePayload } from "../types/api";

function phonebookUrl(profile: ExportProfile) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return /^https?:\/\//.test(origin) ? `${origin}/api/yealink/phonebook/${profile.slug}.xml` : profile.xml_url;
}

export function RulesPage() {
  const [params, setParams] = useSearchParams();
  const profiles = useQuery({ queryKey: ["profiles"], queryFn: api.getProfiles });
  const editId = params.get("edit");
  const profile = profiles.data?.find((item) => item.id === editId);
  const newProfile = (
    <Link className="primary-button" to="/rules?new">
      <Plus size={16} aria-hidden="true" /> New profile
    </Link>
  );

  if (params.has("new") || editId) {
    if (profiles.isPending) {
      return <QueryStatePanel title="Loading export profiles" message="Fetching phonebook rules." tone="loading" />;
    }
    if (profiles.error) {
      return (
        <QueryStatePanel
          title="Could not load export profiles"
          message={profiles.error.message}
          tone="error"
          action={<button className="ghost-button" onClick={() => void profiles.refetch()}>Try again</button>}
        />
      );
    }
    if (params.has("new") || profile) {
      return (
        <ProfileEditor
          key={profile?.id ?? "new"}
          profile={profile}
          onClose={() => setParams({}, { replace: true })}
        />
      );
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Export rules</h1>
          <p>Choose which contacts, names and numbers appear in each phonebook.</p>
        </div>
        {profiles.data?.length ? newProfile : null}
      </header>
      {editId && !profile && !profiles.error ? (
        <p className="warning-box">That export profile is no longer available.</p>
      ) : null}
      <section className="section-card" aria-label="Export profiles">
        {profiles.isPending ? (
          <QueryStatePanel title="Loading export profiles" message="Fetching phonebook rules." tone="loading" />
        ) : profiles.error ? (
          <QueryStatePanel
            title="Could not load export profiles"
            message={profiles.error.message}
            tone="error"
            action={<button className="ghost-button" onClick={() => void profiles.refetch()}>Try again</button>}
          />
        ) : profiles.data.length ? (
          profiles.data.map((item) => <ProfileRow key={item.id} profile={item} />)
        ) : (
          <QueryStatePanel
            title="No export profiles yet"
            message="Create a profile to preview contacts and get a Yealink phonebook URL."
            action={newProfile}
          />
        )}
      </section>
    </div>
  );
}

function ProfileRow({ profile }: { profile: ExportProfile }) {
  const { name_template, phone_selection } = profile.rule_set;
  const id = encodeURIComponent(profile.id);
  return (
    <article className="list-card export-profile-row" aria-label={profile.name}>
      <div className="list-card-header">
        <div>
          <div className="export-profile-name">
            <strong>{profile.name}</strong>
            <span className={`status-pill ${profile.is_active ? "status-success" : "status-muted"}`}>
              {profile.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          {profile.description ? <p className="subtle">{profile.description}</p> : null}
        </div>
        <div className="button-row">
          <Link className="ghost-button" to={`/rules?edit=${id}`}>
            <Pencil size={16} aria-hidden="true" /> Edit
          </Link>
          <Link className="ghost-button" to={`/exports?profile=${id}`}>
            <Eye size={16} aria-hidden="true" /> Preview
          </Link>
        </div>
      </div>
      <div className="export-profile-rules">
        <span>Numbers: {phone_selection.allowed_types.join(", ") || "All types"}</span>
        <span>Names: <code>{name_template.expression}</code></span>
        <a className="text-link" href={phonebookUrl(profile)} target="_blank" rel="noreferrer">
          {profile.slug}.xml <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
      <p className="subtle">Priority: {phone_selection.priority_order.join(", ") || "No preference"}</p>
    </article>
  );
}

function ProfileEditor({ profile, onClose }: { profile?: ExportProfile; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const sources = useQuery({ queryKey: ["sources"], queryFn: api.getSources });
  const settings = useQuery({ queryKey: ["app-settings"], queryFn: api.getAppSettings });
  const loadError = sources.error ?? settings.error;
  const save = useMutation({
    mutationFn: (payload: ExportProfilePayload) =>
      profile ? api.updateProfile(profile.id, payload) : api.createProfile(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profiles"] }),
        queryClient.invalidateQueries({ queryKey: ["preview"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      toast.push("success", profile ? "Export profile updated." : "Export profile saved.");
      onClose();
    },
    onError: (error: Error) => toast.push("error", error.message),
  });

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{profile ? `Edit ${profile.name}` : "New export profile"}</h1>
          <p>Give the phonebook a name and URL, then adjust the rules if needed.</p>
        </div>
        <button className="ghost-button" onClick={onClose} disabled={save.isPending}>
          <ArrowLeft aria-hidden="true" /> Back to profiles
        </button>
      </header>
      {loadError ? (
        <div className="section-card">
          <QueryStatePanel
            title="Could not load profile settings"
            message={loadError.message}
            tone="error"
            action={
              <button className="ghost-button" onClick={() => { void sources.refetch(); void settings.refetch(); }}>
                Try again
              </button>
            }
          />
        </div>
      ) : !sources.data || !settings.data ? (
        <QueryStatePanel title="Loading profile settings" message="Fetching sources and defaults." tone="loading" />
      ) : (
        <>
          {save.error ? (
            <p className="error-box" role="alert">{save.error.message}</p>
          ) : null}
          <ExportProfileForm
            profile={profile}
            defaults={settings.data}
            sourceIds={sources.data.map((source) => source.id)}
            onSubmit={(payload) => save.mutate(payload)}
            onCancel={onClose}
            isSaving={save.isPending}
          />
        </>
      )}
    </div>
  );
}
