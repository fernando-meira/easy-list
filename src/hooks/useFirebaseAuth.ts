'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { signInWithCustomToken } from 'firebase/auth';

import { AuthStatusEnum } from '@/types/enums';
import { getClientAuth, hasClientConfig } from '@/lib/firebase-client';

export function useFirebaseAuth() {
  const { status: sessionStatus } = useSession();
  const [isReady, setIsReady] = useState(false);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (sessionStatus !== AuthStatusEnum.authenticated) return;

    let cancelled = false;

    async function authenticate() {
      if (!hasClientConfig) {
        console.error(
          'Firebase client sem configuração: defina NEXT_PUBLIC_FIREBASE_API_KEY e ' +
          'NEXT_PUBLIC_FIREBASE_PROJECT_ID no ambiente e gere um novo build.'
        );
        if (!cancelled) setIsError(true);
        return;
      }

      try {
        const response = await fetch('/api/auth/firebase-token');

        if (!response.ok) {
          if (!cancelled) setIsError(true);
          return;
        }

        const { token } = await response.json();

        await signInWithCustomToken(getClientAuth(), token);

        if (!cancelled) {
          setIsReady(true);
        }
      } catch (error) {
        console.error('Firebase auth failed:', error);
        if (!cancelled) setIsError(true);
      }
    }

    authenticate();

    return () => {
      cancelled = true;
    };
  }, [sessionStatus]);

  return { isReady, isError };
}
