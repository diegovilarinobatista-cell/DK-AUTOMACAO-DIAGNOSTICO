import React, { useEffect, useState } from 'react';
import { LogOut, Send, Wrench, Cpu, FolderKanban, FileText, Receipt, Inbox, Check, X } from 'lucide-react';
import { sb, errMsg } from '../supabase';
import { Lang, fmtDate, fmtDateTime, fmtMoney } from '../i18n';
import { Badge, toneFor, useToastState, makeT } from '../ui';

/** Portal do cliente: só lê os dados do próprio cliente (garantido pelo banco) e envia pedidos. */
export default function Portal({ me, lang, setLang, Lang: LangSwitch }: { me: any; lang: Lang; setLang: (l: Lang) => void; Lang: any }) {
  const { t, e } = makeT(lang);
  const [tab, setTab] = useState('req');
  const [d, setD] = useState<any>(null);
  const [form, setForm] = useState<any>({ subject: '', body: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const { toast, view } = useToastState();
  const load = async () => {
    const [ib, wo, eq, pj, q, inv] = await Promise.all([
      sb.from('erp_inbox').select('id,subject,status,priority,created_at').eq('client_id', me.client_id).order('created_at', { ascending: false }).limit(100),
      sb.from('erp_work_orders').select('id,number,title,kind,status,reported_at,finished_at,action_taken,equipment_id').eq('client_id', me.client_id).order('reported_at', { ascending: false }).limit(200),
      sb.from('erp_equipment').select('id,code,name,location,model,status').eq('client_id', me.client_id).order('code'),
      sb.from('erp_projects').select('id,code,name,status,progress,due_date').eq('client_id', me.client_id).order('created_at', { ascending: false }),
      sb.from('erp_quotes').select('id,number,title,status,issue_date,valid_until,total').eq('client_id', me.client_id).order('issue_date', { ascending: false }),
      sb.from('erp_invoices').select('id,number,status,issue_date,due_date,total,paid_amount').eq('client_id', me.client_id).eq('direction', 'sale').order('issue_date', { ascending: false }),
    ]);
    setD({ ib: ib.data || [], wo: wo.data || [], eq: eq.data || [], pj: pj.data || [], q: q.data || [], inv: inv.data || [] });
  };
  useEffect(() => { load(); }, []);
  const send = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true);
    const eqName = form.equipment_id ? d.eq.find((x: any) => x.id === form.equipment_id) : null;
    const { error } = await sb.from('erp_inbox').insert({ company_id: me.company_id, client_id: me.client_id, channel: 'web', subject: form.subject, priority: form.priority,
      body: [form.body, eqName ? `Equipo: ${eqName.code} · ${eqName.name}` : '', `Portal: ${me.full_name || ''} <${me.email}>`].filter(Boolean).join('\n'), from_name: me.full_name || me.email, from_email: me.email });
    setBusy(false);
    if (error) { toast(errMsg(error), 'err'); return; }
    toast(t('sent_ok')); setForm({ subject: '', body: '', priority: 'medium' }); load(); setTab('my');
  };
  const decide = async (q: any, accept: boolean) => {
    if (!confirm(accept ? t('accept_confirm') : t('reject_confirm'))) return;
    const { error } = await sb.rpc('erp_portal_quote_decision', { p_quote: q.id, p_accept: accept });
    if (error) { toast(errMsg(error), 'err'); return; }
    toast(t('saved')); load();
  };
  const printQuote = async (q: any) => {
    const { data: lines } = await sb.from('erp_quote_lines').select('*').eq('quote_id', q.id).order('position');
    const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(q.number)}</title><style>body{font:13px Arial;margin:30px}table{width:100%;border-collapse:collapse}td,th{padding:6px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}</style></head><body><h2>${esc(me.company_name || '')} · ${esc(q.number)}</h2><p>${esc(q.title || '')}</p><table><tr><th>Descripción</th><th class="r">Cant.</th><th class="r">Precio</th><th class="r">IVA</th></tr>${(lines || []).map((l: any) => `<tr><td>${esc(l.description)}</td><td class="r">${esc(l.qty)}</td><td class="r">${fmtMoney('es', l.unit_price)}</td><td class="r">${esc(l.vat_rate)}%</td></tr>`).join('')}</table><h3 class="r">Total ${fmtMoney('es', q.total)}</h3><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };
  const tabs = [
    { id: 'req', icon: Send, label: t('request_service') }, { id: 'my', icon: Inbox, label: t('my_requests') }, { id: 'wo', icon: Wrench, label: t('work_orders') },
    { id: 'eq', icon: Cpu, label: t('equipment') }, { id: 'pj', icon: FolderKanban, label: t('projects') }, { id: 'q', icon: FileText, label: t('quotes') }, { id: 'inv', icon: Receipt, label: t('sales_invoices') },
  ];
  const eqName = (id: string) => { const x = d?.eq.find((y: any) => y.id === id); return x ? x.code + ' · ' + x.name : ''; };
  return (
    <div className="portal">
      <header className="portal-top">
        <div className="logo"><span className="logo-mark">DK</span><span><b>{me.company_name || 'DK INDUSTRIAL 4.0'}</b><br /><span className="small">{t('portal')} · {me.client_name}</span></span></div>
        <div className="spacer" /><LangSwitch lang={lang} setLang={setLang} />
        <button className="btn ghost sm" onClick={() => sb.auth.signOut()}><LogOut size={14} aria-hidden="true" /> {t('logout')}</button>
      </header>
      <main className="portal-main">
        <h1>{t('portal_welcome')}{me.full_name ? ', ' + me.full_name.split(' ')[0] : ''}</h1>
        <nav className="tabs portal-tabs" role="tablist">{tabs.map((x) => <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'on' : ''} onClick={() => setTab(x.id)}><x.icon size={15} aria-hidden="true" /> {x.label}</button>)}</nav>
        {!d ? <p className="muted">{t('loading')}</p> : <section className="card">
          {tab === 'req' && <form className="form" onSubmit={send}>
            <div className="grid-form">
              <div className="field full"><label htmlFor="pr_s">{t('subject')}<span className="req"> *</span></label><input id="pr_s" required maxLength={200} value={form.subject} onChange={(ev) => setForm({ ...form, subject: ev.target.value })} /></div>
              <div className="field"><label htmlFor="pr_e">{t('equipment_one')}</label><select id="pr_e" value={form.equipment_id || ''} onChange={(ev) => setForm({ ...form, equipment_id: ev.target.value || null })}><option value="">—</option>{d.eq.map((x: any) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></div>
              <div className="field"><label htmlFor="pr_p">{t('priority')}</label><select id="pr_p" value={form.priority} onChange={(ev) => setForm({ ...form, priority: ev.target.value })}>{['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{e('priority', p)}</option>)}</select></div>
              <div className="field full"><label htmlFor="pr_b">{t('describe_problem')}<span className="req"> *</span></label><textarea id="pr_b" required rows={5} maxLength={4000} value={form.body} onChange={(ev) => setForm({ ...form, body: ev.target.value })} /></div>
            </div>
            <div className="form-actions start"><button className="btn primary" disabled={busy}><Send size={16} aria-hidden="true" /> {t('request_service')}</button></div>
          </form>}
          {tab === 'my' && (d.ib.length === 0 ? <p className="muted">{t('empty')}</p> : <ul className="events">{d.ib.map((x: any) => <li key={x.id}><Badge tone={toneFor(x.status)}>{e('inbox_status', x.status)}</Badge><span><span className="strong">{x.subject}</span><br /><span className="muted small">{fmtDateTime(lang, x.created_at)}</span></span></li>)}</ul>)}
          {tab === 'wo' && (d.wo.length === 0 ? <p className="muted">{t('empty')}</p> : <ul className="events">{d.wo.map((x: any) => <li key={x.id}><Badge tone={toneFor(x.status)}>{e('wo_status', x.status)}</Badge><span><span className="strong">{x.number} · {x.title}</span><br /><span className="muted small">{e('wo_kind', x.kind)} · {eqName(x.equipment_id)} · {fmtDate(lang, x.reported_at)}{x.finished_at ? ' → ' + fmtDate(lang, x.finished_at) : ''}</span>{x.status === 'done' && x.action_taken && <><br /><span className="small">{x.action_taken}</span></>}</span></li>)}</ul>)}
          {tab === 'eq' && (d.eq.length === 0 ? <p className="muted">{t('empty')}</p> : <table className="tbl"><tbody>{d.eq.map((x: any) => <tr key={x.id}><td className="strong">{x.code}</td><td>{x.name}</td><td>{x.model}</td><td>{x.location}</td><td><Badge tone={toneFor(x.status)}>{e('eq_status', x.status)}</Badge></td></tr>)}</tbody></table>)}
          {tab === 'pj' && (d.pj.length === 0 ? <p className="muted">{t('empty')}</p> : <table className="tbl"><tbody>{d.pj.map((x: any) => <tr key={x.id}><td className="strong">{x.code}</td><td>{x.name}</td><td><Badge tone={toneFor(x.status)}>{e('project_status', x.status)}</Badge></td><td><span className="prog"><span className="prog-bar"><span style={{ width: x.progress + '%' }} /></span>{x.progress}%</span></td><td>{fmtDate(lang, x.due_date)}</td></tr>)}</tbody></table>)}
          {tab === 'q' && (d.q.length === 0 ? <p className="muted">{t('empty')}</p> : <table className="tbl"><tbody>{d.q.map((x: any) => <tr key={x.id}><td className="strong">{x.number}</td><td>{x.title}</td><td>{fmtDate(lang, x.issue_date)}</td><td className="num">{fmtMoney(lang, x.total)}</td><td><Badge tone={toneFor(x.status)}>{e('quote_status', x.status)}</Badge></td>
            <td className="act"><button className="btn sm ghost" onClick={() => printQuote(x)}>PDF</button>{x.status === 'sent' && <> <button className="btn sm primary" onClick={() => decide(x, true)}><Check size={14} aria-hidden="true" /> {t('accept')}</button> <button className="btn sm ghost danger" onClick={() => decide(x, false)}><X size={14} aria-hidden="true" /> {t('reject')}</button></>}</td></tr>)}</tbody></table>)}
          {tab === 'inv' && (d.inv.length === 0 ? <p className="muted">{t('empty')}</p> : <table className="tbl"><tbody>{d.inv.map((x: any) => <tr key={x.id}><td className="strong">{x.number}</td><td>{fmtDate(lang, x.issue_date)}</td><td>{t('due_date')}: {fmtDate(lang, x.due_date)}</td><td className="num">{fmtMoney(lang, x.total)}</td><td className="num">{t('pending_amount')}: {fmtMoney(lang, Number(x.total) - Number(x.paid_amount))}</td><td><Badge tone={toneFor(x.status)}>{e('invoice_status', x.status)}</Badge></td></tr>)}</tbody></table>)}
        </section>}
      </main>
      {view}
    </div>
  );
}
