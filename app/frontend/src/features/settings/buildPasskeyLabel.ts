import { readNavigatorHints, suggestPasskeyLabel } from "./suggestPasskeyLabel";
import type { PasskeySuggestedLabel } from "../../types/api";

export function buildPasskeyLabel(suggested?: PasskeySuggestedLabel | null) {
  return suggestPasskeyLabel(
    suggested?.site_hostname ?? window.location.hostname,
    navigator.userAgent,
    {
      ...readNavigatorHints(),
      deviceHostname: suggested?.device_hostname,
    },
  );
}
