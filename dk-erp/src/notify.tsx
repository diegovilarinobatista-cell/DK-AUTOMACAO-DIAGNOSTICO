import React, { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { sb } from './supabase';
import { useApp } from './ui';
import { fmtDateTime } from './i18n';

/** Sino de notificações: roda as automações (no máximo a cada 5 min) e mostra os avisos da pessoa. */
export function NotificationBell({ dark }: { dark?: boolean }) {
  const { t, lang, company, me, go } = useApp();
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const load = async () => {
    const { data } = await sb.from('erp_notifications').select('*').eq('member_id', me.id).order('created_at', { ascending: false }).limit(40);
    setRows(data || []);
  };
  useEffect(() => {
    sb.rpc('erp_run_automations', { p_company: company.id }).then(() => load(), () => load());
    const i = setInterval(load, 120000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    const h = (ev: MouseEvent) => { if (open && box.current && !box.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const unread = rows.filter((r) => !r.read_at).length;
  const click = async (r: any) => {
    if (!r.read_at) await sb.from('erp_notifications').update({ read_at: new Date().toISOString() }).eq('id', r.id);
    setOpen(false); load(); if (r.link) go(r.link);
  };
  const all = async () => { await sb.from('erp_notifications').update({ read_at: new Date().toISOString() }).eq('member_id', me.id).is('read_at', null); load(); };
  return (
    <div className={'bell' + (dark ? ' dark' : '')} ref={box}>
      <button className="icon-btn" aria-label={t('notifications') + (unread ? ` (${unread})` : '')} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={18} />{unread > 0 && <span className="bell-n">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && <div className="bell-pop" role="dialog" aria-label={t('notifications')}>
        <div className="bell-head"><b>{t('notifications')}</b>{unread > 0 && <button className="link small" onClick={all}>{t('mark_all_read')}</button>}</div>
        {rows.length === 0 ? <p className="muted small pad">{t('no_notifications')}</p> : <ul>{rows.map((r) => (
          <li key={r.id}><button className={r.read_at ? '' : 'unread'} onClick={() => click(r)}>
            <span className="strong">{r.title}</span>{r.is_demo && <span className="badge b-purple demo">{t('demo')}</span>}<br />
            <span className="small">{r.body}</span><br /><span className="muted small">{fmtDateTime(lang, r.created_at)}</span>
          </button></li>))}</ul>}
      </div>}
    </div>
  );
}
