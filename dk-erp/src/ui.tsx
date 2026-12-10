import React, { createContext, useContext, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Lang, tr, en } from './i18n';
import { Perms } from './supabase';

export type Ctx = {
  lang: Lang; t: (k: string) => string; e: (g: string, v: any) => string;
  company: any; me: any; perms: Perms; userId: string;
  depts: any[]; members: any[]; clients: any[]; suppliers: any[]; items: any[]; accounts: any[]; campaigns: any[]; opps: any[]; equipment: any[]; projects: any[]; branches: any[]; fx: Record<string, number>;
  branch: string; setBranch: (b: string) => void; toBase: (v: any, cur?: string | null, rate?: any) => number; base: string;
  reloadRefs: () => Promise<void>; toast: (msg: string, kind?: 'ok' | 'err') => void;
  go: (route: string) => void;
};
export const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);
export const makeT = (l: Lang) => ({ t: tr(l), e: en(l) });

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" aria-label="close" onClick={onClose}><X size={18} /></button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Badge({ children, tone = 'grey' }: { children: React.ReactNode; tone?: string }) {
  return <span className={'badge b-' + tone}>{children}</span>;
}

export const toneFor = (v: string) => ({
  urgent: 'red', high: 'orange', medium: 'blue', low: 'grey',
  done: 'green', active: 'green', answered: 'green', approved: 'green', in_use: 'green',
  pending: 'grey', new: 'gold', routed: 'blue', in_progress: 'blue', lead: 'gold', draft: 'grey', registered: 'grey', forwarded: 'blue',
  issued: 'blue', partial: 'orange', paid: 'green', sent: 'blue', accepted: 'green', rejected: 'red', planned: 'grey', finished: 'grey', received: 'green', won: 'green', lost: 'red',
  open: 'gold', assigned: 'blue', waiting_parts: 'purple', operating: 'green', stopped: 'red', planning: 'grey', on_hold: 'orange', corrective: 'red', preventive: 'blue', predictive: 'purple', improvement: 'green', inspection: 'grey', installation: 'gold',
  income: 'green', expense: 'red', in: 'green', out: 'orange', adjust: 'purple', verbal: 'gold', negotiation: 'orange', proposal: 'blue',
  waiting_approval: 'orange', waiting_third: 'purple', cancelled: 'grey', archived: 'grey', inactive: 'grey', expired: 'red', terminated: 'grey', retired: 'grey', maintenance: 'orange', stored: 'grey',
} as Record<string, string>)[v] || 'grey';

export function DemoTag({ row }: { row: any }) {
  const { t } = useApp();
  return row?.is_demo ? <span className="badge b-purple demo" title="demo">{t('demo')}</span> : null;
}

export function Empty({ text }: { text?: string }) {
  const { t } = useApp();
  return <div className="empty">{text || t('empty')}</div>;
}

export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return <div className="tabs" role="tablist">{tabs.map((x) => <button key={x.id} role="tab" aria-selected={value === x.id} className={value === x.id ? 'on' : ''} onClick={() => onChange(x.id)}>{x.label}</button>)}</div>;
}

export function useToastState() {
  const [list, setList] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const toast = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, msg, kind }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), kind === 'err' ? 6000 : 2600);
  };
  const view = <div className="toasts" aria-live="polite">{list.map((x) => <div key={x.id} className={'toast ' + x.kind}>{x.msg}</div>)}</div>;
  return { toast, view };
}

export function downloadCSV(name: string, rows: any[], cols: { key: string; label: string; fmt?: (r: any) => string }[]) {
  const esc = (v: any) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [cols.map((c) => esc(c.label)).join(';'), ...rows.map((r) => cols.map((c) => esc(c.fmt ? c.fmt(r) : r[c.key])).join(';'))];
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
