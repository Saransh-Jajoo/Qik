const PLACEHOLDER_PATTERN =
  /your[-_]|replace_with|vercel_blob_read_write_token|your_redis|placeholder|example\.com|<|^\s*$/i;

export function isConfiguredSecret(value: string | undefined): boolean {
  const trimmed = String(value || "").trim();
  if (trimmed.length < 12) return false;
  return !PLACEHOLDER_PATTERN.test(trimmed);
}

export function isUsableUpstashRedis(url?: string, token?: string): boolean {
  if (!isConfiguredSecret(url) || !isConfiguredSecret(token)) return false;
  try {
    const hostname = new URL(String(url)).hostname;
    return hostname.endsWith(".upstash.io");
  } catch {
    return false;
  }
}

export function isBlobConfigured(): boolean {
  return isConfiguredSecret(process.env.BLOB_READ_WRITE_TOKEN);
}