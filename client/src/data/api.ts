import type { RoomTransport } from '../net/transport';

export interface AuthUser {
  id: string;
  anonymous: boolean;
}

export interface AdultInfo {
  role: 'parent' | 'teacher';
  is_admin: boolean;
}

/** The server: sign-in plus the checked game functions. Either Supabase or the offline test double. */
export interface Api {
  readonly kind: 'supabase' | 'mock';
  rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T>;
  user(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<void>;
  /** Returns true when the person must confirm their email before signing in. */
  signUp(email: string, password: string): Promise<boolean>;
  signInAnonymously(): Promise<void>;
  signOut(): Promise<void>;
  /** My adult profile, or null if this account has not redeemed an invite code yet. */
  adult(): Promise<AdultInfo | null>;
  transport(): RoomTransport;
}

let current: Promise<Api> | null = null;

/** Loads the server connection only when it is first needed, so guests download less. */
export function getApi(): Promise<Api> {
  if (!current) {
    const mock = new URLSearchParams(location.search).has('mock');
    current = mock ? import('./mock').then((m) => m.mockApi()) : import('../net/supabase').then((m) => m.supabaseApi());
  }
  return current;
}

/** True when this browser might have a signed-in grown-up or class device, so the server should be checked at start. */
export function mightHaveSession(): boolean {
  try {
    return new URLSearchParams(location.search).has('mock') ? localStorage.getItem('gk-mock-session') !== null : localStorage.getItem('gk-auth') !== null;
  } catch {
    return false;
  }
}
