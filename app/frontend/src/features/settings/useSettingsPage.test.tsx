import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useSettingsPage } from "./useSettingsPage";

vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ user: {}, refresh: vi.fn() }) }));
vi.mock("../../hooks/useToast", () => ({ useToast: () => ({ push: vi.fn() }) }));

function renderSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const hook = renderHook(useSettingsPage, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  const suggest = (hostname: string) => {
    act(() => {
      client.setQueryData(["auth", "passkeys", "suggested-label"], { site_hostname: hostname });
    });
  };
  return { ...hook, suggest };
}

test("uses a late suggestion for an untouched passkey label", async () => {
  const { result, suggest } = renderSettings();
  suggest("desk.example");
  await waitFor(() => expect(result.current.passkeyLabel).toContain("desk.example"));
});

test.each(["Office phone", ""])("a suggestion refresh preserves the edited label %j", async draft => {
  const { result, suggest } = renderSettings();
  act(() => result.current.setPasskeyLabel(draft));
  const before = result.current;
  suggest("other.example");
  await waitFor(() => expect(result.current).not.toBe(before));
  expect(result.current.passkeyLabel).toBe(draft);
});
