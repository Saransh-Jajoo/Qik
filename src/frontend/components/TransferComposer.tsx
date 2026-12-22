"use client";

import { upload } from "@vercel/blob/client";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clipboard,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FingerprintBadge } from "@/frontend/components/UiPrimitives";
import { encryptForShare } from "@/frontend/lib/crypto";
import {
  apiJson,
  describePolicy,
  errorMessage,
  formatBytes,
  sanitizeName,
  utf8ByteLength
} from "@/frontend/lib/format";
import type {
  Identity,
  PolicyPreset,
  RecipientUser,
  SentTransfer,
  Session,
  TransferStage
} from "@/frontend/lib/types";
import {
  MAX_CLIPBOARD_TEXT_BYTES,
  MAX_DOWNLOAD_LIMIT,
  MAX_EXPIRY_MINUTES,
  MAX_EXPIRY_SECONDS,
  MAX_FILE_SIZE_BYTES,
  MIN_DOWNLOAD_LIMIT,
  MIN_EXPIRY_MINUTES
} from "@/shared/constants";
import type { ContentType, ExpiryMode } from "@/shared/constants";

type TransferComposerProps = {
  session: Session;
  identity: Identity;
  onSent: (transfer: SentTransfer) => void;
  onNotify: (kind: "success" | "error" | "info", title: string, description?: string) => void;
  onGoToSent: () => void;
};

const TIME_PRESETS = [5, 10, 30, 60, 240];

const STAGE_LABELS: Record<Exclude<TransferStage, "idle">, string> = {
  preparing: "Preparing content",
  encrypting: "Encrypting in browser",
  uploading: "Uploading encrypted payload",
  sending: "Sending to recipients",
  completed: "Transfer completed",
  failed: "Transfer failed"
};

const STAGE_ORDER: Array<Exclude<TransferStage, "idle" | "completed" | "failed">> = [
  "preparing",
  "encrypting",
  "uploading",
  "sending"
];

export default function TransferComposer({
  session,
  identity,
  onSent,
  onNotify,
  onGoToSent
}: TransferComposerProps) {
  const reduceMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<ContentType>("file");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState("");
  const [clipboardText, setClipboardText] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeUsers, setActiveUsers] = useState<RecipientUser[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedRecipients, setSelectedRecipients] = useState<RecipientUser[]>([]);

  const [policyPreset, setPolicyPreset] = useState<PolicyPreset>("single_open");
  const [expiryMinutes, setExpiryMinutes] = useState(10);
  const [downloadLimit, setDownloadLimit] = useState(3);

  const [stage, setStage] = useState<TransferStage>("idle");
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadBytes, setUploadBytes] = useState<{ loaded: number; total: number } | null>(null);
  const [transferError, setTransferError] = useState("");
  const [lastSent, setLastSent] = useState<SentTransfer | null>(null);

  const includesFiles = mode === "file" || mode === "both";
  const includesText = mode === "clipboard" || mode === "both";

  const totalFileSize = useMemo(
    () => selectedFiles.reduce((sum, file) => sum + file.size, 0),
    [selectedFiles]
  );
  const clipboardBytes = useMemo(() => utf8ByteLength(clipboardText), [clipboardText]);
  const totalPayloadSize =
    (includesFiles ? totalFileSize : 0) + (includesText ? clipboardBytes : 0);
  const sizePct = Math.min(100, Math.round((totalFileSize / MAX_FILE_SIZE_BYTES) * 100));

  const selectedIds = useMemo(
    () => new Set(selectedRecipients.map((recipient) => recipient.id)),
    [selectedRecipients]
  );

  const busy =
    stage === "preparing" ||
    stage === "encrypting" ||
    stage === "uploading" ||
    stage === "sending";

  const hasValidFiles = !includesFiles || selectedFiles.length > 0;
  const hasValidText =
    !includesText || (clipboardText.trim().length > 0 && clipboardBytes <= MAX_CLIPBOARD_TEXT_BYTES);
  const hasValidPolicy =
    policyPreset === "time"
      ? Number.isInteger(expiryMinutes) &&
        expiryMinutes >= MIN_EXPIRY_MINUTES &&
        expiryMinutes <= MAX_EXPIRY_MINUTES
      : policyPreset === "downloads"
        ? Number.isInteger(downloadLimit) &&
          downloadLimit >= MIN_DOWNLOAD_LIMIT &&
          downloadLimit <= MAX_DOWNLOAD_LIMIT
        : true;
  const hasBlobReady = !includesFiles || session.blobConfigured;

  const canSend =
    !busy &&
    selectedRecipients.length > 0 &&
    hasValidFiles &&
    hasValidText &&
    hasValidPolicy &&
    hasBlobReady &&
    totalPayloadSize > 0 &&
    totalPayloadSize <= MAX_FILE_SIZE_BYTES;

  const handleModeChange = (nextMode: ContentType) => {
    setMode(nextMode);
    setFileError("");
    setTransferError("");
    if (nextMode === "file" && policyPreset === "single_copy") {
      setPolicyPreset("single_open");
    }
  };

  const addFiles = (fileList: FileList | File[]) => {
    setFileError("");
    const incoming = Array.from(fileList);
    if (!incoming.length) return;

    const updated = [...selectedFiles];
    const rejected: string[] = [];

    for (const file of incoming) {
      if (file.size === 0) {
        rejected.push(`${file.name} (empty file)`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejected.push(`${file.name} (exceeds 50 MB limit)`);
        continue;
      }
      const nextTotal = updated.reduce((sum, item) => sum + item.size, 0) + file.size;
      if (nextTotal > MAX_FILE_SIZE_BYTES) {
        rejected.push(`${file.name} (would exceed 50 MB total)`);
        continue;
      }
      updated.push(file);
    }

    setSelectedFiles(updated);
    if (rejected.length > 0) {
      const msg = `Skipped: ${rejected.join(", ")}.`;
      setFileError(msg);
      onNotify("error", "Some files were not added", msg);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFileError("");
  };

  const fetchActiveUsers = useCallback(async (showLoader = false) => {
    if (showLoader) setLoadingUsers(true);
    try {
      const data = await apiJson<{ users: RecipientUser[] }>(
        `/api/rooms/${session.roomId}/users?userId=${encodeURIComponent(session.userId)}`
      );
      setActiveUsers(data.users.filter((user) => !user.isSelf && user.id !== session.userId));
      setSearchError("");
    } catch (error) {
      if (showLoader) setSearchError(errorMessage(error));
    } finally {
      if (showLoader) setLoadingUsers(false);
    }
  }, [session.roomId, session.userId]);

  useEffect(() => {
    fetchActiveUsers();
    const id = window.setInterval(() => {
      fetchActiveUsers();
    }, 10_000);
    return () => window.clearInterval(id);
  }, [fetchActiveUsers]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [pickerOpen]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeUsers;
    return activeUsers.filter((user) => user.username.toLowerCase().includes(q));
  }, [activeUsers, searchQuery]);

  const runSearch = async () => {
    const query = searchQuery.trim();
    setSearchError("");
    setPickerOpen(true);

    if (!query) {
      await fetchActiveUsers(true);
      return;
    }

    setSearching(true);
    try {
      await fetchActiveUsers(false);
      const data = await apiJson<{ users: RecipientUser[] }>(
        `/api/rooms/${session.roomId}/users/search?q=${encodeURIComponent(query)}&userId=${encodeURIComponent(session.userId)}`
      );
      if (data.users.length === 0) {
        setSearchError(`No active handle matching "${query}". Ask them to stay active in the lobby.`);
      } else {
        setActiveUsers((prev) => {
          const map = new Map(prev.map((u) => [u.id, u]));
          for (const u of data.users) map.set(u.id, u);
          return Array.from(map.values()).sort((a, b) => a.username.localeCompare(b.username));
        });
      }
    } catch (error) {
      setSearchError(errorMessage(error));
    } finally {
      setSearching(false);
    }
  };

  const toggleRecipient = (recipient: RecipientUser) => {
    setSelectedRecipients((current) =>
      current.some((item) => item.id === recipient.id)
        ? current.filter((item) => item.id !== recipient.id)
        : [...current, recipient]
    );
  };

  const handleSend = async () => {
    if (!canSend) return;
    setTransferError("");
    setUploadPct(null);
    setUploadBytes(null);

    const filesToSend = includesFiles ? selectedFiles : [];
    const textToSend = includesText ? clipboardText.trim() : undefined;
    const effectiveContentType: ContentType =
      filesToSend.length > 0 && textToSend ? "both" : textToSend ? "clipboard" : "file";
    const expiryMode: ExpiryMode = policyPreset === "time" ? "time" : "downloads";
    const resolvedDownloadLimit =
      policyPreset === "downloads" ? downloadLimit : policyPreset === "time" ? 0 : 1;

    try {
      setStage("preparing");
      if (filesToSend.length > 0 && !session.blobConfigured) {
        throw new Error(
          "File uploads are not configured. Set BLOB_READ_WRITE_TOKEN to send files."
        );
      }

      const rawTotalSize =
        filesToSend.reduce((sum, file) => sum + file.size, 0) +
        (textToSend ? utf8ByteLength(textToSend) : 0);
      if (rawTotalSize > MAX_FILE_SIZE_BYTES) {
        throw new Error("Total transfer size exceeds the 50 MB limit.");
      }

      setStage("encrypting");
      const encrypted = await encryptForShare(
        filesToSend,
        textToSend,
        selectedRecipients,
        session,
        identity
      );

      let blobUrl = "";
      let blobDownloadUrl: string | undefined;
      let blobPathname = "";

      if (filesToSend.length > 0) {
        setStage("uploading");
        setUploadPct(0);
        setUploadBytes({ loaded: 0, total: encrypted.encryptedBlob.size });
        const pathname = `clips/${session.roomId}/${crypto.randomUUID()}-${sanitizeName(filesToSend[0].name)}.bin`;
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 90_000);

        try {
          const blob = await upload(pathname, encrypted.encryptedBlob, {
            access: "public",
            handleUploadUrl: "/api/upload",
            contentType: "application/octet-stream",
            clientPayload: JSON.stringify({ roomId: session.roomId, userId: session.userId }),
            abortSignal: controller.signal,
            onUploadProgress: (progress) => {
              setUploadPct(Math.round(progress.percentage));
              setUploadBytes({ loaded: progress.loaded, total: progress.total });
            }
          });
          blobUrl = blob.url;
          blobDownloadUrl = "downloadUrl" in blob ? blob.downloadUrl : undefined;
          blobPathname = blob.pathname;
          setUploadPct(100);
          setUploadBytes({ loaded: encrypted.encryptedBlob.size, total: encrypted.encryptedBlob.size });
        } finally {
          window.clearTimeout(timeoutId);
        }
      }

      setStage("sending");
      const originalName =
        filesToSend.length > 0
          ? filesToSend.length === 1
            ? filesToSend[0].name
            : `${filesToSend.length} files`
          : "clipboard";

      const response = await apiJson<{
        shareId: string;
        clipIds: string[];
        expiresAt: number;
        recipients: number;
      }>(`/api/rooms/${session.roomId}/clips`, {
        method: "POST",
        body: JSON.stringify({
          senderId: session.userId,
          recipients: encrypted.recipients,
          contentType: effectiveContentType,
          originalName,
          files: encrypted.fileInfos,
          clipboardTextEncrypted: encrypted.clipboardTextEncrypted,
          sizeBytes: rawTotalSize,
          encryptedSizeBytes: filesToSend.length > 0 ? encrypted.encryptedBlob.size : 0,
          blobUrl,
          blobDownloadUrl,
          blobPathname,
          expiryMode,
          downloadLimit: expiryMode === "downloads" ? String(resolvedDownloadLimit) : "0",
          ...(expiryMode === "time"
            ? { expiresInMinutes: expiryMinutes }
            : { expiresInSeconds: MAX_EXPIRY_SECONDS })
        })
      });

      const created: SentTransfer = {
        shareId: response.shareId,
        recipients: selectedRecipients.map((r) => ({
          id: r.id,
          username: r.username,
          fingerprint: r.fingerprint
        })),
        contentType: effectiveContentType,
        originalName,
        files: encrypted.fileInfos,
        hasClipboard: Boolean(textToSend),
        sizeBytes: rawTotalSize,
        createdAt: Math.floor(Date.now() / 1000),
        expiresAt: response.expiresAt,
        expiryMode,
        policyPreset,
        downloadLimit: resolvedDownloadLimit
      };

      setLastSent(created);
      setStage("completed");
      onSent(created);
      onNotify(
        "success",
        "Transfer sent",
        `Encrypted for ${selectedRecipients.length} ${selectedRecipients.length === 1 ? "recipient" : "recipients"}.`
      );
    } catch (error) {
      const msg = errorMessage(error);
      setTransferError(msg);
      setStage("failed");
      onNotify("error", "Transfer failed", msg);
    }
  };

  const resetComposer = () => {
    setSelectedFiles([]);
    setClipboardText("");
    setFileError("");
    setSelectedRecipients([]);
    setSearchQuery("");
    setPickerOpen(false);
    setSearchError("");
    setStage("idle");
    setUploadPct(null);
    setUploadBytes(null);
    setTransferError("");
    setLastSent(null);
  };

  if (stage === "completed" && lastSent) {
    return (
      <motion.div
        className="panel transfer-success-panel"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
      >
        <div className="success-icon-circle">
          <CheckCircle2 size={28} strokeWidth={1.85} />
        </div>
        <h2>Transfer completed</h2>
        <p className="success-sub">
          Your content was encrypted in this browser and made available to{" "}
          <strong>{lastSent.recipients.map((r) => r.username).join(", ")}</strong>.
        </p>

        <dl className="success-summary-grid">
          <div>
            <dt>Content</dt>
            <dd>{lastSent.originalName}</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd className="mono">{formatBytes(lastSent.sizeBytes)}</dd>
          </div>
          <div>
            <dt>Policy</dt>
            <dd>{describePolicy(lastSent.policyPreset, expiryMinutes, lastSent.downloadLimit)}</dd>
          </div>
          <div>
            <dt>Share ID</dt>
            <dd className="mono">{lastSent.shareId.slice(0, 12)}…</dd>
          </div>
        </dl>

        <div className="success-actions">
          <button type="button" className="btn btn-primary" onClick={resetComposer}>
            New transfer
          </button>
          <button type="button" className="btn btn-secondary" onClick={onGoToSent}>
            View sent transfers
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h1>New transfer</h1>
          <p>Choose recipients, add files or text, and set an expiration policy.</p>
        </div>
        <div className="segmented-control" role="radiogroup" aria-label="Transfer mode">
          {(
            [
              { id: "file", label: "Files", icon: FileText },
              { id: "clipboard", label: "Text", icon: Clipboard },
              { id: "both", label: "Files + Text", icon: Copy }
            ] as const
          ).map((option) => {
            const Icon = option.icon;
            const active = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={busy}
                className={`segmented-option ${active ? "active" : ""}`}
                onClick={() => handleModeChange(option.id)}
              >
                <Icon size={14} strokeWidth={1.85} />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="composer-layout">
        <div className="composer-main">
          {/* Recipients */}
          <section className="panel composer-section">
            <div className="composer-section-head">
              <div>
                <h2>Recipients</h2>
                <p>Click the search box to view active handles or type to filter.</p>
              </div>
              <div className="recipients-head-pills">
                <span className="active-count-pill mono">
                  <span className="conn-dot" />
                  {activeUsers.length} active
                </span>
                {selectedRecipients.length > 0 ? (
                  <span className="count-pill mono">{selectedRecipients.length} selected</span>
                ) : null}
              </div>
            </div>

            <div ref={pickerRef} className="recipient-picker-wrap">
              <div className="recipient-search-row">
                <div className="search-input-wrap">
                  <Search size={15} className="search-input-icon" />
                  <input
                    type="text"
                    role="combobox"
                    className="input input-with-icon"
                    value={searchQuery}
                    maxLength={32}
                    disabled={busy}
                    placeholder="Click to browse or type a handle…"
                    aria-autocomplete="list"
                    aria-expanded={pickerOpen}
                    aria-controls="active-users-panel"
                    onFocus={() => {
                      setPickerOpen(true);
                      fetchActiveUsers(activeUsers.length === 0);
                    }}
                    onClick={() => {
                      setPickerOpen(true);
                    }}
                    onChange={(event) => {
                      setSearchQuery(event.target.value);
                      setSearchError("");
                      setPickerOpen(true);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        runSearch();
                      } else if (event.key === "Escape") {
                        setPickerOpen(false);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy || searching}
                  onClick={runSearch}
                >
                  {searching || loadingUsers ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <Search size={14} />
                  )}
                  <span>{searchQuery.trim() ? "Search" : "Refresh"}</span>
                </button>
              </div>

              {pickerOpen ? (
                <div
                  id="active-users-panel"
                  className="active-users-dropdown"
                  role="listbox"
                  aria-label="Active lobby users"
                >
                  <div className="active-users-dropdown-head">
                    <span>
                      {searchQuery.trim()
                        ? `Matches for "${searchQuery.trim()}"`
                        : "Active in lobby"}
                    </span>
                    <span className="mono">{filteredUsers.length}</span>
                  </div>

                  {loadingUsers && activeUsers.length === 0 ? (
                    <div className="active-users-empty">
                      <Loader2 size={14} className="spin" />
                      <span>Loading active handles…</span>
                    </div>
                  ) : filteredUsers.length > 0 ? (
                    <ul className="recipient-results-list active-users-list">
                      {filteredUsers.map((recipient) => {
                        const isSelected = selectedIds.has(recipient.id);
                        return (
                          <li key={recipient.id}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              disabled={busy}
                              className={`recipient-result-row ${isSelected ? "selected" : ""}`}
                              onClick={() => toggleRecipient(recipient)}
                            >
                              <span className="recipient-avatar">
                                {recipient.username.slice(0, 1).toUpperCase()}
                                <span className="avatar-online-dot" aria-hidden="true" />
                              </span>
                              <div className="recipient-result-copy">
                                <div className="recipient-name-line">
                                  <strong>{recipient.username}</strong>
                                  <span className="verify-note">
                                    <ShieldCheck size={12} />
                                    Verify fingerprint
                                  </span>
                                </div>
                                <FingerprintBadge fingerprint={recipient.fingerprint} compact />
                              </div>
                              <span className={`recipient-check ${isSelected ? "checked" : ""}`}>
                                {isSelected ? <Check size={13} strokeWidth={2.5} /> : null}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="active-users-empty">
                      <span>
                        {searchQuery.trim()
                          ? `No active user matches "${searchQuery.trim()}".`
                          : "No other active users in the lobby right now."}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {selectedRecipients.length > 0 ? (
              <div className="selected-recipients-bar" aria-label="Selected recipients">
                {selectedRecipients.map((recipient) => (
                  <span key={recipient.id} className="recipient-chip">
                    <span className="chip-avatar">
                      {recipient.username.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="chip-name">{recipient.username}</span>
                    <span className="chip-fp mono">{recipient.fingerprint.slice(0, 9)}…</span>
                    <button
                      type="button"
                      className="chip-remove"
                      disabled={busy}
                      onClick={() => toggleRecipient(recipient)}
                      aria-label={`Remove ${recipient.username}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            {searchError ? (
              <p className="inline-feedback inline-feedback-error">
                <AlertCircle size={13} />
                <span>{searchError}</span>
              </p>
            ) : null}

            {!pickerOpen && selectedRecipients.length === 0 ? (
              <p className="composer-hint">
                Click the search field above to browse all active users in the lobby, or start
                typing to filter.
              </p>
            ) : null}
          </section>

          {/* File upload */}
          {includesFiles ? (
            <section className="panel composer-section">
              <div className="composer-section-head">
                <div>
                  <h2>Files</h2>
                  <p>Multiple files are bundled and encrypted together before upload.</p>
                </div>
                <span className="size-readout mono">
                  {formatBytes(totalFileSize)} / {formatBytes(MAX_FILE_SIZE_BYTES)}
                </span>
              </div>

              <div
                className={`dropzone ${dragging ? "is-dragging" : ""} ${busy ? "is-disabled" : ""}`}
                role="button"
                tabIndex={busy ? -1 : 0}
                aria-label="Upload files"
                onClick={() => {
                  if (!busy) fileInputRef.current?.click();
                }}
                onKeyDown={(event) => {
                  if (!busy && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!busy) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (!busy && event.dataTransfer.files.length) {
                    addFiles(event.dataTransfer.files);
                  }
                }}
              >
                <div className="dropzone-icon">
                  <UploadCloud size={22} strokeWidth={1.75} />
                </div>
                <strong>Drop files here or click to browse</strong>
                <span>Up to 50 MB total per transfer. Any file type supported.</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  hidden
                  disabled={busy}
                  onChange={(event) => {
                    if (event.target.files?.length) addFiles(event.target.files);
                  }}
                />
              </div>

              {fileError ? (
                <p className="inline-feedback inline-feedback-error" role="alert">
                  <AlertCircle size={13} />
                  <span>{fileError}</span>
                </p>
              ) : null}

              {selectedFiles.length > 0 ? (
                <div className="attachments-wrap">
                  <div className="size-meter" aria-hidden="true">
                    <div
                      className={`size-meter-fill ${sizePct >= 90 ? "is-high" : ""}`}
                      style={{ width: `${Math.max(sizePct, 2)}%` }}
                    />
                  </div>

                  <ul className="attachments-list">
                    {selectedFiles.map((file, index) => (
                      <li key={`${file.name}-${file.size}-${index}`} className="attachment-row">
                        <span className="attachment-icon">
                          <FileText size={16} strokeWidth={1.75} />
                        </span>
                        <div className="attachment-meta">
                          <strong>{file.name}</strong>
                          <span className="mono">{formatBytes(file.size)}</span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          disabled={busy}
                          onClick={() => removeFile(index)}
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="composer-hint">
                    Ready to send. Files are encrypted and uploaded when you click{" "}
                    <strong>Encrypt &amp; send</strong>.
                  </p>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Clipboard editor */}
          {includesText ? (
            <section className="panel composer-section">
              <div className="composer-section-head">
                <div>
                  <h2>Clipboard text</h2>
                  <p>Encrypted with AES-256-GCM using a dedicated nonce.</p>
                </div>
                {clipboardText.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy}
                    onClick={() => setClipboardText("")}
                  >
                    Clear
                  </button>
                ) : null}
              </div>

              <textarea
                id="clipboard-editor"
                className={`textarea ${clipboardBytes > MAX_CLIPBOARD_TEXT_BYTES ? "input-error" : ""}`}
                rows={7}
                value={clipboardText}
                disabled={busy}
                onChange={(event) => setClipboardText(event.target.value)}
                placeholder="Paste a token, command, note, or snippet to share securely…"
              />

              <div className="editor-footer">
                <span className="mono">
                  {clipboardText.length.toLocaleString()} chars · {formatBytes(clipboardBytes)} /{" "}
                  {MAX_CLIPBOARD_TEXT_BYTES / 1024} KB
                </span>
                {clipboardBytes > MAX_CLIPBOARD_TEXT_BYTES ? (
                  <span className="text-danger">Exceeds 100 KB limit</span>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        {/* Policy & Send sidebar */}
        <aside className="composer-aside">
          <section className="panel composer-section">
            <div className="composer-section-head">
              <div>
                <h2>Expiration policy</h2>
                <p>Control when this share stops being available.</p>
              </div>
            </div>

            <div className="policy-options" role="radiogroup" aria-label="Expiration policy">
              <button
                type="button"
                role="radio"
                aria-checked={policyPreset === "single_open"}
                disabled={busy}
                className={`policy-card ${policyPreset === "single_open" ? "active" : ""}`}
                onClick={() => setPolicyPreset("single_open")}
              >
                <Eye size={15} strokeWidth={1.85} />
                <div>
                  <strong>Single-open</strong>
                  <span>Available for one open.</span>
                </div>
              </button>

              {includesText ? (
                <button
                  type="button"
                  role="radio"
                  aria-checked={policyPreset === "single_copy"}
                  disabled={busy}
                  className={`policy-card ${policyPreset === "single_copy" ? "active" : ""}`}
                  onClick={() => setPolicyPreset("single_copy")}
                >
                  <Copy size={15} strokeWidth={1.85} />
                  <div>
                    <strong>Single-copy</strong>
                    <span>Expires after one copy event.</span>
                  </div>
                </button>
              ) : null}

              <button
                type="button"
                role="radio"
                aria-checked={policyPreset === "downloads"}
                disabled={busy}
                className={`policy-card ${policyPreset === "downloads" ? "active" : ""}`}
                onClick={() => setPolicyPreset("downloads")}
              >
                <Download size={15} strokeWidth={1.85} />
                <div>
                  <strong>Download limit</strong>
                  <span>Expire after 1–{MAX_DOWNLOAD_LIMIT} downloads.</span>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={policyPreset === "time"}
                disabled={busy}
                className={`policy-card ${policyPreset === "time" ? "active" : ""}`}
                onClick={() => setPolicyPreset("time")}
              >
                <Clock size={15} strokeWidth={1.85} />
                <div>
                  <strong>Time window</strong>
                  <span>Expire after 1–{MAX_EXPIRY_MINUTES} minutes.</span>
                </div>
              </button>
            </div>

            {policyPreset === "downloads" ? (
              <div className="policy-detail-box">
                <label htmlFor="dl-limit-input">Download count</label>
                <div className="preset-row">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      disabled={busy}
                      className={`preset-pill mono ${downloadLimit === value ? "active" : ""}`}
                      onClick={() => setDownloadLimit(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <input
                  id="dl-limit-input"
                  type="number"
                  min={MIN_DOWNLOAD_LIMIT}
                  max={MAX_DOWNLOAD_LIMIT}
                  step={1}
                  className="input mono"
                  value={downloadLimit}
                  disabled={busy}
                  onChange={(event) => setDownloadLimit(Number(event.target.value))}
                />
              </div>
            ) : null}

            {policyPreset === "time" ? (
              <div className="policy-detail-box">
                <label htmlFor="expiry-min-input">Minutes until expiry</label>
                <div className="preset-row">
                  {TIME_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      disabled={busy}
                      className={`preset-pill mono ${expiryMinutes === mins ? "active" : ""}`}
                      onClick={() => setExpiryMinutes(mins)}
                    >
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </button>
                  ))}
                </div>
                <input
                  id="expiry-min-input"
                  type="number"
                  min={MIN_EXPIRY_MINUTES}
                  max={MAX_EXPIRY_MINUTES}
                  step={1}
                  className="input mono"
                  value={expiryMinutes}
                  disabled={busy}
                  onChange={(event) => setExpiryMinutes(Number(event.target.value))}
                />
              </div>
            ) : null}

            <div className="policy-summary-line">
              <Lock size={13} className="text-accent" />
              <span>{describePolicy(policyPreset, expiryMinutes, downloadLimit)}</span>
            </div>
          </section>

          <section className="panel composer-section composer-send-box">
            <div className="send-summary-rows">
              <div>
                <span>Recipients</span>
                <strong className="mono">{selectedRecipients.length}</strong>
              </div>
              <div>
                <span>Content</span>
                <strong>
                  {includesFiles && includesText
                    ? "Files + Text"
                    : includesText
                      ? "Text"
                      : "Files"}
                </strong>
              </div>
              <div>
                <span>Total size</span>
                <strong className="mono">{formatBytes(totalPayloadSize)}</strong>
              </div>
            </div>

            {stage !== "idle" && stage !== "failed" ? (
              <div className="transfer-progress-box" role="status" aria-live="polite">
                <ol className="stage-list">
                  {STAGE_ORDER.map((stepKey) => {
                    if (stepKey === "uploading" && !includesFiles) return null;
                    const currentIndex = STAGE_ORDER.indexOf(stage as typeof stepKey);
                    const stepIndex = STAGE_ORDER.indexOf(stepKey);
                    const isDone = stepIndex < currentIndex;
                    const isCurrent = stepIndex === currentIndex;
                    return (
                      <li
                        key={stepKey}
                        className={`stage-item ${isDone ? "done" : ""} ${isCurrent ? "current" : ""}`}
                      >
                        <span className="stage-icon">
                          {isDone ? (
                            <Check size={12} strokeWidth={2.5} />
                          ) : isCurrent ? (
                            <Loader2 size={12} className="spin" />
                          ) : (
                            <span className="stage-dot" />
                          )}
                        </span>
                        <span>
                          {STAGE_LABELS[stepKey]}
                          {isCurrent && stepKey === "uploading" && uploadPct !== null
                            ? uploadPct >= 99
                              ? " — finalizing…"
                              : ` (${uploadPct}%)`
                            : ""}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {stage === "uploading" && uploadPct !== null ? (
                  <div className="upload-progress-meta-wrap">
                    <div className="upload-progress-track">
                      <div
                        className={`upload-progress-fill ${uploadPct === 0 || uploadPct >= 75 ? "is-active" : ""}`}
                        style={{ width: `${Math.max(uploadPct, 6)}%` }}
                      />
                    </div>
                    {uploadBytes ? (
                      <div className="upload-progress-bytes mono">
                        <span>
                          {formatBytes(uploadBytes.loaded)} / {formatBytes(uploadBytes.total)}
                        </span>
                        <span>{uploadPct}%</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {stage === "idle" && !canSend ? (
              <p className="inline-feedback">
                <span>
                  {!hasValidFiles
                    ? "Add at least one file to continue."
                    : !hasValidText
                      ? clipboardBytes > MAX_CLIPBOARD_TEXT_BYTES
                        ? "Clipboard text exceeds the 100 KB limit."
                        : "Enter text to share."
                      : selectedRecipients.length === 0
                        ? "Select at least one recipient to encrypt and send."
                        : !hasBlobReady
                          ? "File uploads need BLOB_READ_WRITE_TOKEN configured."
                          : "Check expiration settings before sending."}
                </span>
              </p>
            ) : null}

            {stage === "failed" && transferError ? (
              <div className="transfer-error-box" role="alert">
                <AlertCircle size={15} />
                <div>
                  <strong>Transfer failed</strong>
                  <p>{transferError}</p>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              className="btn btn-primary btn-lg btn-full"
              disabled={!canSend}
              onClick={handleSend}
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>{STAGE_LABELS[stage]}…</span>
                </>
              ) : stage === "failed" ? (
                <>
                  <RotateCcw size={15} />
                  <span>Retry encrypt &amp; send</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>Encrypt &amp; send</span>
                </>
              )}
            </button>

            <p className="send-footnote">
              <ShieldCheck size={12} />
              <span>Encrypted in this browser with ECDH P-256 &amp; AES-256-GCM.</span>
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
