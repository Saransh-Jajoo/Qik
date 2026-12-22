"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  Clipboard,
  Clock,
  Copy,
  Download,
  FileText,
  Inbox,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  X
} from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  FingerprintBadge,
  VerificationBadge
} from "@/frontend/components/UiPrimitives";
import {
  formatBytes,
  formatContentTypeLabel,
  formatRelativeTime,
  formatTimeLeft
} from "@/frontend/lib/format";
import type { InboxClip } from "@/shared/types";

type DecryptedClipboardModalData = {
  senderName: string;
  text: string;
  downloadedFiles: string[];
};

type InboxViewProps = {
  inbox: InboxClip[];
  nowSec: number;
  refreshing: boolean;
  openingClipId: string | null;
  viewedClipIds: Set<string>;
  decryptedClipboard: DecryptedClipboardModalData | null;
  onCloseDecryptedClipboard: () => void;
  onRefresh: () => void;
  onOpenClip: (clip: InboxClip) => Promise<void>;
  onStartTransfer: () => void;
};

function clipStateBadge(clip: InboxClip, nowSec: number, viewed: boolean) {
  if (clip.expiresAt <= nowSec) {
    return { label: "Expired", className: "state-chip-expired" };
  }
  const timeRemaining = clip.expiresAt - nowSec;
  if (
    (clip.expiryMode === "time" && timeRemaining <= 300) ||
    (clip.expiryMode !== "time" && clip.viewsLeft <= 1)
  ) {
    return { label: "Expiring", className: "state-chip-expiring" };
  }
  if (viewed) {
    return { label: "Viewed", className: "state-chip-viewed" };
  }
  return { label: "New", className: "state-chip-new" };
}

export default function InboxView({
  inbox,
  nowSec,
  refreshing,
  openingClipId,
  viewedClipIds,
  decryptedClipboard,
  onCloseDecryptedClipboard,
  onRefresh,
  onOpenClip,
  onStartTransfer
}: InboxViewProps) {
  const reduceMotion = useReducedMotion();
  const [inspectClip, setInspectClip] = useState<InboxClip | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  const handleConfirmOpen = async () => {
    if (!inspectClip) return;
    const target = inspectClip;
    await onOpenClip(target);
    setInspectClip(null);
  };

  const handleCopyDecrypted = async () => {
    if (!decryptedClipboard) return;
    try {
      await navigator.clipboard.writeText(decryptedClipboard.text);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // User can select and copy manually from the textarea
    }
  };

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h1>Inbox</h1>
          <p>Encrypted shares addressed to your active session key.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={14} className={refreshing ? "spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {inbox.length === 0 ? (
        <section className="panel">
          <EmptyState
            icon={<Inbox size={22} strokeWidth={1.75} />}
            title="No incoming shares yet"
            description="When someone sends files or clipboard text to your temporary handle, it appears here ready for browser-side decryption."
            action={
              <button type="button" className="btn btn-secondary" onClick={onStartTransfer}>
                Send a transfer instead
              </button>
            }
          />
        </section>
      ) : (
        <ul className="inbox-cards">
          {inbox.map((clip) => {
            const isExpired = clip.expiresAt <= nowSec;
            const isOpening = openingClipId === clip.id;
            const state = clipStateBadge(clip, nowSec, viewedClipIds.has(clip.id));
            const title =
              clip.contentType === "clipboard"
                ? "Clipboard text"
                : clip.files.length > 1
                  ? `${clip.files.length} files`
                  : clip.filename;

            return (
              <li
                key={clip.id}
                className={`panel inbox-card ${!clip.senderVerified ? "is-unknown-sender" : ""} ${isExpired ? "is-expired" : ""}`}
              >
                {!clip.senderVerified ? (
                  <div className="unknown-sender-banner" role="alert">
                    <AlertTriangle size={14} />
                    <span>
                      <strong>Unknown sender warning:</strong> The sender&apos;s handle is no longer
                      verified as active. Verify the fingerprint carefully before opening.
                    </span>
                  </div>
                ) : null}

                <div className="inbox-card-main">
                  <div className="inbox-card-icon">
                    {clip.contentType === "clipboard" ? (
                      <Clipboard size={18} strokeWidth={1.75} />
                    ) : (
                      <FileText size={18} strokeWidth={1.75} />
                    )}
                  </div>

                  <div className="inbox-card-info">
                    <div className="inbox-card-title-row">
                      <strong>{title}</strong>
                      <span className={`state-chip ${state.className}`}>{state.label}</span>
                      <span className="type-chip">{formatContentTypeLabel(clip.contentType)}</span>
                    </div>

                    <div className="inbox-card-meta-row">
                      <span>
                        From <strong>{clip.senderName}</strong>
                      </span>
                      <VerificationBadge verified={clip.senderVerified} />
                      <span>{formatRelativeTime(clip.createdAt, nowSec)}</span>
                      <span className="mono">{formatBytes(clip.sizeBytes)}</span>
                    </div>

                    <div className="inbox-card-sub-row">
                      <FingerprintBadge
                        fingerprint={clip.senderFingerprint}
                        verified={clip.senderVerified}
                        compact
                      />
                      <span className="inbox-policy-tag">
                        <Clock size={12} />
                        {clip.expiryMode === "time"
                          ? formatTimeLeft(clip.expiresAt, nowSec)
                          : `${clip.viewsLeft} ${clip.viewsLeft === 1 ? "download" : "downloads"} left`}
                      </span>
                    </div>

                    {clip.files.length > 1 ? (
                      <ul className="inbox-file-chips">
                        {clip.files.slice(0, 4).map((file, idx) => (
                          <li key={`${file.name}-${idx}`} className="mono">
                            {file.name} ({formatBytes(file.sizeBytes)})
                          </li>
                        ))}
                        {clip.files.length > 4 ? (
                          <li>+{clip.files.length - 4} more</li>
                        ) : null}
                      </ul>
                    ) : null}
                  </div>

                  <div className="inbox-card-action">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isExpired || Boolean(openingClipId)}
                      onClick={() => setInspectClip(clip)}
                    >
                      {isOpening ? (
                        <Loader2 size={15} className="spin" />
                      ) : clip.contentType === "clipboard" ? (
                        <Copy size={14} />
                      ) : (
                        <Download size={14} />
                      )}
                      <span>{isExpired ? "Expired" : "Open share"}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Inspect / Confirm before consuming share */}
      <AnimatePresence>
        {inspectClip ? (
          <motion.div
            className="dialog-backdrop"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!openingClipId) setInspectClip(null);
            }}
          >
            <motion.div
              className="dialog-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="open-share-title"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="dialog-header">
                <div className="dialog-title-with-icon">
                  <Lock size={16} className="text-accent" />
                  <h2 id="open-share-title">Open encrypted share</h2>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  disabled={Boolean(openingClipId)}
                  onClick={() => setInspectClip(null)}
                  aria-label="Close dialog"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="dialog-body open-share-body">
                {!inspectClip.senderVerified ? (
                  <div className="unknown-sender-banner">
                    <AlertTriangle size={15} />
                    <span>
                      Sender handle is unverified. Confirm you recognize this fingerprint before
                      decrypting.
                    </span>
                  </div>
                ) : null}

                <dl className="open-share-details">
                  <div>
                    <dt>Sender</dt>
                    <dd className="sender-detail-cell">
                      <strong>{inspectClip.senderName}</strong>
                      <VerificationBadge verified={inspectClip.senderVerified} />
                    </dd>
                  </div>
                  <div>
                    <dt>Fingerprint</dt>
                    <dd>
                      <FingerprintBadge
                        fingerprint={inspectClip.senderFingerprint}
                        verified={inspectClip.senderVerified}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt>Contents</dt>
                    <dd>
                      {formatContentTypeLabel(inspectClip.contentType)} ·{" "}
                      <span className="mono">{formatBytes(inspectClip.sizeBytes)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Expiration policy</dt>
                    <dd>
                      {inspectClip.expiryMode === "time"
                        ? `Time-based (${formatTimeLeft(inspectClip.expiresAt, nowSec)}).`
                        : inspectClip.viewsLeft === 1
                          ? "Opening now consumes the final download and deletes this share."
                          : `Counts as 1 download (${inspectClip.viewsLeft} remaining).`}
                    </dd>
                  </div>
                </dl>

                {inspectClip.files.length > 0 ? (
                  <div className="open-share-files">
                    <span className="open-share-files-label">Files included</span>
                    <ul>
                      {inspectClip.files.map((file, idx) => (
                        <li key={`${file.name}-${idx}`}>
                          <span>{file.name}</span>
                          <span className="mono">{formatBytes(file.sizeBytes)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <p className="open-share-security-note">
                  <ShieldCheck size={13} className="text-accent" />
                  <span>Decryption runs entirely inside your browser.</span>
                </p>
              </div>

              <div className="dialog-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={Boolean(openingClipId)}
                  onClick={() => setInspectClip(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(openingClipId)}
                  onClick={handleConfirmOpen}
                >
                  {openingClipId === inspectClip.id ? (
                    <>
                      <Loader2 size={15} className="spin" />
                      <span>Decrypting…</span>
                    </>
                  ) : inspectClip.contentType === "clipboard" ? (
                    <>
                      <Copy size={14} />
                      <span>Decrypt &amp; copy</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} />
                      <span>Decrypt &amp; download</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Decrypted clipboard output dialog */}
      <AnimatePresence>
        {decryptedClipboard ? (
          <motion.div
            className="dialog-backdrop"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onCloseDecryptedClipboard}
          >
            <motion.div
              className="dialog-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="decrypted-clip-title"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="dialog-header">
                <h2 id="decrypted-clip-title">Decrypted text from {decryptedClipboard.senderName}</h2>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  onClick={onCloseDecryptedClipboard}
                  aria-label="Close decrypted text"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="dialog-body">
                {decryptedClipboard.downloadedFiles.length > 0 ? (
                  <p className="inline-feedback inline-feedback-ok" style={{ marginBottom: 12 }}>
                    <Check size={13} />
                    <span>
                      Downloaded: {decryptedClipboard.downloadedFiles.join(", ")}
                    </span>
                  </p>
                ) : null}
                <textarea
                  className="textarea mono"
                  readOnly
                  rows={8}
                  value={decryptedClipboard.text}
                />
              </div>
              <div className="dialog-footer">
                <button type="button" className="btn btn-secondary" onClick={onCloseDecryptedClipboard}>
                  Close
                </button>
                <button type="button" className="btn btn-primary" onClick={handleCopyDecrypted}>
                  {copiedText ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedText ? "Copied" : "Copy text"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
