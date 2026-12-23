import { applyTheme, readThemePreference, resolveTheme, THEME_STORAGE_KEY } from "./theme";

test("keeps an explicit theme and otherwise follows the system", () => {
  expect(resolveTheme("light", true)).toBe("light");
  expect(resolveTheme("dark", false)).toBe("dark");
  expect(resolveTheme("system", true)).toBe("dark");
  expect(resolveTheme("system", false)).toBe("light");
});

test("reads a stored preference and ignores unknown values", () => {
  const store = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    },
  });

  expect(readThemePreference()).toBe("system");
  store.set(THEME_STORAGE_KEY, "dark");
  expect(readThemePreference()).toBe("dark");
  store.set(THEME_STORAGE_KEY, "sepia");
  expect(readThemePreference()).toBe("system");
});

test("applies the resolved theme to the document", () => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: false }),
  });

  expect(applyTheme("dark")).toBe("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
});
