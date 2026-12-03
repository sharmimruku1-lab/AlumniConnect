import { previewRequest } from '@/preview/previewApi';
import { useAuthStore } from '@/stores/useAuthStore';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  /** Set true only for the refresh call itself, to avoid an infinite retry loop. */
  isRefreshCall?: boolean;
}

async function parseErrorBody(res: Response): Promise<{ code: string; message: string; details?: unknown }> {
  try {
    const json = await res.json();
    return json.error ?? { code: 'UNKNOWN_ERROR', message: res.statusText };
  } catch {
    return { code: 'UNKNOWN_ERROR', message: res.statusText };
  }
}

async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const accessToken = useAuthStore.getState().accessToken;

  return fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include', // sends the httpOnly refresh cookie automatically
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

/**
 * Typed fetch wrapper. On a 401 (expired access token), attempts exactly one
 * silent refresh via the httpOnly cookie and retries the original request —
 * architecture §12. If the refresh itself fails, the session is cleared and
 * the caller's original 401 propagates (the route guard sends the user to
 * /login).
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (import.meta.env.VITE_PREVIEW === 'true') return previewRequest<T>(path, options);

  let res = await rawRequest(path, options);

  if (res.status === 401 && !options.isRefreshCall) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      res = await rawRequest(path, options);
    }
  }

  if (!res.ok) {
    const error = await parseErrorBody(res);
    // An admin suspended this account: end the session; the app shell sends them to /login.
    if (res.status === 403 && error.code === 'ACCOUNT_SUSPENDED') useAuthStore.getState().clearSession();
    throw new ApiError(res.status, error.code, error.message, error.details);
  }

  // Some action endpoints return 204, or 201 with an empty body. Never call
  // res.json() on an empty payload — that rejects the promise and the UI
  // looks like the button did nothing.
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text.trim()) return undefined as T;
  return JSON.parse(text) as T;
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Coalesces every concurrent caller (401-triggered retries AND the boot-time
 * session restore in SessionBoot.tsx) into a single in-flight refresh call.
 * This matters more than it looks: React 18 StrictMode double-invokes
 * effects in dev, so SessionBoot's effect fires twice — without this shared
 * coalescing, both calls would present the same pre-rotation cookie, and the
 * second one would look exactly like a stolen-token replay to the backend's
 * reuse-detection, revoking the whole session it was trying to restore.
 */
export async function tryRefresh(): Promise<boolean> {
  if (import.meta.env.VITE_PREVIEW === 'true') {
    useAuthStore.getState().setAccessToken('preview-token');
    return true;
  }
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await rawRequest('/auth/refresh', { method: 'POST', isRefreshCall: true });
        if (!res.ok) {
          useAuthStore.getState().clearSession();
          return false;
        }
        const json = await res.json();
        useAuthStore.getState().setAccessToken(json.data.accessToken);
        return true;
      } catch {
        useAuthStore.getState().clearSession();
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}
