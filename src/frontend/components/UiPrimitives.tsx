"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  Info,
  Loader2,
  ShieldCheck,
  X
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { ToastMessage } from "@/frontend/lib/types";

export function FingerprintBadge({
  fingerprint,
  verified = true,
  copyable = false,
  compact = false
}: {
  fingerprint: string;
  verified?: boolean;
  copyable?: boolean;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(fingerprint);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <span
      className={`fp-badge ${verified ? "fp-verified" : "fp-unverified"} ${compact ? "fp-compact" : ""}`}
      title={verified ? "Session key fingerprint" : "Sender identity could not be verified"}
    >
      {verified ? (
        <Fingerprint size={compact ? 11 : 12} strokeWidth={1.8} />
      ) : (
        <AlertTriangle size={compact ? 11 : 12} strokeWidth={1.8} />
      )}
      <span className="mono">{fingerprint}</span>
      {copyable ? (
        <button
          type="button"
          className="fp-copy-btn"
          onClick={handleCopy}
          aria-label="Copy fingerprint"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
        </button>
      ) : null}
    </span>
  );
}

export function VerificationBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="status-pill status-pill-ok">
      <ShieldCheck size={12} strokeWidth={2} />
      Active handle
    </span>
  ) : (
    <span className="status-pill status-pill-warn">
      <AlertTriangle size={12} strokeWidth={2} />
      Unknown sender
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state-box">
      <div className="empty-state-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="loading-state-box" role="status" aria-live="polite">
      <Loader2 size={18} className="spin" />
      <span>{label}</span>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  busy = false,
  onConfirm,
  onCancel,
  children
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onCancel, open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="dialog-backdrop"
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!busy) onCancel();
          }}
        >
          <motion.div
            className="dialog-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dialog-header">
              <h2 id="dialog-title">{title}</h2>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={onCancel}
                disabled={busy}
                aria-label="Close dialog"
              >
                <X size={15} />
              </button>
            </div>
            {description ? <p className="dialog-desc">{description}</p> : null}
            {children ? <div className="dialog-body">{children}</div> : null}
            <div className="dialog-footer">
              <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
                {cancelLabel}
              </button>
              <button
                type="button"
                className={`btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`}
                onClick={onConfirm}
                disabled={busy}
              >
                {busy ? <Loader2 size={15} className="spin" /> : null}
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function ToastContainer({
  toasts,
  onDismiss
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="toast-stack" aria-live="polite" aria-relevant="additions">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            className={`toast toast-${toast.kind}`}
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            role="status"
          >
            <span className="toast-icon">
              {toast.kind === "success" ? (
                <CheckCircle2 size={16} />
              ) : toast.kind === "error" ? (
                <AlertCircle size={16} />
              ) : (
                <Info size={16} />
              )}
            </span>
            <div className="toast-copy">
              <strong>{toast.title}</strong>
              {toast.description ? <span>{toast.description}</span> : null}
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
