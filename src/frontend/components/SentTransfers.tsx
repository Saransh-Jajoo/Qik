"use client";

import { Clipboard, Clock, FileText, Info, Plus, Send } from "lucide-react";
import { EmptyState } from "@/frontend/components/UiPrimitives";
import {
  describePolicy,
  formatBytes,
  formatContentTypeLabel,
  formatRelativeTime,
  formatTimeLeft
} from "@/frontend/lib/format";
import type { SentTransfer } from "@/frontend/lib/types";

type SentTransfersProps = {
  transfers: SentTransfer[];
  nowSec: number;
  onNewTransfer: () => void;
};

export default function SentTransfers({
  transfers,
  nowSec,
  onNewTransfer
}: SentTransfersProps) {
  return (
    <div className="view-stack">
      <div className="page-header">
        <div>
          <h1>Sent</h1>
          <p>Transfers encrypted and dispatched during this browser session.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onNewTransfer}>
          <Plus size={14} strokeWidth={2.2} />
          <span>New transfer</span>
        </button>
      </div>

      <div className="info-note-bar">
        <Info size={14} />
        <span>
          Outgoing history is kept only in memory for this session and clears when you leave the
          lobby. Recipient opens are not tracked here.
        </span>
      </div>

      {transfers.length === 0 ? (
        <section className="panel">
          <EmptyState
            icon={<Send size={22} strokeWidth={1.75} />}
            title="No outgoing transfers yet"
            description="When you encrypt and send files or text, a summary of the transfer and its expiration window will appear here for this session."
            action={
              <button type="button" className="btn btn-primary" onClick={onNewTransfer}>
                <Plus size={15} />
                New transfer
              </button>
            }
          />
        </section>
      ) : (
        <ul className="sent-list">
          {transfers.map((item) => {
            const expired = item.expiresAt <= nowSec;
            const expiring = !expired && item.expiresAt - nowSec <= 300;
            const minutes = Math.max(1, Math.round((item.expiresAt - item.createdAt) / 60));

            return (
              <li key={item.shareId} className={`panel sent-card ${expired ? "is-expired" : ""}`}>
                <div className="sent-card-icon">
                  {item.contentType === "clipboard" ? (
                    <Clipboard size={17} strokeWidth={1.75} />
                  ) : (
                    <FileText size={17} strokeWidth={1.75} />
                  )}
                </div>

                <div className="sent-card-body">
                  <div className="sent-card-top">
                    <strong>{item.originalName}</strong>
                    <span
                      className={`state-chip ${
                        expired
                          ? "state-chip-expired"
                          : expiring
                            ? "state-chip-expiring"
                            : "state-chip-new"
                      }`}
                    >
                      {expired ? "Expired" : expiring ? "Expiring" : "Dispatched"}
                    </span>
                  </div>

                  <div className="sent-card-meta">
                    <span>
                      To:{" "}
                      <strong>{item.recipients.map((r) => r.username).join(", ")}</strong>
                    </span>
                    <span>{formatContentTypeLabel(item.contentType)}</span>
                    <span className="mono">{formatBytes(item.sizeBytes)}</span>
                    <span>{formatRelativeTime(item.createdAt, nowSec)}</span>
                  </div>

                  <div className="sent-card-bottom">
                    <span className="inbox-policy-tag">
                      <Clock size={12} />
                      {describePolicy(item.policyPreset, minutes, item.downloadLimit)}
                    </span>
                    <span className="mono sent-window">
                      {expired ? "Window ended" : formatTimeLeft(item.expiresAt, nowSec)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
