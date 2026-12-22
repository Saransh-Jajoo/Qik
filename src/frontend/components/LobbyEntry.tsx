"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  ShieldCheck
} from "lucide-react";
import type { FormEvent } from "react";
import BrandLogo from "@/frontend/components/BrandLogo";
import ThemeToggle from "@/frontend/components/ThemeToggle";
import type { Theme } from "@/frontend/lib/types";
import { APP_NAME } from "@/shared/constants";

const HANDLE_RE = /^[A-Za-z0-9_. -]{1,32}$/;

type LobbyEntryProps = {
  theme: Theme;
  onToggleTheme: () => void;
  onBack: () => void;
  username: string;
  onUsernameChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  errorText: string;
  statusText: string;
};

export default function LobbyEntry({
  theme,
  onToggleTheme,
  onBack,
  username,
  onUsernameChange,
  onSubmit,
  busy,
  errorText,
  statusText
}: LobbyEntryProps) {
  const reduceMotion = useReducedMotion();
  const trimmed = username.trim();
  const hasInput = username.length > 0;
  const isValidFormat = trimmed.length > 0 && HANDLE_RE.test(trimmed);

  return (
    <div className="lobby-entry-page">
      <header className="lobby-entry-header">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} disabled={busy}>
          <ArrowLeft size={15} />
          Back
        </button>
        <BrandLogo theme={theme} size="sm" />
        <ThemeToggle theme={theme} onToggle={onToggleTheme} size="sm" />
      </header>

      <main className="lobby-entry-main">
        <motion.div
          className="lobby-entry-card"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="lobby-entry-top">
            <BrandLogo theme={theme} variant="mark" size="lg" />
            <h1>Welcome to {APP_NAME}.</h1>
            <p>Choose a temporary identity to start sharing.</p>
          </div>

          <form onSubmit={onSubmit} className="lobby-entry-form" noValidate>
            <div className="form-field">
              <div className="form-label-row">
                <label htmlFor="lobby-handle">Display name / Handle</label>
                <span className="mono form-counter">{username.length}/32</span>
              </div>
              <input
                id="lobby-handle"
                type="text"
                className={`input input-lg ${hasInput && !isValidFormat ? "input-error" : ""}`}
                value={username}
                onChange={(event) => onUsernameChange(event.target.value)}
                maxLength={32}
                autoComplete="nickname"
                autoFocus
                spellCheck={false}
                placeholder="e.g. alex.dev"
                disabled={busy}
                aria-invalid={hasInput && !isValidFormat}
                aria-describedby="lobby-handle-help"
              />

              <div id="lobby-handle-help" className="handle-feedback">
                {errorText ? (
                  <p className="inline-feedback inline-feedback-error" role="alert">
                    <AlertCircle size={13} />
                    <span>{errorText}</span>
                  </p>
                ) : hasInput && !isValidFormat ? (
                  <p className="inline-feedback inline-feedback-error">
                    <AlertCircle size={13} />
                    <span>Use 1–32 letters, numbers, spaces, dots, underscores, or dashes.</span>
                  </p>
                ) : isValidFormat ? (
                  <p className="inline-feedback inline-feedback-ok">
                    <CheckCircle2 size={13} />
                    <span>Valid format. Availability is confirmed when you enter.</span>
                  </p>
                ) : (
                  <p className="inline-feedback">
                    <span>Letters, numbers, spaces, dots, underscores, or dashes.</span>
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={busy || !isValidFormat}
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>{statusText || "Creating browser keys..."}</span>
                </>
              ) : (
                <>
                  <span>Enter lobby</span>
                  <ArrowRight size={16} strokeWidth={2} />
                </>
              )}
            </button>
          </form>

          <div className="lobby-meta-list">
            <div className="lobby-meta-item">
              <KeyRound size={15} strokeWidth={1.75} />
              <span>An ephemeral ECDH P-256 keypair is generated in your browser on entry.</span>
            </div>
            <div className="lobby-meta-item">
              <Clock size={15} strokeWidth={1.75} />
              <span>No account or email required. Your handle expires when you leave.</span>
            </div>
            <div className="lobby-meta-item">
              <ShieldCheck size={15} strokeWidth={1.75} />
              <span>Private keys stay in memory and are never uploaded or saved locally.</span>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
