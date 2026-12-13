/** Public serverless Modal proxy (holds the Adaption key server-side; no key ever reaches the browser). */
export const HOSTED_ADAPTION_PROXY_URL =
  'https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run';

export const DEFAULT_ADAPTION_PROXY_URL =
  import.meta.env.VITE_ADAPTION_PROXY_URL || HOSTED_ADAPTION_PROXY_URL;

export const ADAPTION_MODEL = 'gemma-4-26b-a4b-it';

export const ADAPTION_TIMEOUT_MS = 12000;

export const HYBRID_CONFIDENCE_THRESHOLD = 0.75;

/**
 * Resolves the effective Adaption proxy base URL (override first, then build-time env),
 * trimmed and stripped of any trailing slashes.
 */
export function getEffectiveProxyUrl(overrideUrl?: string): string {
  const candidate =
    typeof overrideUrl === 'string' && overrideUrl.trim().length > 0
      ? overrideUrl
      : DEFAULT_ADAPTION_PROXY_URL;
  return candidate.trim().replace(/\/+$/, '');
}

/**
 * Returns true when a valid Adaption proxy URL is configured (http(s) URL or relative path).
 */
export function isAdaptionConfigured(overrideUrl?: string): boolean {
  const url = getEffectiveProxyUrl(overrideUrl);
  if (!url) return false;
  return /^https?:\/\/.+/i.test(url) || url.startsWith('/');
}
