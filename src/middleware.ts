import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { PagesEnum } from '@/types/enums';
import { authSecret } from '@/lib/auth-secret';
import {
  isValidShareToken,
  getSafeCallbackUrl,
  PENDING_SHARE_COOKIE,
  getShareTokenFromPath,
  PENDING_SHARE_MAX_AGE,
} from '@/lib/redirect';

const publicRoutes = [PagesEnum.login, PagesEnum.verifyRequest];

function isPrefetchRequest(request: NextRequest) {
  return request.headers.has('next-router-prefetch') || request.headers.get('purpose') === 'prefetch';
}

export async function middleware(request: NextRequest) {
  const token = await getToken({ req: request, secret: authSecret });

  const { pathname, search } = request.nextUrl;
  const shareToken = getShareTokenFromPath(pathname);
  const pendingShareToken = request.cookies.get(PENDING_SHARE_COOKIE)?.value;
  const isPublicRoute = publicRoutes.some((route) => pathname.startsWith(route));

  if (!token && !isPublicRoute) {
    const callbackUrl = encodeURIComponent(pathname + search);
    const loginUrl = `${request.nextUrl.origin}${PagesEnum.login}?callbackUrl=${callbackUrl}`;
    const response = NextResponse.redirect(loginUrl);

    // Guarda o convite para não perdê-lo em fluxos de login que não preservam o
    // callbackUrl (ex.: magic link aberto em outra aba, redirect para a home).
    if (shareToken) {
      response.cookies.set(PENDING_SHARE_COOKIE, shareToken, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: PENDING_SHARE_MAX_AGE,
        secure: process.env.NODE_ENV === 'production',
      });
    }

    return response;
  }

  const hasPendingInvite = Boolean(token && pendingShareToken && !isPrefetchRequest(request));

  // Primeira navegação após o login com convite pendente: leva até /share/<token>,
  // que é quem chama a API e adiciona o usuário à lista.
  if (hasPendingInvite && isValidShareToken(pendingShareToken) && pendingShareToken !== shareToken) {
    const response = NextResponse.redirect(new URL(`/share/${pendingShareToken}`, request.url));
    response.cookies.delete(PENDING_SHARE_COOKIE);

    return response;
  }

  if (token && isPublicRoute) {
    const callbackUrl = getSafeCallbackUrl(request.nextUrl.searchParams.get('callbackUrl'));

    return NextResponse.redirect(new URL(callbackUrl, request.url));
  }

  const response = NextResponse.next();

  // Já está na página do convite (ou o cookie é inválido): descarta o pendente.
  if (hasPendingInvite) {
    response.cookies.delete(PENDING_SHARE_COOKIE);
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|opengraph-image).*)'],
};
