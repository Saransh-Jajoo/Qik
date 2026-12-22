"use client";

import {
  ChevronDown,
  Clock,
  Fingerprint,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  Trash2
} from "lucide-react";
import { useState } from "react";
import { FingerprintBadge } from "@/frontend/components/UiPrimitives";
import type { Identity, Session } from "@/frontend/lib/types";
import {
  CURVE,
  MAX_CLIPBOARD_TEXT_BYTES,
  MAX_DOWNLOAD_LIMIT,
  MAX_EXPIRY_MINUTES,
  MAX_FILE_SIZE_BYTES
} from "@/shared/constants";

type SecurityPanelProps = {
  session: Session;
  identity: Identity;
  connected: boolean;
};

const PILLARS = [
  {
    icon: Lock,
    title: "Encryption happens in the browser",
    body: "Files and clipboard text are encrypted locally using Web Crypto before leaving your device."
  },
  {
    icon: Server,
    title: "Encrypted payload storage",
    body: "The server stores ciphertext and only the delivery metadata required to route and expire the share."
  },
  {
    icon: KeyRound,
    title: "Recipient-side decryption",
    body: "Transfer keys are wrapped specifically for each recipient's public key and unwrapped only in their browser."
  },
  {
    icon: Fingerprint,
    title: "Fingerprint verification",
    body: "Compare short SHA-256 fingerprints with your recipient out-of-band to confirm you are targeting the right session."
  },
  {
    icon: Clock,
    title: "Temporary identifiers & policies",
    body: "Handles are ephemeral. Every share is bounded by either a time window or a download limit."
  },
  {
    icon: Trash2,
    title: "Automatic cleanup",
    body: "Exhausted shares are deleted after delivery. Leaving the lobby purges your active handle and session shares."
  }
];

export default function SecurityPanel({ session, identity, connected }: SecurityPanelProps) {
  const [techOpen, setTechOpen] = useState(false);

  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h1>Security &amp; privacy</h1>
          <p>How this session protects your transfers and handles temporary data.</p>
        </div>
      </div>

      <section className="panel security-session-card">
        <div className="security-session-info">
          <span className="eyebrow">Active session identity</span>
          <div className="security-handle-row">
            <strong>{session.username}</strong>
            <span className={`status-pill ${connected ? "status-pill-ok" : "status-pill-warn"}`}>
              <span className="conn-dot" />
              {connected ? "Active heartbeat" : "Reconnecting"}
            </span>
          </div>
          <FingerprintBadge fingerprint={identity.fingerprint} copyable />
        </div>

        <div className="security-env-list">
          <div className="security-env-row">
            <span>Browser encryption</span>
            <strong className="text-ok">Active</strong>
          </div>
          <div className="security-env-row">
            <span>Blob storage</span>
            <strong className={session.blobConfigured ? "text-ok" : "text-warn"}>
              {session.blobConfigured ? "Configured" : "Not configured"}
            </strong>
          </div>
          <div className="security-env-row">
            <span>Metadata store</span>
            <strong>{session.durableStore ? "Durable (Redis)" : "In-memory (dev)"}</strong>
          </div>
        </div>
      </section>

      <section className="security-pillars-grid">
        {PILLARS.map(({ icon: Icon, title, body }) => (
          <article key={title} className="panel security-pillar-card">
            <div className="feature-icon-box">
              <Icon size={17} strokeWidth={1.75} />
            </div>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </section>

      <section className="panel security-accordion">
        <button
          type="button"
          className="security-accordion-trigger"
          onClick={() => setTechOpen((open) => !open)}
          aria-expanded={techOpen}
        >
          <span className="security-accordion-title">
            <ShieldCheck size={16} className="text-accent" />
            <span>Technical details</span>
          </span>
          <ChevronDown
            size={16}
            className={`accordion-chevron ${techOpen ? "is-open" : ""}`}
          />
        </button>

        {techOpen ? (
          <div className="security-tech-body">
            <dl className="tech-spec-grid">
              <div>
                <dt>Key agreement</dt>
                <dd className="mono">ECDH ({CURVE})</dd>
              </div>
              <div>
                <dt>Key derivation</dt>
                <dd className="mono">HKDF-SHA256</dd>
              </div>
              <div>
                <dt>Payload cipher</dt>
                <dd className="mono">AES-256-GCM (12-byte IV)</dd>
              </div>
              <div>
                <dt>Fingerprint</dt>
                <dd className="mono">SHA-256(SPKI)[0..8]</dd>
              </div>
              <div>
                <dt>File limit</dt>
                <dd className="mono">{MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB per share</dd>
              </div>
              <div>
                <dt>Clipboard limit</dt>
                <dd className="mono">{MAX_CLIPBOARD_TEXT_BYTES / 1024} KB UTF-8</dd>
              </div>
              <div>
                <dt>Max time expiry</dt>
                <dd className="mono">{MAX_EXPIRY_MINUTES / 60} hours (client policy)</dd>
              </div>
              <div>
                <dt>Max download cap</dt>
                <dd className="mono">{MAX_DOWNLOAD_LIMIT} downloads per share</dd>
              </div>
            </dl>
            <p className="security-caveat">
              Private keys remain in browser memory and are not stored in{" "}
              <code className="mono">localStorage</code> or transmitted to the server. Operational
              metadata (such as IP addresses for rate limiting, handles, sizes, and expiration
              timestamps) is processed briefly to deliver and clean up shares.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
