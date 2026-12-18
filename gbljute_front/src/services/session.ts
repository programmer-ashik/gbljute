import { API_BASE_URL } from '@/utils/constants';
import { setAccessToken } from '@/utils/storage';

let inFlight: Promise<string | null> | null = null;

/**
 * Get a new access token using the httpOnly refresh cookie. Concurrent callers share one
 * request. Resolves to null when there is no valid session.
 */
export function refreshSession(): Promise<string | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!inFlight) {
    inFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/users/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'fetch',
          },
          body: '{}',
        });
        if (!response.ok) {
          setAccessToken(null);
          return null;
        }
        const payload = (await response.json()) as { data?: { accessToken?: string; token?: string } };
        const token = payload.data?.accessToken ?? payload.data?.token ?? null;
        setAccessToken(token);
        return token;
      } catch {
        setAccessToken(null);
        return null;
      } finally {
        inFlight = null;
      }
    })();
  }
  return inFlight;
}
