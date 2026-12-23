import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";

import { ToastProvider } from "../hooks/useToast";
import { SourcesPage } from "../pages/SourcesPage";
import type { Source } from "../types/api";

function renderSources(props?: { initialCreate?: boolean; onCloseCreate?: () => void }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    );
  }
  return render(<SourcesPage {...props} />, { wrapper: Wrapper });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const carddav: Source = {
  id: "source-1",
  name: "Directory",
  slug: "directory",
  type: "carddav",
  is_active: true,
  notes: "",
  tags: [],
  last_successful_sync_at: "2026-01-15T10:00:00Z",
  last_error: null,
  addressbooks: [
    {
      remote_id: "work",
      href: "/work",
      display_name: "Work",
      is_selected: true,
    },
    {
      remote_id: "home",
      href: "/home",
      display_name: "Home",
      is_selected: false,
    },
  ],
  credential_summary: {
    merge_strategy: "upsert_only",
    server_url: "https://dav.example.com",
    username: "demo",
  },
};

const settings = {
  app_version: "0.2.8",
  release_model: "Semantic Versioning via Git tags",
  default_new_source_type: "carddav",
  default_new_source_merge_strategy: "upsert_only",
  default_profile_allowed_types: ["mobile"],
  default_profile_excluded_types: ["fax"],
  default_profile_priority_order: ["mobile"],
  default_profile_max_numbers_per_contact: 2,
  default_profile_name_expression: "{full_name}",
  default_profile_prefix: "",
  default_profile_suffix: "",
  debug_enabled: false,
  admin_allowed_cidrs: ["0.0.0.0/0"],
  xml_allowed_cidrs: ["0.0.0.0/0"],
};

afterEach(() => {
  vi.restoreAllMocks();
});

test("lists configured sources without opening the create form", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/api/sources") && (init?.method ?? "GET") === "GET") return jsonResponse([carddav]);
    throw new Error(`Unexpected request: ${url}`);
  });

  renderSources();

  expect(await screen.findByRole("heading", { name: "Sources" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add source" })).toBeInTheDocument();
  expect(await screen.findByText("Directory")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Create source" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /View contacts/ })).toHaveAttribute("href", "/contacts");
});

test("opens the create form from initialCreate and reports cancel", async () => {
  const user = userEvent.setup();
  const onCloseCreate = vi.fn();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/api/settings")) return jsonResponse(settings);
    if (url.endsWith("/api/sources")) return jsonResponse([]);
    throw new Error(`Unexpected request: ${url}`);
  });

  renderSources({ initialCreate: true, onCloseCreate });

  expect(await screen.findByRole("heading", { name: "Add source" })).toBeInTheDocument();
  await user.click(await screen.findByRole("button", { name: "Cancel" }));
  expect(onCloseCreate).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole("heading", { name: "Sources" })).toBeInTheDocument();
});

test("closes the create form after a successful save", async () => {
  const user = userEvent.setup();
  const onCloseCreate = vi.fn();
  let sources: Source[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/settings") && method === "GET") return jsonResponse(settings);
    if (url.endsWith("/api/sources") && method === "GET") return jsonResponse(sources);
    if (url.endsWith("/api/sources") && method === "POST") {
      const payload = JSON.parse(String(init?.body)) as Source;
      sources = [{ ...carddav, ...payload, id: "source-2", last_successful_sync_at: null, addressbooks: [] }];
      return jsonResponse(sources[0], 201);
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });

  renderSources({ initialCreate: true, onCloseCreate });

  await user.type(await screen.findByPlaceholderText("Company CardDAV"), "CardDAV Demo");
  await user.type(screen.getByPlaceholderText("company-carddav"), "carddav-demo");
  await user.type(screen.getByPlaceholderText("https://cloud.example.com/remote.php/dav/addressbooks/users/demo/"), "https://dav.example.com");
  await user.type(screen.getByPlaceholderText("jonas"), "demo");
  await user.type(screen.getByLabelText(/Password/), "secret");
  await user.click(screen.getByRole("button", { name: "Create source" }));

  await waitFor(() => expect(onCloseCreate).toHaveBeenCalledTimes(1));
  expect(await screen.findByRole("heading", { name: "Sources" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Create source" })).not.toBeInTheDocument();
  expect(await screen.findByText("CardDAV Demo")).toBeInTheDocument();
});

test("saves an address book selection with PATCH", async () => {
  const user = userEvent.setup();
  const patches: unknown[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/sources") && method === "GET") return jsonResponse([carddav]);
    if (url.endsWith("/api/sources/source-1") && method === "PATCH") {
      const payload = JSON.parse(String(init?.body)) as { addressbooks: Source["addressbooks"] };
      patches.push(payload);
      return jsonResponse({ ...carddav, addressbooks: payload.addressbooks });
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });

  renderSources();

  const home = await screen.findByRole("checkbox", { name: "Home" });
  await user.click(home);

  await waitFor(() => expect(patches).toHaveLength(1));
  expect(patches[0]).toEqual({
    addressbooks: [
      expect.objectContaining({ href: "/work", is_selected: true }),
      expect.objectContaining({ href: "/home", is_selected: true }),
    ],
  });
});
