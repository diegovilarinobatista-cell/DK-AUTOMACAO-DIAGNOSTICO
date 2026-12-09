import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://bhdsltfpwzjnzcgpeyfn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_hCePSOLP4DW8d8aEL0UTqQ_MGvToCcO';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'dk-erp-auth' },
});

export type Perms = { owner: boolean; set: Set<string> };
export const can = (p: Perms | null, module: string, action: string) =>
  !!p && (p.owner || p.set.has(`${module}:${action}`) || p.set.has(`${module}:admin`) || p.set.has(`*:${action}`) || p.set.has('*:admin'));

export function errMsg(e: any): string {
  const m = e?.message || String(e);
  if (/row-level security|permission denied|violates row-level/i.test(m)) return 'PERM';
  return m;
}
