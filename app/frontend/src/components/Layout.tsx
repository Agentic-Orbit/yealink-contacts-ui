import { useMutation } from "@tanstack/react-query";
import {
  BookOpen, Cable, ChevronDown, CircleHelp, Globe, History, LayoutDashboard,
  LogOut, Menu, Settings, SlidersHorizontal, UsersRound, X,
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router-dom";

import { useAuth } from "../features/auth/AuthProvider";
import { useToast } from "../hooks/useToast";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { Brand } from "./Brand";
import { Dialog } from "./Dialog";
import { ThemePicker } from "./ThemePicker";
import "./layout.css";

const navigation = [
  { to: "/", key: "dashboard", Icon: LayoutDashboard },
  { to: "/sources", key: "sources", Icon: Cable },
  { to: "/contacts", key: "contacts", Icon: UsersRound },
  { to: "/rules", key: "rules", Icon: SlidersHorizontal },
  { to: "/exports", key: "exports", Icon: BookOpen },
  { to: "/jobs", key: "jobs", Icon: History },
  { to: "/settings", key: "settings", Icon: Settings },
  { to: "/about", key: "about", Icon: CircleHelp },
] as const;

function Sidebar({ close }: { close?: () => void }) {
  const { user, clearAuth, refresh } = useAuth();
  const toast = useToast();
  const { locale, setLocale, t } = useI18n();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      clearAuth();
      await refresh();
    },
    onError: (error: Error) => toast.push("error", error.message),
  });

  return (
    <div className="sidebar">
      <div className="sidebar-brand">
        <Link to="/" onClick={close}><Brand /></Link>
        {close && <button className="icon-button" aria-label="Close navigation" onClick={close}><X /></button>}
      </div>
      <nav aria-label="Main navigation">
        {navigation.map(({ to, key, Icon }) => (
          <NavLink key={key} to={to} end={to === "/"} className="nav-link" onClick={close}>
            <Icon />{t(key)}
          </NavLink>
        ))}
      </nav>
      <ThemePicker />
      <label className="language-picker">
        <Globe />
        <select aria-label={t("language")} value={locale} onChange={(e) => setLocale(e.target.value === "de" ? "de" : "en")}>
          <option value="en">{t("english")}</option>
          <option value="de">{t("german")}</option>
        </select>
        <ChevronDown />
      </label>
      <div className="auth-sidebar-card">
        <span className="avatar" aria-hidden="true">{user?.username.slice(0, 1).toUpperCase()}</span>
        <div>
          <strong>{user?.username}</strong>
          <span>Administrator</span>
        </div>
        <button
          className="icon-button"
          title={logout.isPending ? "Signing out…" : "Sign out"}
          aria-label="Sign out"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          <LogOut />
        </button>
      </div>
    </div>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const { pathname } = useLocation();
  const current = navigation.find((item) => item.to === pathname);
  const close = () => setOpen(false);
  return (
    <div className="shell">
      <title>{`${t(current?.key ?? "dashboard")} · ${t("appTitle")}`}</title>
      <a href="#main" className="skip-link">Skip to content</a>
      <aside className="desktop-nav"><Sidebar /></aside>
      <header className="mobile-nav">
        <Link to="/"><Brand /></Link>
        <button className="icon-button" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu />
        </button>
      </header>
      {open && (
        <Dialog label="Navigation" className="nav-drawer" onDismiss={close}>
          <Sidebar close={close} />
        </Dialog>
      )}
      <main className="content" id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
