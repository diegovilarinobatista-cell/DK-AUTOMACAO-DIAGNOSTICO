import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Trash2 } from 'lucide-react';
import { sb } from '../supabase';
import { useApp, Empty } from '../ui';

/** Markdown mínimo e seguro: negrito, listas e parágrafos (todo HTML é escapado). */
export function Md({ text }: { text: string }) {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const out: string[] = []; let list: string[] = [];
  const flush = () => { if (list.length) { out.push('<ul>' + list.map((l) => '<li>' + inline(l) + '</li>').join('') + '</ul>'); list = []; } };
  for (const raw of text.split('\n')) {
    const l = raw.trimEnd();
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { list.push(m[1]); continue; }
    flush();
    if (!l.trim()) continue;
    const h = l.match(/^#{1,4}\s+(.*)$/);
    out.push(h ? '<p><b>' + inline(h[1]) + '</b></p>' : '<p>' + inline(l) + '</p>');
  }
  flush();
  return <div className="md" dangerouslySetInnerHTML={{ __html: out.join('') }} />;
}

export default function AI() {
  const { t, lang, company, me, toast } = useApp();
  const [msgs, setMsgs] = useState<any[] | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const load = async () => {
    const { data } = await sb.from('erp_ai_messages').select('id,role,content,created_at').eq('member_id', me.id).order('created_at', { ascending: false }).limit(40);
    setMsgs((data || []).sort((a: any, b: any) => (a.created_at === b.created_at ? (a.role === 'user' ? -1 : 1) : a.created_at < b.created_at ? -1 : 1)));
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);
  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true); setQ('');
    setMsgs((m) => [...(m || []), { id: 'tmp', role: 'user', content: question }]);
    const { data, error } = await sb.functions.invoke('erp-ai', { body: { question, lang, company_id: company.id } });
    setBusy(false);
    if (error) {
      let code = '';
      try { code = (await (error as any).context?.json())?.error || ''; } catch { /* sem corpo */ }
      toast(code === 'busy' ? t('ai_busy') : t('ai_unavailable'), 'err');
      setMsgs((m) => (m || []).filter((x) => x.id !== 'tmp'));
      setQ(question);
      return;
    }
    if (data?.answer) await load();
  };
  const clear = async () => {
    if (!confirm(t('ai_clear') + '?')) return;
    await sb.from('erp_ai_messages').delete().eq('member_id', me.id);
    load();
  };
  const sugg = [t('ai_q1'), t('ai_q2'), t('ai_q3'), t('ai_q4')];
  return (
    <div className="page ai-page">
      <div className="page-head"><h1><Sparkles size={22} aria-hidden="true" className="gold" /> DK AI</h1><div className="spacer" />{msgs && msgs.length > 0 && <button className="btn ghost sm" onClick={clear}><Trash2 size={14} aria-hidden="true" /> {t('ai_clear')}</button>}</div>
      <p className="muted">{t('ai_intro')}</p>
      <div className="card chat">
        {msgs === null ? <Empty text={t('loading')} /> : msgs.length === 0 && !busy ? (
          <div className="sugg">{sugg.map((s) => <button key={s} className="btn ghost" onClick={() => ask(s)}>{s}</button>)}</div>
        ) : msgs.map((m) => <div key={m.id + m.role} className={'bubble ' + m.role}>{m.role === 'assistant' ? <Md text={m.content} /> : m.content}</div>)}
        {busy && <div className="bubble assistant thinking" role="status">{t('ai_thinking')}</div>}
        <div ref={end} />
      </div>
      <form className="ask" onSubmit={(ev) => { ev.preventDefault(); ask(q); }}>
        <label htmlFor="ai_q" className="sr">{t('ai_send')}</label>
        <textarea id="ai_q" rows={2} maxLength={1500} placeholder={t('ai_placeholder')} value={q} onChange={(ev) => setQ(ev.target.value)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); ask(q); } }} />
        <button className="btn primary" disabled={busy || !q.trim()}><Send size={16} aria-hidden="true" /> {t('ai_send')}</button>
      </form>
      <p className="hint">{t('ai_note')}</p>
    </div>
  );
}
