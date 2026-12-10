import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { sb, can } from '../supabase';
import { useApp, Empty } from '../ui';
import { fmtMoney } from '../i18n';
import { hoursOf } from './HR';

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—');

export default function Reports() {
  const { t, e, lang, company, perms, members, equipment, toBase, base, accounts } = useApp();
  const [month, setMonth] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - (d.getDate() < 5 ? 1 : 0)); return d.toISOString().slice(0, 7); });
  const [d, setD] = useState<any>(null);
  const m = (v: number) => fmtMoney(lang, v, base);
  useEffect(() => {
    setD(null);
    (async () => {
      const cid = company.id;
      const start = month + '-01';
      const endD = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1);
      const end = endD.toISOString().slice(0, 10);
      const ts0 = new Date(start + 'T00:00:00').toISOString(), ts1 = endD.toISOString();
      const none = Promise.resolve({ data: null as any });
      const [inv, tx, opp, q, wo, pm, items, te, lv, tl, prj] = await Promise.all([
        can(perms, 'finance', 'view') ? sb.from('erp_invoices').select('direction,status,issue_date,subtotal,tax_total,total,paid_amount,due_date,currency,fx_rate').eq('company_id', cid).neq('status', 'draft').limit(20000) : none,
        can(perms, 'finance', 'view') ? sb.from('erp_fin_transactions').select('kind,amount,date,category,account_id').eq('company_id', cid).gte('date', start).lt('date', end).limit(20000) : none,
        can(perms, 'sales', 'view') ? sb.from('erp_opportunities').select('stage,value,created_at,closed_at').eq('company_id', cid).limit(20000) : none,
        can(perms, 'sales', 'view') ? sb.from('erp_quotes').select('status,total,issue_date,updated_at,currency,fx_rate').eq('company_id', cid).limit(20000) : none,
        can(perms, 'maintenance', 'view') ? sb.from('erp_work_orders').select('kind,status,reported_at,started_at,finished_at,downtime_minutes,plan_id,due_date,equipment_id').eq('company_id', cid).limit(20000) : none,
        can(perms, 'maintenance', 'view') ? sb.from('erp_pm_plans').select('id').eq('company_id', cid).eq('active', true) : none,
        can(perms, 'inventory', 'view') ? sb.from('erp_items').select('stock,min_stock,avg_cost,active').eq('company_id', cid).limit(20000) : none,
        can(perms, 'hr', 'view') ? sb.from('erp_time_entries').select('member_id,clock_in,clock_out,break_minutes').eq('company_id', cid).gte('clock_in', ts0).lt('clock_in', ts1).limit(20000) : none,
        can(perms, 'hr', 'view') ? sb.from('erp_leave_requests').select('days,status,start_date').eq('company_id', cid).eq('status', 'approved').gte('start_date', start).lt('start_date', end) : none,
        can(perms, 'engineering', 'view') ? sb.from('erp_time_logs').select('project_id,minutes,date').eq('company_id', cid).gte('date', start).lt('date', end).limit(20000) : none,
        can(perms, 'engineering', 'view') ? sb.from('erp_projects').select('id,code,name,status,progress').eq('company_id', cid) : none,
      ]);
      const inM = (x: string | null) => !!x && x >= start && x < end;
      const inTs = (x: string | null) => !!x && x >= ts0 && x < ts1;
      const r: any = {};
      if (inv.data) {
        const sales = inv.data.filter((x: any) => x.direction === 'sale' && x.status !== 'cancelled');
        const buys = inv.data.filter((x: any) => x.direction === 'purchase' && x.status !== 'cancelled');
        r.fin = {
          invoiced: sales.filter((x: any) => inM(x.issue_date)).reduce((s: number, x: any) => s + toBase(x.subtotal, x.currency, x.fx_rate), 0),
          bought: buys.filter((x: any) => inM(x.issue_date)).reduce((s: number, x: any) => s + toBase(x.subtotal, x.currency, x.fx_rate), 0),
          vatOut: sales.filter((x: any) => inM(x.issue_date)).reduce((s: number, x: any) => s + toBase(x.tax_total, x.currency, x.fx_rate), 0),
          vatIn: buys.filter((x: any) => inM(x.issue_date)).reduce((s: number, x: any) => s + toBase(x.tax_total, x.currency, x.fx_rate), 0),
          inc: (tx.data || []).filter((x: any) => x.kind === 'income').reduce((s: number, x: any) => s + toBase(x.amount, accounts.find((a) => a.id === x.account_id)?.currency), 0),
          exp: (tx.data || []).filter((x: any) => x.kind === 'expense').reduce((s: number, x: any) => s + toBase(x.amount, accounts.find((a) => a.id === x.account_id)?.currency), 0),
          rec: sales.filter((x: any) => ['issued', 'partial'].includes(x.status)).reduce((s: number, x: any) => s + toBase(Number(x.total) - Number(x.paid_amount), x.currency, x.fx_rate), 0),
          overdue: sales.filter((x: any) => ['issued', 'partial'].includes(x.status) && x.due_date && x.due_date < new Date().toISOString().slice(0, 10)).length,
          byCat: Object.entries((tx.data || []).filter((x: any) => x.kind === 'expense').reduce((a: any, x: any) => { a[x.category || 'other'] = (a[x.category || 'other'] || 0) + toBase(x.amount, accounts.find((y) => y.id === x.account_id)?.currency); return a; }, {})).sort((a: any, b: any) => b[1] - a[1]),
        };
      }
      if (opp.data) r.sales = {
        newOpps: opp.data.filter((x: any) => inTs(x.created_at)).length,
        won: opp.data.filter((x: any) => x.stage === 'won' && inTs(x.closed_at)),
        lost: opp.data.filter((x: any) => x.stage === 'lost' && inTs(x.closed_at)).length,
        pipe: opp.data.filter((x: any) => !['won', 'lost'].includes(x.stage)).reduce((s: number, x: any) => s + Number(x.value || 0), 0),
        qSent: (q.data || []).filter((x: any) => x.status !== 'draft' && inM(x.issue_date)).length,
        qAcc: (q.data || []).filter((x: any) => x.status === 'accepted' && inTs(x.updated_at)),
      };
      if (wo.data) {
        const closed = wo.data.filter((x: any) => x.status === 'done' && inTs(x.finished_at));
        const corr = closed.filter((x: any) => x.kind === 'corrective');
        const rep = corr.filter((x: any) => x.started_at).map((x: any) => (new Date(x.finished_at).getTime() - new Date(x.started_at).getTime()) / 36e5);
        const pmDue = wo.data.filter((x: any) => x.kind === 'preventive' && x.plan_id && inM(x.due_date));
        const byEq: Record<string, number> = {};
        corr.forEach((x: any) => { if (x.equipment_id) byEq[x.equipment_id] = (byEq[x.equipment_id] || 0) + 1; });
        r.maint = {
          opened: wo.data.filter((x: any) => inTs(x.reported_at)).length, closed: closed.length, corr: corr.length,
          down: corr.reduce((s: number, x: any) => s + (x.downtime_minutes || 0), 0) / 60,
          mttr: rep.length ? rep.reduce((s: number, x: number) => s + x, 0) / rep.length : null,
          pmDue: pmDue.length, pmDone: pmDue.filter((x: any) => x.status === 'done').length, plans: (pm.data || []).length,
          top: Object.entries(byEq).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => { const e = equipment.find((q) => q.id === id); return [e ? e.code + ' · ' + e.name : id, n]; }),
        };
      }
      if (items.data) {
        const act = items.data.filter((x: any) => x.active);
        r.stock = { n: act.length, low: act.filter((x: any) => Number(x.min_stock) > 0 && Number(x.stock) <= Number(x.min_stock)).length, value: act.reduce((s: number, x: any) => s + Math.max(0, Number(x.stock)) * Number(x.avg_cost), 0) };
      }
      if (te.data) {
        const h: Record<string, number> = {};
        te.data.forEach((x: any) => { const v = hoursOf(x); if (v != null) h[x.member_id] = (h[x.member_id] || 0) + v; });
        r.people = { hours: Object.entries(h).sort((a, b) => b[1] - a[1]), leave: (lv.data || []).reduce((s: number, x: any) => s + Number(x.days || 0), 0) };
      }
      if (tl.data) {
        const h: Record<string, number> = {};
        tl.data.forEach((x: any) => { if (x.project_id) h[x.project_id] = (h[x.project_id] || 0) + x.minutes / 60; });
        r.projects = (prj.data || []).filter((p: any) => h[p.id] || p.status === 'active').map((p: any) => ({ ...p, h: h[p.id] || 0 }));
      }
      setD(r);
    })();
  }, [month]);
  const monthLabel = new Date(month + '-15').toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB', { month: 'long', year: 'numeric' });
  const h1 = (v: number) => Math.round(v * 10) / 10;
  const Row = ({ l, v, cls }: { l: string; v: React.ReactNode; cls?: string }) => <tr><td>{l}</td><td className={'num strong ' + (cls || '')}>{v}</td></tr>;
  return (
    <div className="page report">
      <div className="page-head no-print"><h1>{t('m_reports')}</h1><div className="spacer" />
        <label htmlFor="rp_m" className="sr">{t('month')}</label><input id="rp_m" type="month" value={month} onChange={(ev) => setMonth(ev.target.value)} />
        <button className="btn primary" onClick={() => window.print()} disabled={!d}><Printer size={16} aria-hidden="true" /> {t('print_pdf')}</button></div>
      <div className="card report-sheet">
        <div className="report-head"><div><h1>{t('report_title')}</h1><p className="muted">{company.name} · {monthLabel}</p></div><span className="logo-mark">DK</span></div>
        {!d ? <Empty text={t('loading')} /> : <div className="report-grid">
          {d.fin && <section><h2>{t('r_finance')}</h2><table className="tbl"><tbody>
            <Row l={t('invoiced')} v={m(d.fin.invoiced)} /><Row l={t('collected')} v={m(d.fin.inc)} cls="txt-green" /><Row l={t('paid_out')} v={m(d.fin.exp)} cls="txt-red" />
            <Row l={t('net')} v={m(d.fin.inc - d.fin.exp)} cls={d.fin.inc - d.fin.exp < 0 ? 'txt-red' : ''} /><Row l={t('receivable')} v={m(d.fin.rec)} />
            <Row l={t('overdue_invoices')} v={d.fin.overdue} cls={d.fin.overdue ? 'txt-red' : ''} /><Row l={t('vat_out') + ' − ' + t('vat_in')} v={m(d.fin.vatOut - d.fin.vatIn)} />
          </tbody></table>
            {d.fin.byCat.length > 0 && <><h3 className="sub">{t('expense')}</h3><table className="tbl"><tbody>{d.fin.byCat.slice(0, 6).map(([k, v]: any) => <tr key={k}><td>{e('fin_category', k)}</td><td className="num">{m(v)}</td></tr>)}</tbody></table></>}</section>}
          {d.sales && <section><h2>{t('r_sales')}</h2><table className="tbl"><tbody>
            <Row l={t('new_opps')} v={d.sales.newOpps} /><Row l={t('won')} v={d.sales.won.length + ' · ' + m(d.sales.won.reduce((s: number, x: any) => s + Number(x.value || 0), 0))} cls="txt-green" />
            <Row l={e('opp_stage', 'lost')} v={d.sales.lost} /><Row l={t('quotes_sent')} v={d.sales.qSent} /><Row l={t('quotes_accepted')} v={d.sales.qAcc.length + ' · ' + m(d.sales.qAcc.reduce((s: number, x: any) => s + toBase(x.total, x.currency, x.fx_rate), 0))} />
            <Row l={t('open_value')} v={m(d.sales.pipe)} />
          </tbody></table></section>}
          {d.maint && <section><h2>{t('r_maint')}</h2><table className="tbl"><tbody>
            <Row l={t('wo_opened')} v={d.maint.opened} /><Row l={t('wo_closed')} v={d.maint.closed} /><Row l={t('correctives')} v={d.maint.corr} />
            <Row l={t('downtime').replace('(min)', '(h)')} v={h1(d.maint.down)} cls={d.maint.down > 0 ? 'txt-red' : ''} /><Row l={t('mttr')} v={d.maint.mttr == null ? '—' : h1(d.maint.mttr)} />
            <Row l={t('pm_compliance')} v={d.maint.pmDue ? pct(d.maint.pmDone, d.maint.pmDue) + ` (${d.maint.pmDone}/${d.maint.pmDue})` : '—'} />
          </tbody></table>
            {d.maint.top.length > 0 && <><h3 className="sub">{t('failures')}</h3><table className="tbl"><tbody>{d.maint.top.map(([k, v]: any) => <tr key={k}><td>{k}</td><td className="num">{v}</td></tr>)}</tbody></table></>}</section>}
          {d.stock && <section><h2>{t('r_stock')}</h2><table className="tbl"><tbody>
            <Row l={t('items')} v={d.stock.n} /><Row l={t('low_stock')} v={d.stock.low} cls={d.stock.low ? 'txt-red' : ''} /><Row l={t('stock_value')} v={m(d.stock.value)} />
          </tbody></table></section>}
          {d.people && <section><h2>{t('r_people')}</h2><table className="tbl"><tbody>
            {d.people.hours.length === 0 ? <tr><td className="muted">{t('empty')}</td></tr> : d.people.hours.map(([id, h]: any) => <Row key={id} l={(members.find((x) => x.id === id)?.full_name || '—') + ' · ' + t('hours_worked')} v={h1(h) + ' h'} />)}
            <Row l={t('leave_days')} v={d.people.leave} />
          </tbody></table></section>}
          {d.projects && <section><h2>{t('r_projects')}</h2><table className="tbl"><tbody>
            {d.projects.length === 0 ? <tr><td className="muted">{t('empty')}</td></tr> : d.projects.map((p: any) => <tr key={p.id}><td>{p.code} · {p.name}</td><td className="num">{p.progress}%</td><td className="num strong">{h1(p.h)} h</td></tr>)}
          </tbody></table></section>}
        </div>}
        <p className="hint">{t('report_note')} · {new Date().toLocaleString(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB', { timeZone: 'Europe/Madrid' })}</p>
      </div>
    </div>
  );
}
