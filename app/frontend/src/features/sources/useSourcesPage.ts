import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { useToast } from "../../hooks/useToast";
import { api } from "../../lib/api";
import type { Source, SourceAddressbook, SourceCreatePayload } from "../../types/api";
import {
  buildPendingSyncFeedback,
  buildSyncErrorFeedback,
  buildSyncResultFeedback,
} from "./syncFeedback";

function refreshSourceData(client: QueryClient, contactsChanged = false) {
  const keys = ["sources", "dashboard", "logs", "preview"];
  if (contactsChanged) keys.push("jobs", "contacts", "contact", "exports");
  for (const key of keys) void client.invalidateQueries({ queryKey: [key] });
}

function cacheSource(client: QueryClient, source: Source) {
  client.setQueryData<Source[]>(["sources"], (current = []) => {
    if (!current.some((item) => item.id === source.id)) return [source, ...current];
    return current.map((item) => item.id === source.id ? source : item);
  });
  refreshSourceData(client);
}

export function useSourcesPage(initialCreate: boolean, onCloseCreate?: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const openFromLink = initialCreate || readNewParam();
  const [editor, setEditor] = useState<Source | "new" | null>(() => (openFromLink ? "new" : null));
  const createOpenedFromLink = useRef(openFromLink);
  const [pendingDelete, setPendingDelete] = useState<Source | null>(null);
  const editing = editor && editor !== "new" ? editor : undefined;

  const sourcesQuery = useQuery({
    queryKey: ["sources"],
    queryFn: api.getSources,
    // Google completes authorization in a separate tab.
    refetchOnWindowFocus: "always",
  });
  const appSettingsQuery = useQuery({
    queryKey: ["app-settings"],
    queryFn: api.getAppSettings,
    enabled: editor === "new",
  });

  function closeEditor() {
    if (editor === "new" && createOpenedFromLink.current) {
      clearNewParam();
      onCloseCreate?.();
      createOpenedFromLink.current = false;
    }
    setEditor(null);
  }

  const saveMutation = useMutation({
    mutationFn: (payload: SourceCreatePayload) => editing
      ? api.updateSource(editing.id, { ...payload, addressbooks: undefined })
      : api.createSource(payload),
    onSuccess: (source) => {
      cacheSource(queryClient, source);
      toast.push("success", editing ? "Source updated." : "Source saved.");
      closeEditor();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteSource,
    onSuccess: (_, id) => {
      queryClient.setQueryData<Source[]>(["sources"], (current) => current?.filter((item) => item.id !== id));
      refreshSourceData(queryClient, true);
      toast.push("success", "Source deleted.");
      setPendingDelete(null);
    },
    onError: (error) => toast.push("error", error.message),
  });

  return {
    appSettingsQuery,
    closeEditor,
    deleteMutation,
    editing,
    editor,
    openEditor: (source: Source | "new") => {
      saveMutation.reset();
      if (source === "new") createOpenedFromLink.current = false;
      setEditor(source);
    },
    pendingDelete,
    saveMutation,
    setPendingDelete,
    sourcesQuery,
  };
}

// CardDAV treats an empty selection as "sync every book", not "sync none".
export function selectedBooks(books: SourceAddressbook[]) {
  const selected = books.filter((book) => book.is_selected);
  return selected.length ? selected : books;
}

async function discoverBooks(source: Source) {
  const { ok, addressbooks } = await api.discoverAddressbooks(source.id);
  if (!ok || !addressbooks.length) {
    throw new Error("No address books found. Check the server URL and account permissions.");
  }
  const previous = new Set(selectedBooks(source.addressbooks).map((book) => book.href));
  const hasMatch = addressbooks.some((book) => previous.has(book.href));
  return addressbooks.map((book, index) => ({
    ...book,
    is_selected: hasMatch ? previous.has(book.href) : index === 0,
  }));
}

function isRunning(status?: string) {
  return status === "pending" || status === "running";
}

function readNewParam() {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1";
}

function clearNewParam() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("new") && !url.searchParams.has("type")) return;
  url.searchParams.delete("new");
  url.searchParams.delete("type");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function useSourceActions(source: Source) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const test = useMutation({ mutationFn: () => api.testSource(source.id) });
  const books = useMutation({
    mutationFn: async (selection: SourceAddressbook[] | "discover") => {
      const addressbooks = selection === "discover" ? await discoverBooks(source) : selection;
      return api.updateSource(source.id, { addressbooks });
    },
    onSuccess: (saved, selection) => {
      cacheSource(queryClient, saved);
      toast.push("success", selection === "discover" ? "Address books loaded." : "Selection saved.");
    },
  });

  const oauth = useMutation({
    mutationFn: () => api.startGoogleOAuth(source.id),
    onSuccess: ({ authorization_url }) => {
      window.open(authorization_url, "_blank", "noopener,noreferrer");
      void queryClient.invalidateQueries({ queryKey: ["sources"] });
    },
  });

  const sync = useMutation({
    mutationFn: () => api.syncSource(source.id),
    onSuccess: (job) => {
      refreshSourceData(queryClient, true);
      if (isRunning(job.status)) toast.push("info", "Sync started. Follow progress in Jobs.");
      else toast.push(job.status === "success" ? "success" : "error", buildSyncResultFeedback(job).message);
    },
    onError: (error) => toast.push("error", error.message),
  });

  // The sync POST usually returns a queued job. Follow that job, not just the request.
  const jobs = useQuery({
    queryKey: ["jobs"],
    queryFn: api.getJobs,
    enabled: isRunning(sync.data?.status),
    refetchInterval: (query) => {
      if (!isRunning(sync.data?.status)) return false;
      const current = query.state.data?.find((job) => job.id === sync.data?.id);
      return !current || isRunning(current.status) ? 3000 : false;
    },
  });
  const latest = isRunning(sync.data?.status) ? jobs.data?.find((job) => job.id === sync.data?.id) : undefined;
  const job = latest ?? sync.data;
  const syncing = sync.isPending || isRunning(job?.status);
  const syncFeedback = sync.isPending ? buildPendingSyncFeedback()
    : sync.error ? buildSyncErrorFeedback(sync.error)
    : job ? buildSyncResultFeedback(job)
    : null;

  useEffect(() => {
    if (latest && !isRunning(latest.status)) refreshSourceData(queryClient, true);
  }, [latest, queryClient]);

  return {
    test,
    books,
    oauth,
    sync,
    job,
    syncFeedback,
    syncing,
    busy: test.isPending || books.isPending || oauth.isPending || syncing,
  };
}
