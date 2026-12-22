"use client";

import {
  ArrowRight,
  Clipboard,
  FileText,
  Inbox,
  Plus,
  Send,
  ShieldCheck
} from "lucide-react";
import { EmptyState, FingerprintBadge } from "@/frontend/components/UiPrimitives";
import {
  formatBytes,
  formatContentTypeLabel,
  formatRelativeTime,
  formatTimeLeft
} from "@/frontend/lib/format";
import type { AppView, Identity, SentTransfer, Session } from "@/frontend/lib/types";
import type { InboxClip } from "@/shared/types";

type DashboardHomeProps = {
  session: Session;
  identity: Identity;
  inbox: InboxClip[];
  sentTransfers: SentTransfer[];
  nowSec: number;
  onNavigate: (view: AppView) => void;
};

export default function DashboardHome({
  session,
  identity,
  inbox,
  sentTransfers,
  nowSec,
  onNavigate
}: DashboardHomeProps) {
  const recentInbox = inbox.slice(0, 3);
  const recentSent = sentTransfers.slice(0, 3);
  const hasActivity = inbox.length > 0 || sentTransfers.length > 0;

  return (
    <div className="view-stack">
      <section className="home-hero-card">
        <div className="home-hero-copy">
          <h1>Your private sharing space.</h1>
          <p>Send something. Receive something. Keep it temporary.</p>
          <div className="home-hero-actions">
            <button type="button" className="btn btn-primary" onClick={() => onNavigate("compose")}>
              <Plus size={15} strokeWidth={2.2} />
              New transfer
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate("inbox")}>
              <Inbox size={15} strokeWidth={1.85} />
              View inbox
              {inbox.length > 0 ? <span className="btn-count mono">{inbox.length}</span> : null}
            </button>
          </div>
        </div>

        <div className="home-identity-box">
          <span className="home-identity-label">Your temporary handle</span>
          <strong className="home-identity-name">{session.username}</strong>
          <FingerprintBadge fingerprint={identity.fingerprint} copyable />
          <p className="home-identity-note">
            Share your handle and fingerprint so senders can verify it is you.
          </p>
        </div>
      </section>

      {hasActivity ? (
        <div className="home-grid">
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Inbox</h2>
                <p>
                  {inbox.length === 0
                    ? "Nothing waiting right now."
                    : `${inbox.length} incoming ${inbox.length === 1 ? "share" : "shares"}.`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onNavigate("inbox")}
              >
                Open inbox
                <ArrowRight size={13} />
              </button>
            </div>

            {recentInbox.length > 0 ? (
              <ul className="compact-list">
                {recentInbox.map((clip) => (
                  <li key={clip.id} className="compact-row">
                    <span className="compact-row-icon">
                      {clip.contentType === "clipboard" ? (
                        <Clipboard size={15} />
                      ) : (
                        <FileText size={15} />
                      )}
                    </span>
                    <div className="compact-row-main">
                      <strong>
                        {clip.contentType === "clipboard"
                          ? "Clipboard text"
                          : clip.files.length > 1
                            ? `${clip.files.length} files`
                            : clip.filename}
                      </strong>
                      <span>
                        From {clip.senderName}
                        {!clip.senderVerified ? " (unknown)" : ""} · {formatBytes(clip.sizeBytes)}
                      </span>
                    </div>
                    <span className="compact-row-meta mono">
                      {clip.expiryMode === "time"
                        ? formatTimeLeft(clip.expiresAt, nowSec)
                        : `${clip.viewsLeft} left`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="compact-empty-line">Incoming encrypted shares will appear here.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Recent outgoing</h2>
                <p>
                  {sentTransfers.length === 0
                    ? "No transfers sent this session."
                    : `${sentTransfers.length} sent this session.`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onNavigate("sent")}
              >
                View sent
                <ArrowRight size={13} />
              </button>
            </div>

            {recentSent.length > 0 ? (
              <ul className="compact-list">
                {recentSent.map((item) => (
                  <li key={item.shareId} className="compact-row">
                    <span className="compact-row-icon">
                      <Send size={14} />
                    </span>
                    <div className="compact-row-main">
                      <strong>
                        {item.recipients.map((r) => r.username).join(", ")}
                      </strong>
                      <span>
                        {formatContentTypeLabel(item.contentType)} · {formatBytes(item.sizeBytes)} ·{" "}
                        {formatRelativeTime(item.createdAt, nowSec)}
                      </span>
                    </div>
                    <span className="compact-row-meta mono">
                      {item.expiresAt <= nowSec ? "Expired" : formatTimeLeft(item.expiresAt, nowSec)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="compact-empty-line">Transfers you send this session appear here.</p>
            )}
          </section>
        </div>
      ) : (
        <section className="panel">
          <EmptyState
            icon={<ShieldCheck size={22} strokeWidth={1.75} />}
            title="Ready for your first private transfer"
            description="Drop files or paste text, find a recipient by their temporary handle, verify their fingerprint, and encrypt straight in the browser."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate("compose")}
              >
                <Plus size={15} />
                Start a transfer
              </button>
            }
          />
        </section>
      )}
    </div>
  );
}
