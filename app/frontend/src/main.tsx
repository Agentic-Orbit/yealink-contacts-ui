import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";

import { App } from "./App";
import { AuthProvider } from "./features/auth/AuthProvider";
import { ToastProvider } from "./hooks/useToast";
import { I18nProvider } from "./lib/i18n";
import { queryClient } from "./lib/queryClient";
import { applyTheme, readThemePreference } from "./lib/theme";
import "./styles.css";

applyTheme(readThemePreference());

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
