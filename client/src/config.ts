/**
 * Public project settings. The publishable key is designed to be shipped in web apps:
 * all data is protected by row-level security and the checked game functions.
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://tcxunceoskflloxwzhem.supabase.co';
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'sb_publishable_mSlr0IPsLf3rIr6jDxEbWA_LPvNhSgY';

export const SEASON_EVENT = 'sports-day-1';
export const ROOM_MAX = 6;
