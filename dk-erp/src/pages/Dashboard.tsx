import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Inbox, ListChecks, Users, FileSignature, Clock, BadgeCheck, Landmark } from 'lucide-react';
import { sb, can } from '../supabase';
import { useApp, Badge, toneFor, Empty, DemoTag } from '../ui';
import { deptName, fmtDate, fmtDateTime } from '../i18n';

const today = () => new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const { t, e, lang, company, me, perms, depts, go } = useApp();
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const cid = company.id;
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const in7 = new Date(Date.now() + 7 * 864e5).toISOString();
      const [inbox, tasks, clients, contracts, events] = await Promise.all([
        can(perms, 'secretariat', 'view') ? sb.from('erp_inbox').select('id,subject,status,priority,department_id,created_at,is_demo').eq('company_id', cid).order('created_at', { ascending: false }).limit(500) : Promise.resolve({ data: null }),
        sb.from('erp_tasks').select('id,title,status,due_date,department_id,assignee_member_id,priority,requires_approval,approved_by,is_demo').eq('company_id', cid).limit(2000),
        can(perms, 'clients', 'view') ? sb.from('erp_clients').select('id,status,created_at').eq('company_id', cid).limit(5000) : Promise.resolve({ data: null }),
        can(perms, 'admin', 'view') ? sb.from('erp_contracts').select('id,title,status,end_date,notice_days,is_demo').eq('company_id', cid).limit(2000) : Promise.resolve({ data: null }),
        can(perms, 'secretariat', 'view') ? sb.from('erp_events').select('id,title,kind,starts_at,location,is_demo').eq('company_id', cid).gte('starts_at', new Date().toISOString()).lte('starts_at', in7).order('starts_at').limit(20) : Promise.resolve({ data: null }),
      ]);
      const tk = (tasks.data || []) as any[];
      const open = tk.filter((x) => !['done', 'cancelled'].includes(x.status));
      const overdue = open.filter((x) => x.due_date && x.due_date < today());
      const approval = open.filter((x) => x.status === 'waiting_approval');
      const ib = (inbox.data || null) as any[] | null;
      const ct = (contracts.data || null) as any[] | null;
      const expiring = ct ? ct.filter((c) => c.status === 'active' && c.end_date && (new Date(c.end_date + 'T12:00:00').getTime() - Date.now()) / 864e5 <= (c.notice_days ?? 30)) : null;
      const byDept: Record<string, number> = {};
      open.forEach((x) => { const k = x.department_id || 'none'; byDept[k] = (byDept[k] || 0) + 1; });
      setD({ ib, open, overdue, approval, clients: clients.data, ct, expiring, events: events.data, byDept });
    })();
  }, [company.id]);

  const h = new Date().getHours();
  const greet = h < 12 ? t('good_morning') : h < 20 ? t('good_afternoon') : t('good_evening');
  if (!d) return <Empty text={t('loading')} />;

  const openInbox = d.ib ? d.ib.filter((x: any) => ['new', 'routed', 'in_progress'].includes(x.status)) : null;
  const alerts: { tone: string; text: string; sub: string; route: string; demo: boolean }[] = [];
  d.overdue.slice(0, 6).forEach((x: any) => alerts.push({ tone: 'red', text: x.title, sub: t('a_overdue') + ' · ' + fmtDate(lang, x.due_date), route: 'tasks', demo: x.is_demo }));
  (d.expiring || []).slice(0, 4).forEach((c: any) => alerts.push({ tone: 'orange', text: c.title, sub: t('a_contract') + ' ' + fmtDate(lang, c.end_date), route: 'admin', demo: c.is_demo }));
  (openInbox || []).filter((x: any) => x.priority === 'urgent').slice(0, 4).forEach((x: any) => alerts.push({ tone: 'red', text: x.subject, sub: t('a_urgent'), route: 'secretariat', demo: x.is_demo }));
  if (can(perms, 'tasks', 'approve')) d.approval.slice(0, 4).forEach((x: any) => alerts.push({ tone: 'gold', text: x.title, sub: t('a_approval'), route: 'tasks', demo: x.is_demo }));

  const kpis = [
    openInbox && { icon: Inbox, label: t('k_inbox'), v: openInbox.length, route: 'secretariat' },
    { icon: ListChecks, label: t('k_tasks'), v: d.open.length, route: 'tasks' },
    { icon: Clock, label: t('k_overdue'), v: d.overdue.length, route: 'tasks', warn: d.overdue.length > 0 },
    { icon: BadgeCheck, label: t('k_approval'), v: d.approval.length, route: 'tasks' },
    d.clients && { icon: Users, label: t('k_clients'), v: d.clients.filter((c: any) => c.status === 'active').length, route: 'clients' },
    d.clients && { icon: Users, label: t('k_leads'), v: d.clients.filter((c: any) => c.status === 'lead' && c.created_at >= new Date(Date.now() - 30 * 864e5).toISOString()).length, route: 'clients' },
    d.ct && { icon: FileSignature, label: t('k_contracts'), v: d.ct.filter((c: any) => c.status === 'active').length, route: 'admin' },
    d.expiring && { icon: CalendarClock, label: t('k_expiring'), v: d.expiring.length, route: 'admin', warn: d.expiring.length > 0 },
  ].filter(Boolean) as any[];

  const deptRows = Object.entries(d.byDept).map(([k, n]) => ({ name: k === 'none' ? '—' : (depts.find((x) => x.id === k)?.code + ' · ' + deptName(lang, depts.find((x) => x.id === k))), n: n as number })).sort((a, b) => b.n - a.n);
  const maxN = Math.max(1, ...deptRows.map((r) => r.n));

  return (
    <div className="page">
      <div className="page-head"><div><h1>{greet}, {me.full_name.split(' ')[0]}</h1><p className="muted">{company.name} · {new Date().toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' })}</p></div></div>
      <div className="kpis">{kpis.map((k) => (
        <button key={k.label} className={'kpi' + (k.warn ? ' warn' : '')} onClick={() => go(k.route)}>
          <k.icon size={18} aria-hidden="true" /><span className="kpi-v">{k.v}</span><span className="kpi-l">{k.label}</span>
        </button>))}
      </div>
      <div className="grid2">
        <section className="card">
          <h2 className="card-title"><AlertTriangle size={16} aria-hidden="true" /> {t('alerts')}</h2>
          {alerts.length === 0 ? <Empty text={t('no_alerts')} /> : <ul className="alerts">{alerts.map((a, i) => (
            <li key={i}><button onClick={() => go(a.route)}><span className={'dot d-' + a.tone} aria-hidden="true" /><span><span className="strong">{a.text}</span> {a.demo && <span className="badge b-purple">{t('demo')}</span>}<br /><span className="muted small">{a.sub}</span></span></button></li>))}</ul>}
        </section>
        <section className="card">
          <h2 className="card-title"><CalendarClock size={16} aria-hidden="true" /> {t('upcoming')}</h2>
          {!d.events || d.events.length === 0 ? <Empty text={t('no_events')} /> : <ul className="events">{d.events.map((ev: any) => (
            <li key={ev.id}><span className="ev-date">{fmtDateTime(lang, ev.starts_at)}</span><span><span className="strong">{ev.title}</span> <DemoTag row={ev} /><br /><span className="muted small">{e('event_kind', ev.kind)}{ev.location ? ' · ' + ev.location : ''}</span></span></li>))}</ul>}
        </section>
        <section className="card">
          <h2 className="card-title"><ListChecks size={16} aria-hidden="true" /> {t('by_dept')}</h2>
          {deptRows.length === 0 ? <Empty /> : <div className="bars">{deptRows.map((r) => (
            <div key={r.name} className="bar-row"><span className="bar-label">{r.name}</span><span className="bar-track"><span className="bar-fill" style={{ width: (r.n / maxN) * 100 + '%' }} /></span><span className="bar-n">{r.n}</span></div>))}</div>}
        </section>
        {openInbox && <section className="card">
          <h2 className="card-title"><Inbox size={16} aria-hidden="true" /> {t('recent_inbox')}</h2>
          {d.ib.length === 0 ? <Empty /> : <ul className="events">{d.ib.slice(0, 6).map((x: any) => (
            <li key={x.id}><Badge tone={toneFor(x.status)}>{e('inbox_status', x.status)}</Badge><span><span className="strong">{x.subject}</span> <DemoTag row={x} /><br /><span className="muted small">{deptName(lang, depts.find((dd) => dd.id === x.department_id))} · {fmtDateTime(lang, x.created_at)}</span></span></li>))}</ul>}
        </section>}
        <section className="card span2 soft">
          <h2 className="card-title"><Landmark size={16} aria-hidden="true" /> {t('m_soon')}</h2>
          <p className="muted">{t('finance_soon')}</p>
        </section>
      </div>
    </div>
  );
}
