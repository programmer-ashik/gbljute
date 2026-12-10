const isLoopbackHost = (hostname: string) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

/**
 * Prefer a same-origin `/api/v1` path when the dashboard is opened from a LAN IP.
 * That keeps login working through the Vite proxy instead of calling localhost
 * (which is a different origin than http://192.168.x.x:5173).
 */
const resolveApiBaseUrl = (): string => {
  const fallback = '/api/v1';
  const configured = configuredApiBaseUrl?.trim();

  if (!configured) {
    return fallback;
  }

  if (typeof window === 'undefined') {
    return configured;
  }

  try {
    const apiUrl = new URL(configured, window.location.origin);
    if (isLoopbackHost(apiUrl.hostname) && !isLoopbackHost(window.location.hostname)) {
      return fallback;
    }
  } catch {
    return configured;
  }

  return configured;
};

export const API_BASE_URL = resolveApiBaseUrl();

export const AUTH_TOKEN_KEY = 'gbljute_admin_access_token';
export const AUTH_REFRESH_TOKEN_KEY = 'gbljute_admin_refresh_token';

export const ADMIN_ROLES = ['admin', 'super_admin'] as const;
