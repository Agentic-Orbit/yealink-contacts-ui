import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";

import { ToastProvider } from "../hooks/useToast";
import { api } from "../lib/api";
import { I18nProvider } from "../lib/i18n";
import { projectMeta } from "../lib/projectMeta";
import { AboutPage } from "../pages/AboutPage";
import { JobsPage } from "../pages/JobsPage";
import { SettingsPage } from "../pages/SettingsPage";
import type { AppSettings } from "../types/api";

vi.mock("../features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { username: "admin" }, refresh: vi.fn() }),
}));

function show(page: ReactNode) {
  vi.stubGlobal("localStorage", { getItem: () => null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <I18nProvider>
          <ToastProvider>{page}</ToastProvider>
        </I18nProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("settings can be discarded and saved without replacing configured network ranges", async () => {
  const user = userEvent.setup();
  const settings: AppSettings = {
    app_version: "1.0.0",
    release_model: "Semantic Versioning",
    default_new_source_type: "carddav",
    default_new_source_merge_strategy: "upsert_only",
    default_profile_allowed_types: ["mobile", "work"],
    default_profile_excluded_types: ["fax"],
    default_profile_priority_order: ["work", "mobile"],
    default_profile_max_numbers_per_contact: 2,
    default_profile_name_expression: "{full_name}",
    default_profile_prefix: "",
    default_profile_suffix: "",
    debug_enabled: false,
    admin_allowed_cidrs: ["192.168.1.0/24"],
    xml_allowed_cidrs: ["192.168.2.0/24"],
  };
  vi.spyOn(api, "getAppSettings").mockResolvedValue(settings);
  vi.spyOn(api, "listPasskeys").mockResolvedValue([]);
  vi.spyOn(api, "getPasskeySuggestedLabel").mockResolvedValue({ device_hostname: null, site_hostname: "example.test" });
  const save = vi.spyOn(api, "updateAppSettings").mockResolvedValue({ ...settings, debug_enabled: true });
  show(<SettingsPage />);
  const debug = await screen.findByRole("checkbox", { name: /Enable debug logging/ });
  await user.click(debug);
  await user.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(debug).not.toBeChecked();
  expect(save).not.toHaveBeenCalled();
  await user.click(debug);
  await user.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({
    debug_enabled: true,
    admin_allowed_cidrs: settings.admin_allowed_cidrs,
    xml_allowed_cidrs: settings.xml_allowed_cidrs,
  });
  expect(await screen.findByText("Settings saved.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save settings" })).toBeDisabled();
});

test("job summaries expand by source and activity can be narrowed to events", async () => {
  const user = userEvent.setup();
  vi.spyOn(api, "getSources").mockResolvedValue([{
    id: "s1", name: "Directory", slug: "directory", type: "carddav", is_active: true,
    addressbooks: [], tags: [], credential_summary: { merge_strategy: "upsert_only" },
  }]);
  vi.spyOn(api, "getJobs").mockResolvedValue([{
    id: "j1", source_id: "s1", status: "success", trigger_type: "manual", events: [],
    started_at: "2026-01-01T10:00:00Z", summary: { imported_contacts: 17 },
  }]);
  vi.spyOn(api, "getLogs").mockResolvedValue({
    audit_logs: [{
      id: "a1", entity_type: "source", entity_id: "s1", action: "sync_completed",
      payload: {}, created_at: "2026-01-01T10:03:00Z",
    }],
    job_events: [{
      id: "e1", sync_job_id: "j1", level: "info", message: "Imported contacts successfully.",
      details: {}, created_at: "2026-01-01T10:02:00Z",
    }],
  });
  show(<JobsPage />);
  const source = await screen.findByText("Directory");
  expect(source.closest("details")).not.toHaveAttribute("open");
  await user.click(source);
  expect(source.closest("details")).toHaveAttribute("open");
  expect(screen.getByText("Imported contacts")).toBeVisible();
  expect(screen.getByText("17")).toBeVisible();
  expect(screen.getByText("Sync completed")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Activity type"), "events");
  expect(screen.queryByText("Sync completed")).not.toBeInTheDocument();
  expect(screen.getByText("Imported contacts successfully.")).toBeVisible();
});

test("log errors can be retried independently of an empty sync history", async () => {
  const user = userEvent.setup();
  vi.spyOn(api, "getSources").mockResolvedValue([]);
  vi.spyOn(api, "getJobs").mockResolvedValue([]);
  vi.spyOn(api, "getLogs").mockRejectedValueOnce(new Error("Logs unavailable"))
    .mockResolvedValue({ audit_logs: [], job_events: [] });
  show(<JobsPage />);
  expect(await screen.findByRole("link", { name: "Go to sources" })).toHaveAttribute("href", "/sources");
  await user.click(await screen.findByRole("button", { name: "Retry logs" }));
  expect(await screen.findByText("No logs yet")).toBeVisible();
});

test("about keeps all project links available when version lookup fails", async () => {
  vi.spyOn(api, "getAppSettings").mockRejectedValue(new Error("Server offline"));
  show(<AboutPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Server offline");
  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
    expect.arrayContaining([projectMeta.repositoryUrl, projectMeta.issuesUrl, projectMeta.dockerHubUrl, projectMeta.supportUrl]),
  );
});
