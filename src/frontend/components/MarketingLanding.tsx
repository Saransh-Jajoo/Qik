"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clipboard,
  Clock,
  FileText,
  Fingerprint,
  Lock,
  Menu,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Timer,
  Trash2,
  X
} from "lucide-react";
import { useState } from "react";
import BrandLogo from "@/frontend/components/BrandLogo";
import ThemeToggle from "@/frontend/components/ThemeToggle";
import type { Theme } from "@/frontend/lib/types";
import { APP_NAME, GITHUB_URL } from "@/shared/constants";

type MarketingLandingProps = {
  theme: Theme;
  onToggleTheme: () => void;
  onEnterLobby: () => void;
};

const FEATURES = [
  {
    icon: Lock,
    title: "Browser-side encryption",
    description: "Your browser encrypts content before it reaches storage."
  },
  {
    icon: Timer,
    title: "Temporary sharing",
    description: "Control how long content remains available."
  },
  {
    icon: Search,
    title: "Recipient discovery",
    description: "Find recipients through temporary handles and verify their fingerprints."
  },
  {
    icon: Clipboard,
    title: "Files and clipboard",
    description: "Share individual files, multiple files, text or both together."
  }
];

const STEPS = [
  {
    number: "01",
    title: "Join",
    description: "Choose a temporary handle."
  },
  {
    number: "02",
    title: "Send",
    description: "Find your recipient, attach content and configure expiration."
  },
  {
    number: "03",
    title: "Vanish",
    description: "The share becomes unavailable according to its configured policy."
  }
];

const SECURITY_ITEMS = [
  {
    icon: Lock,
    title: "Browser-side encryption",
    description:
      "Content is encrypted in your browser with AES-256-GCM before upload. Keys are wrapped per recipient using ephemeral ECDH P-256 and HKDF-SHA256."
  },
  {
    icon: ShieldCheck,
    title: "Recipient-side decryption",
    description:
      "Only a recipient holding the matching session private key can unwrap the transfer key and decrypt files or text inside their browser."
  },
  {
    icon: Fingerprint,
    title: "Fingerprint verification",
    description:
      "Each temporary handle displays a SHA-256 key fingerprint so you can confirm you are sending to the intended session before encrypting."
  },
  {
    icon: Clock,
    title: "Temporary sharing policies",
    description:
      "Transfers expire after a configured time window (up to 4 hours) or after a bounded number of downloads (1 to 5, including single-open)."
  },
  {
    icon: Server,
    title: "Encrypted payload storage",
    description:
      "Storage receives ciphertext and minimal routing metadata required to deliver the share. Plaintext file contents are not sent to the server."
  },
  {
    icon: Trash2,
    title: "Automated cleanup",
    description:
      "Exhausted shares trigger deletion after delivery. Scheduled cleanup removes expired records, stale handles, and orphaned blobs."
  }
];

export default function MarketingLanding({
  theme,
  onToggleTheme,
  onEnterLobby
}: MarketingLandingProps) {
  const reduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const ease = [0.16, 1, 0.3, 1] as const;

  const closeMenuAndScroll = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a href="#top" className="landing-logo-link" aria-label={`${APP_NAME} home`}>
            <BrandLogo theme={theme} size="md" />
          </a>

          <nav className="landing-nav-links" aria-label="Primary navigation">
            <a href="#product">Product</a>
            <a href="#how-it-works">How it works</a>
            <a href="#security">Security</a>
          </nav>

          <div className="landing-nav-actions">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} size="sm" />
            <button
              type="button"
              className="btn btn-primary btn-sm landing-nav-cta"
              onClick={onEnterLobby}
            >
              Enter lobby
              <ArrowRight size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-sm landing-menu-btn"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen ? (
            <motion.div
              className="landing-mobile-menu"
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
            >
              <button type="button" onClick={() => closeMenuAndScroll("product")}>
                Product
              </button>
              <button type="button" onClick={() => closeMenuAndScroll("how-it-works")}>
                How it works
              </button>
              <button type="button" onClick={() => closeMenuAndScroll("security")}>
                Security
              </button>
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterLobby();
                }}
              >
                Enter lobby
                <ArrowRight size={15} />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="container hero-grid">
            <motion.div
              className="hero-copy"
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease }}
            >
              <span className="eyebrow">PRIVATE FILE SHARING</span>
              <h1 className="hero-title">
                Share fast.
                <br />
                <span className="text-accent">Leave nothing behind.</span>
              </h1>
              <p className="hero-description">
                Send encrypted files and clipboard text directly to someone. No accounts, no
                permanent links, just quick and private transfers.
              </p>

              <ul className="hero-indicators" aria-label="Core properties">
                <li>
                  <Check size={14} strokeWidth={2.25} />
                  <span>Browser-side encryption</span>
                </li>
                <li>
                  <Check size={14} strokeWidth={2.25} />
                  <span>Temporary sharing</span>
                </li>
                <li>
                  <Check size={14} strokeWidth={2.25} />
                  <span>No account required</span>
                </li>
              </ul>

              <div className="hero-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={onEnterLobby}>
                  Enter the lobby
                  <ArrowRight size={16} strokeWidth={2} />
                </button>
                <a href="#how-it-works" className="btn btn-secondary btn-lg">
                  How it works
                </a>
              </div>
            </motion.div>

            <motion.div
              className="hero-preview-wrap"
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease }}
              aria-label="Illustrative transfer preview"
            >
              <div className="preview-window">
                <div className="preview-window-bar">
                  <div className="preview-brand-row">
                    <BrandLogo theme={theme} variant="mark" size="sm" />
                    <span>New transfer</span>
                  </div>
                  <span className="preview-label-tag">Illustrative preview</span>
                </div>

                <div className="preview-body">
                  <div className="preview-file-card">
                    <div className="preview-file-icon">
                      <FileText size={18} strokeWidth={1.75} />
                    </div>
                    <div className="preview-file-meta">
                      <strong>launch-assets.zip</strong>
                      <span>14.2 MB · Files + Text</span>
                    </div>
                    <span className="preview-ready-pill">
                      <Lock size={11} strokeWidth={2.2} />
                      Encrypted
                    </span>
                  </div>

                  <div className="preview-row">
                    <span className="preview-row-label">Recipient</span>
                    <div className="preview-recipient-chip">
                      <span className="preview-avatar">M</span>
                      <span className="preview-recipient-name">maya.k</span>
                      <span className="mono preview-fp">7A3F-9C21-D4E8-02B1</span>
                    </div>
                  </div>

                  <div className="preview-row">
                    <span className="preview-row-label">Expiration</span>
                    <div className="preview-policy-value">
                      <Clock size={13} strokeWidth={1.85} />
                      <span>Available for one open</span>
                    </div>
                  </div>

                  <div className="preview-row">
                    <span className="preview-row-label">Encryption</span>
                    <div className="preview-cipher-value">
                      <ShieldCheck size={13} strokeWidth={1.85} />
                      <span className="mono">AES-256-GCM · ECDH P-256</span>
                    </div>
                  </div>

                  <div className="preview-progress-card">
                    <div className="preview-progress-top">
                      <span className="preview-progress-status">
                        <CheckCircle2 size={14} strokeWidth={2} />
                        Transfer completed
                      </span>
                      <span className="mono preview-progress-pct">100%</span>
                    </div>
                    <div className="preview-progress-track">
                      <div className="preview-progress-fill" />
                    </div>
                    <p className="preview-progress-note">
                      Ciphertext stored temporarily until opened or expired.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="product" className="landing-section">
          <div className="container">
            <div className="section-intro">
              <span className="eyebrow">Product</span>
              <h2>Built for short-lived handoffs.</h2>
              <p>
                Everything needed to move sensitive files or snippets between two open browsers,
                without accounts or clutter.
              </p>
            </div>

            <div className="features-grid">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <article key={title} className="feature-card">
                  <div className="feature-icon-box">
                    <Icon size={18} strokeWidth={1.75} />
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section landing-section-bordered">
          <div className="container">
            <div className="section-intro">
              <span className="eyebrow">How it works</span>
              <h2>Three straightforward steps.</h2>
            </div>

            <ol className="steps-grid">
              {STEPS.map((step) => (
                <li key={step.number} className="step-card">
                  <span className="step-num mono">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="security" className="landing-section landing-section-bordered">
          <div className="container">
            <div className="section-intro">
              <span className="eyebrow">Security</span>
              <h2>Designed around client-side encryption.</h2>
              <p>
                Plaintext stays in your browser during encryption and decryption. Every transfer is
                bounded by explicit lifetime policies and cleanup routines.
              </p>
            </div>

            <div className="security-grid">
              {SECURITY_ITEMS.map(({ icon: Icon, title, description }) => (
                <article key={title} className="security-card">
                  <div className="security-card-head">
                    <Icon size={16} strokeWidth={1.85} className="text-accent" />
                    <h3>{title}</h3>
                  </div>
                  <p>{description}</p>
                </article>
              ))}
            </div>

            <div className="security-note-bar">
              <RefreshCw size={14} strokeWidth={1.85} />
              <p>
                No system provides absolute anonymity. Transport metadata (such as IP-based rate
                limiting) and temporary routing records exist briefly to operate the service.
              </p>
            </div>

            <div className="landing-bottom-cta">
              <div>
                <h3>Ready to send something privately?</h3>
                <p>Join with a temporary handle in under five seconds.</p>
              </div>
              <button type="button" className="btn btn-primary btn-lg" onClick={onEnterLobby}>
                Enter the lobby
                <ArrowRight size={16} strokeWidth={2} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container landing-footer-inner">
          <div className="landing-footer-brand">
            <BrandLogo theme={theme} size="sm" />
            <span className="footer-tagline">Share fast. Leave nothing behind.</span>
          </div>

          <div className="landing-footer-links">
            <a href="#product">Product</a>
            <a href="#security">Security</a>
            <button type="button" className="footer-link-btn" onClick={() => setPrivacyOpen(true)}>
              Privacy
            </button>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>

          <p className="footer-copy">© {new Date().getFullYear()} {APP_NAME}</p>
        </div>
      </footer>

      <AnimatePresence>
        {privacyOpen ? (
          <motion.div
            className="dialog-backdrop"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setPrivacyOpen(false)}
          >
            <motion.div
              className="dialog-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="privacy-dialog-title"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="dialog-header">
                <div className="dialog-title-with-icon">
                  <Shield size={16} className="text-accent" />
                  <h2 id="privacy-dialog-title">Privacy summary</h2>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  onClick={() => setPrivacyOpen(false)}
                  aria-label="Close privacy summary"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="dialog-body privacy-dialog-copy">
                <p>
                  <strong>Temporary sessions:</strong> Handles and public keys are created per
                  session. Private keys stay in browser memory and are discarded when you leave or
                  close the tab.
                </p>
                <p>
                  <strong>Local encryption:</strong> Files and clipboard text are encrypted inside
                  your browser before upload. The server stores encrypted payloads and minimal
                  delivery metadata (sender handle, fingerprint, size, and expiration policy).
                </p>
                <p>
                  <strong>Local storage:</strong> Only your theme preference and last used handle
                  are saved in <span className="mono">localStorage</span>. No encryption keys or
                  shared payloads are persisted there.
                </p>
                <p>
                  <strong>Retention:</strong> Shares expire according to your chosen policy and are
                  removed by post-download cleanup and scheduled sweeps. Standard operational
                  signals such as IP addresses are used transiently for rate limiting.
                </p>
              </div>
              <div className="dialog-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPrivacyOpen(false)}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
