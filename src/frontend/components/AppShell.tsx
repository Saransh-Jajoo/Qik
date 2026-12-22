"use client";

import {
  AlertCircle,
  ArrowUpRight,
  Home,
  Inbox,
  LogOut,
  Plus,
  Send,
  ShieldCheck
} from "lucide-react";
import type { ReactNode } from "react";
import BrandLogo from "@/frontend/components/BrandLogo";
import ThemeToggle from "@/frontend/components/ThemeToggle";
import { FingerprintBadge } from "@/frontend/components/UiPrimitives";
import type { AppView, Identity, Session, Theme } from "@/frontend/lib/types";

type AppShellProps = {
  theme: Theme;
  onToggleTheme: () => void;
  session: Session;
  identity: Identity;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  inboxCount: number;
  sentCount: number;
  connected: boolean;
  onRequestLogout: () => void;
  children: ReactNode;
};

export default function AppShell({
  theme,
  onToggleTheme,
  session,
  identity,
  activeView,
  onSelectView,
  inboxCount,
  sentCount,
  connected,
  onRequestLogout,
  children
}: AppShellProps) {
  const navItems: Array<{
    id: AppView;
    label: string;
    mobileLabel: string;
    icon: typeof Inbox;
    badge?: number;
  }> = [
    { id: "inbox", label: "Inbox", mobileLabel: "Inbox", icon: Inbox, badge: inboxCount || undefined },
    { id: "compose", label: "New transfer", mobileLabel: "Send", icon: Plus },
    { id: "sent", label: "Sent", mobileLabel: "Sent", icon: Send, badge: sentCount || undefined },
    { id: "security", label: "Security", mobileLabel: "Security", icon: ShieldCheck }
  ];

  return (
    <div className="workspace-shell">
      <aside className="sidebar" aria-label="Application navigation">
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-brand-btn"
            onClick={() => onSelectView("home")}
            aria-label="Go to home"
          >
            <BrandLogo theme={theme} size="sm" />
          </button>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} size="sm" />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-full sidebar-compose-btn"
          onClick={() => onSelectView("compose")}
        >
          <Plus size={15} strokeWidth={2.2} />
          <span>New transfer</span>
        </button>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-nav-item ${activeView === "home" ? "active" : ""}`}
            onClick={() => onSelectView("home")}
            aria-current={activeView === "home" ? "page" : undefined}
          >
            <Home size={16} strokeWidth={1.75} />
            <span>Home</span>
          </button>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-item ${isActive ? "active" : ""}`}
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={16} strokeWidth={1.75} />
                <span>{item.label}</span>
                {item.badge ? <span className="nav-badge mono">{item.badge}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="session-card">
            <div className="session-card-top">
              <div className="session-avatar">{session.username.slice(0, 1).toUpperCase()}</div>
              <div className="session-meta">
                <strong>{session.username}</strong>
                <span className={`conn-status ${connected ? "is-online" : "is-offline"}`}>
                  <span className="conn-dot" />
                  {connected ? "Connected" : "Reconnecting"}
                </span>
              </div>
            </div>
            <FingerprintBadge fingerprint={identity.fingerprint} copyable compact />
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={onRequestLogout}
          >
            <LogOut size={15} strokeWidth={1.75} />
            <span>Leave lobby</span>
          </button>
        </div>
      </aside>

      <header className="mobile-app-header">
        <button
          type="button"
          className="mobile-brand-btn"
          onClick={() => onSelectView("home")}
          aria-label="Go to home"
        >
          <BrandLogo theme={theme} variant="mark" size="sm" />
          <div className="mobile-session-text">
            <strong>{session.username}</strong>
            <span className={`conn-status ${connected ? "is-online" : "is-offline"}`}>
              <span className="conn-dot" />
              {connected ? "Connected" : "Offline"}
            </span>
          </div>
        </button>
        <div className="mobile-header-actions">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} size="sm" />
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onRequestLogout}
            aria-label="Leave lobby"
            title="Leave lobby"
          >
            <LogOut size={15} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <main className="workspace-main">
        <div className="workspace-content">
          {!session.blobConfigured ? (
            <div className="system-banner system-banner-warn" role="alert">
              <AlertCircle size={16} />
              <div>
                <strong>File uploads are not configured.</strong>
                <span>
                  {" "}
                  Text clipboard sharing still works, or set{" "}
                  <code className="mono">BLOB_READ_WRITE_TOKEN</code> to enable file transfers.
                </span>
              </div>
            </div>
          ) : null}

          {!session.durableStore ? (
            <div className="system-banner system-banner-info" role="status">
              <ArrowUpRight size={15} />
              <span>
                Running with in-memory session storage (local dev). Configure Upstash Redis for
                persistent multi-instance production use.
              </span>
            </div>
          ) : null}

          {children}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-item ${activeView === "home" ? "active" : ""}`}
          onClick={() => onSelectView("home")}
        >
          <Home size={18} strokeWidth={1.75} />
          <span>Home</span>
        </button>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${isActive ? "active" : ""}`}
              onClick={() => onSelectView(item.id)}
            >
              <span className="mobile-nav-icon-wrap">
                <Icon size={18} strokeWidth={1.75} />
                {item.badge ? <span className="mobile-nav-dot">{item.badge}</span> : null}
              </span>
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
