import { tabApiRoot } from '@/redux/services/tabSession';

/** Public credentials and application details never enter the Redux cache,
 * refresh retry path, URLs or browser storage. */
export class AuthError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function authRequest<T = void>(
  path: string,
  body?: Record<string, unknown> | FormData,
  method = body ? 'POST' : 'GET',
): Promise<T> {
  const multipart = body instanceof FormData;
  const response = await fetch(`${await tabApiRoot()}/${path}`, {
    method, credentials: 'include', cache: 'no-store', referrerPolicy: 'no-referrer',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok && (data || response.status === 204)) return data;
  const status = response.status;
  let message = 'RKIVE is temporarily unavailable. Please try again later.';
  if (status === 429) message = 'Too many attempts. Wait a minute and try again.';
  else if (status === 401) message = 'Incorrect email address or password. Please try again.';
  else if (status === 403 && path === 'jwt/create/') message = data?.detail?.includes('inactive')
    ? 'This account is inactive. Contact your administrator.' : 'Sign-in is unavailable here. Contact your administrator.';
  else if (status === 403) message = 'Your registration session has expired. Sign in again to continue.';
  else if (status === 400 || status === 409) {
    const validation = data?.error ?? data?.new_password ?? data?.non_field_errors ?? data?.email;
    message = (Array.isArray(validation) ? validation.join(' ') : validation)
      || (data?.uid || data?.token ? 'This link is invalid or has expired. Request a new link.' : 'Check your entries and try again.');
  }
  throw new AuthError(message, status);
}

export function authMessage(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' && !(error instanceof AuthError)) {
    return error.status >= 500 ? 'RKIVE is temporarily unavailable. Please try again later.' :
      'Unable to start your session. Allow cookies and sign in again.';
  }
  return error instanceof AuthError ? error.message : 'Unable to connect to RKIVE. Check your connection and try again.';
}
