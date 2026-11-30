// Usado no middleware (edge runtime): não importar nada de server-only aqui.

export const PENDING_SHARE_COOKIE = 'pending_share_token';
export const PENDING_SHARE_MAX_AGE = 60 * 60;

const SHARE_PATH_PREFIX = '/share/';
const SHARE_TOKEN_PATTERN = /^[0-9a-f-]{36}$/i;

export function isValidShareToken(token?: string | null): token is string {
  return Boolean(token && SHARE_TOKEN_PATTERN.test(token));
}

export function getShareTokenFromPath(pathname: string) {
  if (!pathname.startsWith(SHARE_PATH_PREFIX)) return null;

  const token = pathname.slice(SHARE_PATH_PREFIX.length);

  return isValidShareToken(token) ? token : null;
}

// Aceita só caminhos relativos do próprio app; bloqueia `//host` e `/\host` (open redirect).
export function getSafeCallbackUrl(value?: string | null, fallback = '/') {
  if (!value || !value.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;

  return value;
}
