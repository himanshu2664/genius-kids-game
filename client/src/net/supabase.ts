import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import type { AdultInfo, Api } from '../data/api';
import type { PresenceInfo, RoomEvent, RoomTransport } from './transport';

let client: SupabaseClient | null = null;

function sb(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, storageKey: 'gk-auth', detectSessionInUrl: true } });
  return client;
}

function friendly(msg: string): Error {
  if (/permission|not allowed|42501/i.test(msg)) return new Error('You are not allowed to do that.');
  if (/fetch|network|Failed to/i.test(msg)) return new Error('offline');
  return new Error(msg);
}

/** A private Realtime channel per room. The database only lets room members in (see the Realtime policies). */
class SupabaseTransport implements RoomTransport {
  private ch: RealtimeChannel | null = null;

  async join(topic: string, me: PresenceInfo, onEvent: RoomEvent, onPresence: (list: PresenceInfo[]) => void): Promise<void> {
    await sb().realtime.setAuth();
    const ch = sb().channel(topic, { config: { private: true, presence: { key: me.id }, broadcast: { self: false } } });
    this.ch = ch;
    ch.on('broadcast', { event: '*' }, (msg) => onEvent(msg.event, (msg.payload ?? {}) as Record<string, unknown>));
    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<PresenceInfo>();
      onPresence(Object.values(state).map((list) => list[list.length - 1]).filter(Boolean) as PresenceInfo[]);
    });
    await new Promise<void>((resolve, reject) => {
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') { void ch.track(me); resolve(); }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error('room unavailable'));
      });
    });
  }

  update(me: PresenceInfo): void {
    void this.ch?.track(me);
  }

  send(event: string, payload: Record<string, unknown>): void {
    void this.ch?.send({ type: 'broadcast', event, payload });
  }

  async leave(): Promise<void> {
    if (this.ch) await sb().removeChannel(this.ch);
    this.ch = null;
  }
}

export function supabaseApi(): Api {
  return {
    kind: 'supabase',
    async rpc<T>(fn: string, args: Record<string, unknown> = {}) {
      const { data, error } = await sb().rpc(fn, args);
      if (error) throw friendly(error.message);
      return data as T;
    },
    async user() {
      const { data } = await sb().auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, anonymous: !!u.is_anonymous } : null;
    },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email, password });
      if (error) throw new Error('auth');
    },
    async signUp(email, password) {
      const { data, error } = await sb().auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw new Error(error.message);
      return !data.session;
    },
    async signInAnonymously() {
      const { error } = await sb().auth.signInAnonymously();
      if (error) throw new Error('anon');
    },
    async signOut() {
      await sb().auth.signOut();
    },
    async adult() {
      const { data: s } = await sb().auth.getSession();
      if (!s.session || s.session.user.is_anonymous) return null;
      const { data } = await sb().from('adults').select('role,is_admin').eq('id', s.session.user.id).maybeSingle();
      return (data as AdultInfo | null) ?? null;
    },
    transport: () => new SupabaseTransport(),
  };
}
