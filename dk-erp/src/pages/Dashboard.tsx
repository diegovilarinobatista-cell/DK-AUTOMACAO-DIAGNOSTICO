import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Inbox, ListChecks, Users, FileSignature, Clock, BadgeCheck, Landmark, Wallet, Target, Package, Wrench, CalendarX, OctagonAlert } from 'lucide-react';
import { sb, can } from '../supabase';
import { useApp, Badge, toneFor, Empty, DemoTag } from '../ui';
import { deptName, fmtDate, fmtDateTime, fmtMoney } from '../i18n';

const today = () => new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const { t, e, lang, company, me, perms, depts, members, go, toBase, base } = useApp();
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const cid = company.id;
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const in7 = new Date(Date.now() + 7 * 864e5).toISOString();
      const none = Promise.resolve({ data: null });
      const [inbox, tasks, clients, contracts, events, invs, txs, accs, opps, items, leaves, wos, pms, eqs] = await Promise.all([
        can(perms, 'secretariat', 'view') ? sb.from('erp_inbox').select('id,subject,status,priority,department_id,created_at,is_demo').eq('company_id', cid).order('created_at', { ascending: false }).limit(500) : Promise.resolve({ data: null }),
        sb.from('erp_tasks').select('id,title,status,due_date,department_id,assignee_member_id,priority,requires_approval,approved_by,is_demo').eq('company_id', cid).limit(2000),
        can(perms, 'clients', 'view') ? sb.from('erp_clients').select('id,status,created_at').eq('company_id', cid).limit(5000) : Promise.resolve({ data: null }),
        can(perms, 'admin', 'view') ? sb.from('erp_contracts').select('id,title,status,end_date,notice_days,is_demo').eq('company_id', cid).limit(2000) : Promise.resolve({ data: null }),
        can(perms, 'secretariat', 'view') ? sb.from('erp_events').select('id,title,kind,starts_at,location,is_demo').eq('company_id', cid).gte('starts_at', new Date().toISOString()).lte('starts_at', in7).order('starts_at').limit(20) : Promise.resolve({ data: null }),
        can(perms, 'finance', 'view') ? sb.from('erp_invoices').select('id,number,direction,status,due_date,total,paid_amount,is_demo,currency,fx_rate').eq('company_id', cid).in('status', ['issued', 'partial']).limit(5000) : none,
        can(perms, 'finance', 'view') ? sb.from('erp_fin_transactions').select('account_id,kind,amount,date').eq('company_id', cid).limit(20000) : none,
        can(perms, 'finance', 'view') ? sb.from('erp_fin_accounts').select('id,opening_balance,currency').eq('company_id', cid) : none,
        can(perms, 'sales', 'view') ? sb.from('erp_opportunities').select('stage,value,probability').eq('company_id', cid).limit(5000) : none,
        can(perms, 'inventory', 'view') ? sb.from('erp_items').select('id,name,stock,min_stock,unit,active,is_demo').eq('company_id', cid).limit(5000) : none,
        can(perms, 'hr', 'approve') ? sb.from('erp_leave_requests').select('id,member_id,start_date,status,is_demo').eq('company_id', cid).eq('status', 'pending').limit(200) : none,
        can(perms, 'maintenance', 'view') ? sb.from('erp_work_orders').select('id,status').eq('company_id', cid).not('status', 'in', '(done,cancelled)').limit(5000) : none,
        can(perms, 'maintenance', 'view') ? sb.from('erp_pm_plans').select('id,title,next_due,is_demo').eq('company_id', cid).eq('active', true).lt('next_due', today()).limit(200) : none,
        can(perms, 'maintenance', 'view') ? sb.from('erp_equipment').select('id,code,name,status,is_demo').eq('company_id', cid).eq('status', 'stopped').limit(200) : none,
      ]);
      let fin: any = null;
      if (invs.data) {
        const month = new Date().toISOString().slice(0, 7);
        const tx = (txs.data || []) as any[];
        const ac = (accs.data || []) as any[]; const cur = (id: string) => ac.find((a) => a.id === id)?.currency || base;
        const cash = ac.reduce((a, x) => a + toBase(x.opening_balance, x.currency), 0) + tx.reduce((a, x) => a + (x.kind === 'income' ? 1 : -1) * toBase(x.amount, cur(x.account_id)), 0);
        const mtx = tx.filter((x) => x.date.startsWith(month));
        const inv = invs.data as any[];
        fin = {
          cash, inc: mtx.filter((x) => x.kind === 'income').reduce((a, x) => a + toBase(x.amount, cur(x.account_id)), 0), exp: mtx.filter((x) => x.kind === 'expense').reduce((a, x) => a + toBase(x.amount, cur(x.account_id)), 0),
          rec: inv.filter((x) => x.direction === 'sale').reduce((a, x) => a + toBase(Number(x.total) - Number(x.paid_amount), x.currency, x.fx_rate), 0),
          pay: inv.filter((x) => x.direction === 'purchase').reduce((a, x) => a + toBase(Number(x.total) - Number(x.paid_amount), x.currency, x.fx_rate), 0),
          overdue: inv.filter((x) => x.due_date && x.due_date < today()),
        };
      }
      const pipe = opps.data ? (opps.data as any[]).filter((x) => !['won', 'lost'].includes(x.stage)).reduce((a, x) => a + Number(x.value || 0), 0) : null;
      const lowItems = items.data ? (items.data as any[]).filter((x) => x.active !== false && Number(x.min_stock) > 0 && Number(x.stock) <= Number(x.min_stock)) : null;
      const tk = (tasks.data || []) as any[];
      const open = tk.filter((x) => !['done', 'cancelled'].includes(x.status));
      const overdue = open.filter((x) => x.due_date && x.due_date < today());
      const approval = open.filter((x) => x.status === 'waiting_approval');
      const ib = (inbox.data || null) as any[] | null;
      const ct = (contracts.data || null) as any[] | null;
      const expiring = ct ? ct.filter((c) => c.status === 'active' && c.end_date && (new Date(c.end_date + 'T12:00:00').getTime() - Date.now()) / 864e5 <= (c.notice_days ?? 30)) : null;
      const byDept: Record<string, number> = {};
      open.forEach((x) => { const k = x.department_id || 'none'; byDept[k] = (byDept[k] || 0) + 1; });
      setD({ ib, open, overdue, approval, clients: clients.data, ct, expiring, events: events.data, byDept, fin, pipe, lowItems, leaves: leaves.data, wos: wos.data, pms: pms.data, stopped: eqs.data });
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
  (d.stopped || []).slice(0, 5).forEach((x: any) => alerts.push({ tone: 'red', text: x.code + ' · ' + x.name, sub: t('a_stopped'), route: 'maintenance', demo: x.is_demo }));
  (d.pms || []).slice(0, 5).forEach((x: any) => alerts.push({ tone: 'orange', text: x.title, sub: t('a_pm_due') + ' · ' + fmtDate(lang, x.next_due), route: 'maintenance', demo: x.is_demo }));
  (d.fin?.overdue || []).slice(0, 5).forEach((x: any) => alerts.push({ tone: 'red', text: (x.number || '') + ' · ' + fmtMoney(lang, Number(x.total) - Number(x.paid_amount)), sub: t('a_invoice_overdue') + ' · ' + fmtDate(lang, x.due_date), route: 'finance', demo: x.is_demo }));
  (d.lowItems || []).slice(0, 5).forEach((x: any) => alerts.push({ tone: 'orange', text: x.name, sub: t('a_low_stock') + ' · ' + Number(x.stock) + ' / ' + Number(x.min_stock) + ' ' + x.unit, route: 'inventory', demo: x.is_demo }));
  (d.leaves || []).slice(0, 4).forEach((x: any) => alerts.push({ tone: 'gold', text: members.find((m: any) => m.id === x.member_id)?.full_name || '—', sub: t('a_leave') + ' · ' + fmtDate(lang, x.start_date), route: 'hr', demo: x.is_demo }));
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
    d.fin && { icon: Wallet, label: t('k_receivable'), v: fmtMoney(lang, d.fin.rec, base), route: 'finance', sm: true, warn: d.fin.overdue.length > 0 },
    d.pipe != null && { icon: Target, label: t('k_pipeline'), v: fmtMoney(lang, d.pipe, base), route: 'sales', sm: true },
    d.wos && { icon: Wrench, label: t('k_open_wo'), v: d.wos.length, route: 'maintenance' },
    d.pms && { icon: CalendarX, label: t('k_pm_overdue'), v: d.pms.length, route: 'maintenance', warn: d.pms.length > 0 },
    d.stopped && { icon: OctagonAlert, label: t('k_stopped'), v: d.stopped.length, route: 'maintenance', warn: d.stopped.length > 0 },
    d.lowItems && { icon: Package, label: t('k_low_stock'), v: d.lowItems.length, route: 'inventory', warn: d.lowItems.length > 0 },
  ].filter(Boolean) as any[];

  const deptRows = Object.entries(d.byDept).map(([k, n]) => ({ name: k === 'none' ? '—' : (depts.find((x) => x.id === k)?.code + ' · ' + deptName(lang, depts.find((x) => x.id === k))), n: n as number })).sort((a, b) => b.n - a.n);
  const maxN = Math.max(1, ...deptRows.map((r) => r.n));

  return (
    <div className="page">
      <div className="page-head"><div><h1>{greet}, {me.full_name.split(' ')[0]}</h1><p className="muted">{company.name} · {new Date().toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' })}</p></div></div>
      <div className="kpis">{kpis.map((k) => (
        <button key={k.label} className={'kpi' + (k.warn ? ' warn' : '')} onClick={() => go(k.route)}>
          <k.icon size={18} aria-hidden="true" /><span className={'kpi-v' + (k.sm ? ' sm' : '')}>{k.v}</span><span className="kpi-l">{k.label}</span>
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
        {d.fin && <section className="card span2">
          <h2 className="card-title"><Landmark size={16} aria-hidden="true" /> {t('finance_card')}</h2>
          <div className="fin-row">
            <div><span className="muted small">{t('cash_now')}</span><b>{fmtMoney(lang, d.fin.cash, base)}</b></div>
            <div><span className="muted small">{t('income')}</span><b className="txt-green">{fmtMoney(lang, d.fin.inc, base)}</b></div>
            <div><span className="muted small">{t('expense')}</span><b className="txt-red">{fmtMoney(lang, d.fin.exp, base)}</b></div>
            <div><span className="muted small">{t('net')}</span><b>{fmtMoney(lang, d.fin.inc - d.fin.exp, base)}</b></div>
            <div><span className="muted small">{t('receivable')}</span><b>{fmtMoney(lang, d.fin.rec, base)}</b></div>
            <div><span className="muted small">{t('payable')}</span><b>{fmtMoney(lang, d.fin.pay, base)}</b></div>
          </div>
        </section>}
      </div>
    </div>
  );
}
