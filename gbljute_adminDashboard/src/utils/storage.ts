import {
  AUTH_REFRESH_TOKEN_KEY,
  AUTH_TOKEN_KEY,
} from './constants';

export const getAccessToken = (): string | null =>
  localStorage.getItem(AUTH_TOKEN_KEY);

export const getRefreshToken = (): string | null =>
  localStorage.getItem(AUTH_REFRESH_TOKEN_KEY);

export const setAuthTokens = (accessToken: string, refreshToken: string): void => {
  localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
  localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
};

export const clearAuthTokens = (): void => {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
};

export const isAuthenticated = (): boolean => Boolean(getAccessToken());
