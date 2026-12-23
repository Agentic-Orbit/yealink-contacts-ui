import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { buildExportProfilePayload, getProfileFormDefaults } from "../features/exportProfiles/formState";
import { ToastProvider } from "../hooks/useToast";
import { api } from "../lib/api";
import { ExportsPage } from "../pages/ExportsPage";
import { RulesPage } from "../pages/RulesPage";
import type { ExportProfile } from "../types/api";

const sales: ExportProfile = {
  ...buildExportProfilePayload(getProfileFormDefaults(), []),
  id: "profile-1",
  name: "Sales",
  slug: "sales",
  xml_url: "http://localhost/api/yealink/phonebook/sales.xml",
};
const support: ExportProfile = {
  ...sales,
  id: "profile-2",
  name: "Support",
  slug: "support",
  xml_url: "http://localhost/api/yealink/phonebook/support.xml",
};

function renderWorkflow(path: string, profiles: ExportProfile[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(api, "getProfiles").mockResolvedValue(profiles);
  const preview = vi.spyOn(api, "getPreview").mockResolvedValue({
    profile_id: support.id,
    profile_slug: support.slug,
    exported_total: 0,
    discarded_total: 1,
    exported: [],
    discarded: [{
      contact_id: "contact-1",
      source_id: "source-1",
      source_name: "Contacts",
      original_name: "Jane Doe",
      selected_numbers: [],
      explanation: { included: false, reasons: ["No exportable phone number found."], discarded_numbers: [] },
      duplicate_hints: [],
    }],
  });

  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/exports" element={<ExportsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return preview;
}

afterEach(() => vi.restoreAllMocks());

test("opening a profile preview requests that profile first and explains discarded contacts", async () => {
  const user = userEvent.setup();
  const preview = renderWorkflow("/rules", [sales, support]);
  const profile = await screen.findByRole("article", { name: "Support" });
  expect(screen.queryByRole("button", { name: "Save profile" })).not.toBeInTheDocument();

  await user.click(within(profile).getByRole("link", { name: "Preview" }));
  expect(await screen.findByRole("combobox")).toHaveValue(support.id);
  expect(preview).toHaveBeenCalledExactlyOnceWith(support.id, { previewLimit: 50, includeXml: false });
  await user.click(await screen.findByRole("button", { name: "Discarded (1)" }));
  expect(screen.getByText("Jane Doe")).toBeVisible();
  expect(screen.getByText("No exportable phone number found.")).toBeVisible();
});

test("the setup deep link opens the guide and copies the profile URL using the current origin", async () => {
  const user = userEvent.setup();
  renderWorkflow("/exports?profile=profile-2#setup", [sales, support]);
  const url = `${window.location.origin}/api/yealink/phonebook/support.xml`;
  await waitFor(() => expect(screen.getByText("How to connect Yealink").closest("details")).toHaveAttribute("open"));
  expect(screen.getByText(/remote_phonebook.data.1.name = Support/)).toHaveTextContent(`remote_phonebook.data.1.url = ${url}`);
  const row = within(screen.getByRole("article", { name: "Support" }));
  expect(row.getByRole("link", { name: "Open XML" })).toHaveAttribute("href", url);
  await user.click(row.getByRole("button", { name: "Copy URL" }));
  expect(await navigator.clipboard.readText()).toBe(url);
});

test("the empty state offers profile creation without a pending preview or XML request", async () => {
  const preview = renderWorkflow("/exports", []);
  expect(await screen.findByText("No export profiles yet")).toBeVisible();
  expect(screen.getByRole("link", { name: "New profile" })).toHaveAttribute("href", "/rules?new");
  expect(screen.getByRole("combobox")).toBeDisabled();
  expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
  expect(preview).not.toHaveBeenCalled();
});
