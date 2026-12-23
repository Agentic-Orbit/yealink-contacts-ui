import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";

import { QueryStatePanel } from "../components/QueryStatePanel";
import { SectionCard } from "../components/SectionCard";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { projectMeta } from "../lib/projectMeta";
import "./admin.css";

export function AboutPage() {
  const { t, locale } = useI18n();
  const settings = useQuery({ queryKey: ["app-settings"], queryFn: api.getAppSettings });
  const german = locale === "de";
  const resources = [
    { label: t("repository"), href: projectMeta.repositoryUrl },
    { label: `${t("containers")} · Docker Hub`, href: projectMeta.dockerHubUrl },
    { label: `GitHub ${t("issues")}`, href: projectMeta.issuesUrl },
    { label: german ? "Hilfe und Meldewege" : "Support and reporting guidelines", href: projectMeta.supportUrl },
  ];

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{t("aboutTitle")}</h1>
          <p>{t("aboutSummary")}</p>
        </div>
      </header>
      <div className="two-column">
        <SectionCard title={t("appTitle")}>
          <div className="stack">
            <p className="subtle">{t("appTagline")}</p>
            {settings.isPending ? (
              <p role="status">{german ? "Version wird geladen…" : "Loading version…"}</p>
            ) : settings.error ? (
              <QueryStatePanel
                tone="error"
                title={german ? "Version nicht verfügbar" : "Version unavailable"}
                message={settings.error.message}
                action={
                  <button className="ghost-button" onClick={() => settings.refetch()}>
                    {german ? "Erneut versuchen" : "Retry"}
                  </button>
                }
              />
            ) : null}
            <dl className="admin-facts">
              {settings.data && (
                <>
                  <div><dt>{t("version")}</dt><dd>{settings.data.app_version}</dd></div>
                  <div><dt>{t("releaseModel")}</dt><dd>{settings.data.release_model}</dd></div>
                </>
              )}
              <div><dt>{t("license")}</dt><dd>{projectMeta.licenseName}</dd></div>
            </dl>
          </div>
        </SectionCard>
        <SectionCard title={t("support")}>
          <div className="admin-resources">
            {resources.map(({ label, href }) => (
              <a key={href} className="text-link" href={href} target="_blank" rel="noreferrer">
                {label} <ArrowUpRight aria-hidden="true" />
                <span className="sr-only">{german ? "Öffnet einen neuen Tab" : "Opens in a new tab"}</span>
              </a>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
