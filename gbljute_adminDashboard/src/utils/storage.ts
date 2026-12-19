import { AUTH_REFRESH_TOKEN_KEY, AUTH_TOKEN_KEY } from './constants';

/**
 * Session tokens.
 *
 * The access token is kept in memory only, never in localStorage, so a script injected
 * into the page cannot lift a long-lived token from storage. The refresh token never
 * reaches JavaScript at all: the server keeps it in an httpOnly cookie, and the app
 * restores the session on load by calling /users/refresh (see AuthInitializer).
 */
let accessToken: string | null = null;

// Remove tokens saved by older versions of the admin.
try {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
} catch {
  // Storage can be unavailable (private mode); nothing to clean up then.
}

export const getAccessToken = (): string | null => accessToken;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};

/** Kept for existing callers; the refresh token now lives only in the httpOnly cookie. */
export const getRefreshToken = (): string | null => null;

export const setAuthTokens = (token: string, _refreshToken?: string): void => {
  accessToken = token;
};

export const clearAuthTokens = (): void => {
  accessToken = null;
};

export const isAuthenticated = (): boolean => Boolean(accessToken);
