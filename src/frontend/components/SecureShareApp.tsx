"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import AppShell from "@/frontend/components/AppShell";
import DashboardHome from "@/frontend/components/DashboardHome";
import InboxView from "@/frontend/components/InboxView";
import LobbyEntry from "@/frontend/components/LobbyEntry";
import MarketingLanding from "@/frontend/components/MarketingLanding";
import SecurityPanel from "@/frontend/components/SecurityPanel";
import SentTransfers from "@/frontend/components/SentTransfers";
import TransferComposer from "@/frontend/components/TransferComposer";
import { ConfirmationDialog, ToastContainer } from "@/frontend/components/UiPrimitives";
import { decodeHeaderJson, decryptClip, generateIdentity } from "@/frontend/lib/crypto";
import { apiJson, downloadBuffer, errorMessage } from "@/frontend/lib/format";
import type {
  AppView,
  EntryView,
  Identity,
  SentTransfer,
  Session,
  Theme,
  ToastMessage
} from "@/frontend/lib/types";
import {
  LEGACY_THEME_STORAGE_KEYS,
  LEGACY_USERNAME_STORAGE_KEYS,
  THEME_STORAGE_KEY,
  USERNAME_STORAGE_KEY
} from "@/shared/constants";
import type { InboxClip, RecipientMetadata } from "@/shared/types";

function readStoredTheme(): Theme | null {
  try {
    for (const key of [THEME_STORAGE_KEY, ...LEGACY_THEME_STORAGE_KEYS]) {
      const value = window.localStorage.getItem(key);
      if (value === "light" || value === "dark") return value;
    }
  } catch {
    // localStorage may be unavailable
  }
  return null;
}

type DecryptedClipboardState = {
  senderName: string;
  text: string;
  downloadedFiles: string[];
};

export default function SecureShareApp() {
  const reduceMotion = useReducedMotion();

  const [theme, setTheme] = useState<Theme>("dark");
  const [entryView, setEntryView] = useState<EntryView>("landing");
  const [activeView, setActiveView] = useState<AppView>("home");

  const [username, setUsername] = useState("");
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [connected, setConnected] = useState(true);

  const [joining, setJoining] = useState(false);
  const [joinStatus, setJoinStatus] = useState("");
  const [joinError, setJoinError] = useState("");

  const [inbox, setInbox] = useState<InboxClip[]>([]);
  const [refreshingInbox, setRefreshingInbox] = useState(false);
  const [openingClipId, setOpeningClipId] = useState<string | null>(null);
  const [viewedClipIds, setViewedClipIds] = useState<Set<string>>(() => new Set());
  const [decryptedClipboard, setDecryptedClipboard] = useState<DecryptedClipboardState | null>(null);

  const [sentTransfers, setSentTransfers] = useState<SentTransfer[]>([]);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const pushToast = useCallback(
    (kind: ToastMessage["kind"], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Initialize theme + saved handle
  useEffect(() => {
    try {
      for (const key of [USERNAME_STORAGE_KEY, ...LEGACY_USERNAME_STORAGE_KEYS]) {
        const savedName = window.localStorage.getItem(key);
        if (savedName) {
          setUsername(savedName);
          break;
        }
      }
    } catch {
      // Ignore storage errors
    }

    const stored = readStoredTheme();
    const preferred: Theme =
      stored || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    setTheme(preferred);
    document.documentElement.dataset.theme = preferred;

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (readStoredTheme()) return;
      const next: Theme = event.matches ? "light" : "dark";
      setTheme(next);
      document.documentElement.dataset.theme = next;
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Live countdown ticker when inside the workspace
  useEffect(() => {
    if (!session) return undefined;
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 5_000);
    return () => window.clearInterval(id);
  }, [session]);

  const refreshInbox = useCallback(async (showSpinner = false) => {
    if (!session) return;
    if (showSpinner) setRefreshingInbox(true);
    try {
      const data = await apiJson<{ clips: InboxClip[] }>(
        `/api/rooms/${session.roomId}/clips?userId=${encodeURIComponent(session.userId)}`
      );
      setInbox(data.clips);
      setConnected(true);
    } catch {
      setConnected(false);
    } finally {
      if (showSpinner) setRefreshingInbox(false);
    }
  }, [session]);

  // Heartbeat & inbox polling
  useEffect(() => {
    if (!session) return undefined;
    let cancelled = false;

    const sendHeartbeat = async () => {
      try {
        await apiJson(`/api/rooms/${session.roomId}/heartbeat`, {
          method: "POST",
          body: JSON.stringify({ userId: session.userId })
        });
        if (!cancelled) setConnected(true);
      } catch {
        if (!cancelled) setConnected(false);
      }
    };

    sendHeartbeat();
    refreshInbox();

    const heartbeatTimer = window.setInterval(() => {
      if (!cancelled) sendHeartbeat();
    }, 15_000);

    const inboxTimer = window.setInterval(() => {
      if (!cancelled) refreshInbox();
    }, 5_000);

    return () => {
      cancelled = true;
      window.clearInterval(heartbeatTimer);
      window.clearInterval(inboxTimer);
    };
  }, [refreshInbox, session]);

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = username.trim();
    if (!cleaned) return;

    setJoining(true);
    setJoinError("");
    setJoinStatus("Creating browser keys…");

    try {
      const nextIdentity = await generateIdentity();
      setJoinStatus("Joining lobby…");
      const data = await apiJson<Session>("/api/rooms", {
        method: "POST",
        body: JSON.stringify({
          username: cleaned,
          publicKey: nextIdentity.publicKey,
          fingerprint: nextIdentity.fingerprint
        })
      });

      setIdentity(nextIdentity);
      setSession(data);
      setConnected(true);
      setActiveView("home");
      setNowSec(Math.floor(Date.now() / 1000));
      try {
        window.localStorage.setItem(USERNAME_STORAGE_KEY, cleaned);
      } catch {
        // Ignore storage errors
      }
      pushToast("success", "Joined lobby", `Signed in temporarily as ${data.username}.`);
    } catch (error) {
      setJoinError(errorMessage(error));
    } finally {
      setJoining(false);
      setJoinStatus("");
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      if (session) {
        await apiJson(`/api/rooms/${session.roomId}/logout`, {
          method: "POST",
          body: JSON.stringify({ userId: session.userId, purgeData: true })
        }).catch(() => undefined);
      }
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
      setSession(null);
      setIdentity(null);
      setInbox([]);
      setSentTransfers([]);
      setViewedClipIds(new Set());
      setDecryptedClipboard(null);
      setActiveView("home");
      setEntryView("landing");
      setJoinError("");
      pushToast("info", "Left lobby", "Your temporary handle and session keys were cleared.");
    }
  };

  const handleOpenClip = async (clip: InboxClip) => {
    if (!session || !identity) return;
    setOpeningClipId(clip.id);
    try {
      const response = await fetch(
        `/api/clips/${clip.id}/download?userId=${encodeURIComponent(session.userId)}`,
        { cache: "no-store" }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "This share is no longer available.");
      }

      const metadata = decodeHeaderJson<RecipientMetadata>(response.headers.get("X-Clip-Metadata"));
      const responseContentType = response.headers.get("X-Content-Type") || "file";

      let encrypted: ArrayBuffer;
      let clipboardEncrypted: string | undefined;

      if (responseContentType === "clipboard") {
        const body = (await response.json()) as { clipboardTextEncrypted?: string };
        encrypted = new ArrayBuffer(0);
        clipboardEncrypted = body.clipboardTextEncrypted;
      } else {
        encrypted = await response.arrayBuffer();
        const clipHeader = response.headers.get("X-Clipboard-Text");
        if (clipHeader) {
          try {
            clipboardEncrypted = decodeHeaderJson<string>(clipHeader);
          } catch {
            // Malformed clipboard header ignored
          }
        }
      }

      const result = await decryptClip(metadata, encrypted, identity, clipboardEncrypted);
      const downloadedFiles: string[] = [];
      for (const file of result.files) {
        downloadBuffer(file.data, file.name);
        downloadedFiles.push(file.name);
      }

      setViewedClipIds((prev) => {
        const next = new Set(prev);
        next.add(clip.id);
        return next;
      });

      if (result.clipboardText) {
        const copied = await navigator.clipboard
          .writeText(result.clipboardText)
          .then(() => true)
          .catch(() => false);
        setDecryptedClipboard({
          senderName: clip.senderName,
          text: result.clipboardText,
          downloadedFiles
        });
        pushToast(
          "success",
          downloadedFiles.length ? "Files & text decrypted" : "Text decrypted",
          copied ? "Copied to your clipboard." : "Review and copy the decrypted text."
        );
      } else {
        pushToast(
          "success",
          "Decrypted & downloaded",
          `${downloadedFiles.length} ${downloadedFiles.length === 1 ? "file" : "files"} saved locally.`
        );
      }

      await refreshInbox();
    } catch (error) {
      pushToast("error", "Unable to open share", errorMessage(error));
      await refreshInbox();
    } finally {
      setOpeningClipId(null);
    }
  };

  const handleTransferSent = useCallback((transfer: SentTransfer) => {
    setSentTransfers((prev) => [transfer, ...prev]);
  }, []);

  return (
    <>
      <AnimatePresence mode="wait">
        {!session || !identity ? (
          entryView === "landing" ? (
            <motion.div
              key="landing"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <MarketingLanding
                theme={theme}
                onToggleTheme={toggleTheme}
                onEnterLobby={() => {
                  setJoinError("");
                  setEntryView("lobby");
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="lobby"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <LobbyEntry
                theme={theme}
                onToggleTheme={toggleTheme}
                onBack={() => setEntryView("landing")}
                username={username}
                onUsernameChange={(value) => {
                  setUsername(value);
                  if (joinError) setJoinError("");
                }}
                onSubmit={handleJoin}
                busy={joining}
                errorText={joinError}
                statusText={joinStatus}
              />
            </motion.div>
          )
        ) : (
          <motion.div
            key="workspace"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <AppShell
              theme={theme}
              onToggleTheme={toggleTheme}
              session={session}
              identity={identity}
              activeView={activeView}
              onSelectView={(view) => {
                setActiveView(view);
                if (view === "inbox") refreshInbox();
              }}
              inboxCount={inbox.length}
              sentCount={sentTransfers.length}
              connected={connected}
              onRequestLogout={() => setLogoutOpen(true)}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeView}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeView === "home" ? (
                    <DashboardHome
                      session={session}
                      identity={identity}
                      inbox={inbox}
                      sentTransfers={sentTransfers}
                      nowSec={nowSec}
                      onNavigate={setActiveView}
                    />
                  ) : null}

                  {activeView === "compose" ? (
                    <TransferComposer
                      session={session}
                      identity={identity}
                      onSent={handleTransferSent}
                      onNotify={pushToast}
                      onGoToSent={() => setActiveView("sent")}
                    />
                  ) : null}

                  {activeView === "inbox" ? (
                    <InboxView
                      inbox={inbox}
                      nowSec={nowSec}
                      refreshing={refreshingInbox}
                      openingClipId={openingClipId}
                      viewedClipIds={viewedClipIds}
                      decryptedClipboard={decryptedClipboard}
                      onCloseDecryptedClipboard={() => setDecryptedClipboard(null)}
                      onRefresh={() => refreshInbox(true)}
                      onOpenClip={handleOpenClip}
                      onStartTransfer={() => setActiveView("compose")}
                    />
                  ) : null}

                  {activeView === "sent" ? (
                    <SentTransfers
                      transfers={sentTransfers}
                      nowSec={nowSec}
                      onNewTransfer={() => setActiveView("compose")}
                    />
                  ) : null}

                  {activeView === "security" ? (
                    <SecurityPanel
                      session={session}
                      identity={identity}
                      connected={connected}
                    />
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </AppShell>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmationDialog
        open={logoutOpen}
        title="Leave the lobby?"
        description="Your temporary handle, session keys, and active outgoing shares will be purged. Recipients will no longer be able to download shares you created."
        confirmLabel="Leave & purge"
        cancelLabel="Stay"
        tone="danger"
        busy={loggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
