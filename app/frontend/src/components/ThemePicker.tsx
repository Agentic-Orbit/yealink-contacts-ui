import { ChevronDown, SunMoon } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "../lib/i18n";
import {
  applyTheme,
  readThemePreference,
  storeThemePreference,
  type ThemePreference,
} from "../lib/theme";

export function ThemePicker() {
  const { t } = useI18n();
  const [preference, setPreference] = useState<ThemePreference>(() =>
    typeof window === "undefined" ? "system" : readThemePreference(),
  );

  useEffect(() => {
    applyTheme(preference);
    if (preference !== "system" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => applyTheme("system");
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [preference]);

  return (
    <label className="theme-picker">
      <SunMoon />
      <select
        aria-label={t("appearance")}
        value={preference}
        onChange={(event) => {
          const next = event.target.value === "light" || event.target.value === "dark" ? event.target.value : "system";
          setPreference(next);
          storeThemePreference(next);
        }}
      >
        <option value="system">{t("themeSystem")}</option>
        <option value="light">{t("themeLight")}</option>
        <option value="dark">{t("themeDark")}</option>
      </select>
      <ChevronDown />
    </label>
  );
}
