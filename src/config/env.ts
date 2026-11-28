/**
 * Runtime environment configuration.
 *
 * In Docker, /config.js is generated at container startup from env vars and sets
 * window.__CV_ENV__. In local dev, Vite injects import.meta.env at build time.
 * This module merges both — runtime values take precedence.
 */

interface CvEnv {
  VITE_API_BASE_URL?: string;
  VITE_FACEBOOK_APP_ID?: string;
  VITE_GOOGLE_CLIENT_ID?: string;
  VITE_WS_ENABLED?: string;
}

const runtimeEnv: CvEnv = (window as any).__CV_ENV__ ?? {};

/** Read an env var — prefers runtime (Docker) over build-time (Vite). */
function get(key: keyof CvEnv): string {
  return runtimeEnv[key] || (import.meta.env[key] as string) || '';
}

export const env = {
  API_BASE_URL: get('VITE_API_BASE_URL'),
  FACEBOOK_APP_ID: get('VITE_FACEBOOK_APP_ID'),
  GOOGLE_CLIENT_ID: get('VITE_GOOGLE_CLIENT_ID'),
  WS_ENABLED: get('VITE_WS_ENABLED'),
};
