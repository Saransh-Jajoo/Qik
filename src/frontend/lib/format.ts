import type { PolicyPreset } from "@/frontend/lib/types";
import type { ContentType } from "@/shared/constants";

export function sanitizeName(name: string) {
  return (
    String(name || "shared-file")
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180) || "shared-file"
  );
}

export function formatBytes(size: number) {
  if (!Number.isFinite(size) || size < 0) return "0 B";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")} MB`;
}

export function formatTimeLeft(expiresAt: number, nowSec = Math.floor(Date.now() / 1000)) {
  const remaining = Math.max(0, expiresAt - nowSec);
  if (remaining === 0) return "Expired";
  if (remaining < 60) return `${remaining}s left`;
  if (remaining < 3600) return `${Math.ceil(remaining / 60)}m left`;
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.ceil((remaining % 3600) / 60);
  return minutes ? `${hours}h ${minutes}m left` : `${hours}h left`;
}

export function formatRelativeTime(timestampSec: number, nowSec = Math.floor(Date.now() / 1000)) {
  const diff = Math.max(0, nowSec - timestampSec);
  if (diff < 10) return "Just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function formatDurationMinutes(minutes: number) {
  if (minutes === 1) return "1 minute";
  if (minutes < 60) return `${minutes} minutes`;
  if (minutes === 60) return "1 hour";
  if (minutes % 60 === 0) return `${minutes / 60} hours`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins}m`;
}

export function describePolicy(
  preset: PolicyPreset,
  expiryMinutes: number,
  downloadLimit: number
) {
  if (preset === "time") {
    return `Available for ${formatDurationMinutes(expiryMinutes)}.`;
  }
  if (preset === "single_open") {
    return "Available for one open.";
  }
  if (preset === "single_copy") {
    return "Expires after one copy event.";
  }
  return downloadLimit === 1
    ? "Expires after 1 download."
    : `Expires after ${downloadLimit} downloads.`;
}

export function formatContentTypeLabel(contentType: ContentType) {
  if (contentType === "clipboard") return "Text";
  if (contentType === "both") return "Files + Text";
  return "Files";
}

export function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {})
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || response.statusText || "Request failed.");
  }

  return response.json() as Promise<T>;
}

export function downloadBuffer(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = sanitizeName(filename);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function errorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed.";
  if (message.toLowerCase().includes("failed to retrieve the client token")) {
    return "Upload token could not be created. Configure BLOB_READ_WRITE_TOKEN and Redis environment variables, then redeploy.";
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return "Upload timed out. Check your connection and try again.";
  }
  if (message.toLowerCase().includes("request was aborted")) {
    return "Upload timed out. Check your connection and try again.";
  }
  if (message.toLowerCase().includes("fetch failed")) {
    return "Unable to reach the server. Check your connection or local environment setup.";
  }
  return message;
}
