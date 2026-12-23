import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../../hooks/useToast";
import { SourcesPage } from "../../pages/SourcesPage";
import type { Source } from "../../types/api";

function renderSources(props?: { initialCreate?: boolean; onCloseCreate?: () => void }) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <SourcesPage {...props} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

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

function carddavSource(overrides: Partial<Source> = {}): Source {
  return {
    id: "source-1",
    name: "Directory",
    slug: "directory",
    type: "carddav",
    is_active: true,
    notes: "",
    tags: [],
    last_successful_sync_at: "2026-01-15T10:00:00Z",
    last_error: null,
    addressbooks: [],
    credential_summary: {
      merge_strategy: "upsert_only",
      server_url: "https://dav.example.com",
      username: "demo",
    },
    ...overrides,
  } as Source;
}

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

test("lists configured sources instead of the create form", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/api/sources") && (init?.method ?? "GET") === "GET") {
      return jsonResponse([carddavSource()]);
    }
    throw new Error(`Unexpected request: ${url}`);
  });

  renderSources();

  expect(await screen.findByRole("heading", { level: 1, name: "Sources" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add source" })).toBeInTheDocument();
  expect(screen.queryByPlaceholderText("Company CardDAV")).not.toBeInTheDocument();
  expect(await screen.findByText("Directory")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View contacts" })).toHaveAttribute("href", "/contacts");
});

test("opens the create form from initialCreate and cancel returns to the list", async () => {
  const user = userEvent.setup();
  const onCloseCreate = vi.fn();

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/api/sources")) return jsonResponse([carddavSource()]);
    if (url.endsWith("/api/settings")) return jsonResponse(settings);
    throw new Error(`Unexpected request: ${url}`);
  });

  renderSources({ initialCreate: true, onCloseCreate });

  expect(await screen.findByRole("heading", { level: 1, name: "Add source" })).toBeInTheDocument();
  await user.click(await screen.findByRole("button", { name: "Cancel" }));

  expect(onCloseCreate).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole("heading", { level: 1, name: "Sources" })).toBeInTheDocument();
  expect(screen.queryByPlaceholderText("Company CardDAV")).not.toBeInTheDocument();
});

test("opens the create form from ?new=1 and clears the query on cancel", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "/sources?new=1");

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/api/sources")) return jsonResponse([]);
    if (url.endsWith("/api/settings")) return jsonResponse(settings);
    throw new Error(`Unexpected request: ${url}`);
  });

  renderSources();

  expect(await screen.findByRole("heading", { level: 1, name: "Add source" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Back to sources" }));

  expect(window.location.search).toBe("");
  expect(await screen.findByText("No sources configured yet")).toBeInTheDocument();
});

test("saves a new source, closes the form, and does not reopen it", async () => {
  const user = userEvent.setup();
  const onCloseCreate = vi.fn();
  const created = carddavSource({
    id: "source-2",
    name: "Office",
    slug: "office",
    last_successful_sync_at: null,
  });
  let sources: Source[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/settings")) return jsonResponse(settings);
    if (url.endsWith("/api/sources") && method === "GET") return jsonResponse(sources);
    if (url.endsWith("/api/sources") && method === "POST") {
      sources = [created];
      return jsonResponse(created);
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });

  renderSources({ initialCreate: true, onCloseCreate });

  await user.type(await screen.findByPlaceholderText("Company CardDAV"), "Office");
  await user.type(screen.getByPlaceholderText("company-carddav"), "office");
  await user.type(screen.getByPlaceholderText(/dav\/addressbooks/), "https://dav.example.com");
  await user.type(screen.getByPlaceholderText("jonas"), "demo");
  await user.type(screen.getByLabelText(/Password/), "secret");
  await user.click(screen.getByRole("button", { name: "Create source" }));

  expect(await screen.findByText("Office")).toBeInTheDocument();
  expect(onCloseCreate).toHaveBeenCalledTimes(1);
  expect(screen.queryByPlaceholderText("Company CardDAV")).not.toBeInTheDocument();
  expect(screen.getByText("Test the connection before importing contacts. A test doesn’t start a sync.")).toBeInTheDocument();
});

test("keeps create pending so a source is not submitted twice", async () => {
  const user = userEvent.setup();
  let resolveCreate: ((value: Response) => void) | undefined;

  let sources: Source[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/settings")) return jsonResponse(settings);
    if (url.endsWith("/api/sources") && method === "GET") return jsonResponse(sources);
    if (url.endsWith("/api/sources") && method === "POST") {
      return new Promise<Response>((resolve) => {
        resolveCreate = (response) => {
          sources = [carddavSource({ id: "source-2", name: "Office", last_successful_sync_at: null })];
          resolve(response);
        };
      });
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });

  renderSources({ initialCreate: true });

  await user.type(await screen.findByPlaceholderText("Company CardDAV"), "Office");
  await user.type(screen.getByPlaceholderText("company-carddav"), "office");
  await user.type(screen.getByPlaceholderText(/dav\/addressbooks/), "https://dav.example.com");
  await user.type(screen.getByPlaceholderText("jonas"), "demo");
  await user.type(screen.getByLabelText(/Password/), "secret");
  await user.click(screen.getByRole("button", { name: "Create source" }));

  const saving = await screen.findByRole("button", { name: "Saving…" });
  expect(saving).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  resolveCreate?.(jsonResponse(carddavSource({ id: "source-2", name: "Office", last_successful_sync_at: null })));
  expect(await screen.findByText("Office")).toBeInTheDocument();
});

test("loads address books and saves a changed selection", async () => {
  const user = userEvent.setup();
  const loaded: Source = carddavSource({
    last_successful_sync_at: null,
    addressbooks: [
      { remote_id: "a", href: "/books/a", display_name: "Personal", is_selected: true },
      { remote_id: "b", href: "/books/b", display_name: "Work", is_selected: false },
    ],
  });
  let current = carddavSource({ last_successful_sync_at: null });
  const patches: unknown[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/sources") && method === "GET") return jsonResponse([current]);
    if (url.endsWith("/api/sources/source-1/discover-addressbooks") && method === "POST") {
      return jsonResponse({
        ok: true,
        message: "Discovered 2 addressbook(s).",
        capabilities: {},
        addressbooks: loaded.addressbooks,
      });
    }
    if (url.endsWith("/api/sources/source-1") && method === "PATCH") {
      const payload = JSON.parse(String(init?.body)) as { addressbooks: Source["addressbooks"] };
      patches.push(payload);
      current = { ...current, addressbooks: payload.addressbooks };
      return jsonResponse(current);
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  });

  renderSources();

  await user.click(await screen.findByRole("button", { name: "Load address books" }));
  expect(await screen.findByRole("checkbox", { name: "Personal" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Work" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Personal" })).toBeDisabled();

  await user.click(screen.getByRole("checkbox", { name: "Work" }));
  await waitFor(() => {
    expect(screen.getByRole("checkbox", { name: "Work" })).toBeChecked();
  });
  expect(patches[patches.length - 1]).toEqual(expect.objectContaining({
    addressbooks: [
      expect.objectContaining({ href: "/books/a", is_selected: true }),
      expect.objectContaining({ href: "/books/b", is_selected: true }),
    ],
  }));

  const row = screen.getByRole("article", { name: "Directory" });
  await user.click(within(row).getByRole("checkbox", { name: "Personal" }));
  await waitFor(() => {
    expect(screen.getByRole("checkbox", { name: "Personal" })).not.toBeChecked();
  });
});
