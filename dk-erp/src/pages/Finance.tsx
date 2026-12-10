import React, { useEffect, useMemo, useState } from 'react';
import { Wallet, TrendingUp, TrendingDown, AlertTriangle, Landmark, Percent } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Tabs, Empty } from '../ui';
import { CrudTable, Field } from '../crud';
import { DocEditor, DocKind } from '../docs';
import { fmtMoney, fmtDate } from '../i18n';

const today = () => new Date().toISOString().slice(0, 10);

export default function Finance() {
  const { t, e, lang, perms, reloadRefs, company, toast, base } = useApp();
  const [tab, setTab] = useState('overview');
  const [open, setOpen] = useState<{ kind: DocKind; id: string | null } | null>(null);
  const [rk, setRk] = useState(0);
  const changed = () => setRk((x) => x + 1);

  const invFields = (kind: 'sale' | 'purchase'): Field[] => [
    { key: 'number', label: t('number'), list: true, render: (r) => r.number || <span className="muted">{e('invoice_status', 'draft')}</span> },
    kind === 'sale' ? { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true } : { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier', list: true },
    { key: 'issue_date', label: t('issue_date'), type: 'date', list: true },
    { key: 'due_date', label: t('due_date'), type: 'date', list: true, render: (r) => <span className={['issued', 'partial'].includes(r.status) && r.due_date && r.due_date < today() ? 'txt-red strong' : ''}>{fmtDate(lang, r.due_date)}</span> },
    { key: 'total', label: t('total'), type: 'money', list: true },
    { key: 'paid_amount', label: t('paid'), type: 'money', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'invoice_status', list: true },
  ];
  const txFields: Field[] = [
    { key: 'date', label: t('date'), type: 'date', required: true, list: true, def: today() },
    { key: 'kind', label: t('kind'), type: 'select', group: 'fin_kind', required: true, list: true, def: 'expense' },
    { key: 'account_id', label: t('account'), type: 'ref', ref: 'account', required: true, list: true },
    { key: 'amount', label: t('amount') + ' (€)', type: 'money', required: true, list: true },
    { key: 'category', label: t('category'), type: 'select', group: 'fin_category', list: true },
    { key: 'description', label: t('description'), list: true, full: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client' },
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier' },
    { key: 'reconciled', label: 'Conciliado / Conciliado / Reconciled', type: 'bool', list: true },
  ];
  const accFields: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'account_kind', required: true, def: 'bank', list: true },
    { key: 'currency', label: t('currency'), type: 'select', group: 'currency', required: true, def: base, list: true },
    { key: 'opening_balance', label: t('opening_balance'), type: 'money', def: 0, list: true },
    { key: 'active', label: t('active'), type: 'bool', def: true, list: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];

  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_finance')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'overview', label: t('overview') }, { id: 'sale', label: t('sales_invoices') }, { id: 'purchase', label: t('purchase_invoices') }, { id: 'tx', label: t('transactions') }, { id: 'acc', label: t('accounts') }, { id: 'fx', label: t('fx_rates') }]} />
      {tab === 'overview' && <Overview key={rk} />}
      {(tab === 'sale' || tab === 'purchase') && <>
        {tab === 'sale' && <p className="hint-bar">{t('fiscal_note')}</p>}
        <CrudTable key={tab} table="erp_invoices" module="finance" fields={invFields(tab)} filterKey="status" order="issue_date" reloadKey={rk} noEdit
          extraFilter={(q) => q.eq('direction', tab)} newLabel={t('new_invoice')} onNew={() => setOpen({ kind: tab, id: null })} onOpen={(r) => setOpen({ kind: tab, id: r.id })} />
      </>}
      {tab === 'tx' && <CrudTable key="tx" table="erp_fin_transactions" module="finance" fields={txFields} filterKey="kind" order="date" reloadKey={rk} />}
      {tab === 'fx' && <><p className="hint-bar">{t('fx_hint')}</p>
        {can(perms, 'finance', 'edit') && <div className="toolbar"><div className="spacer" /><button className="btn" onClick={async () => { const { data, error } = await sb.functions.invoke('erp-fx', { body: { company_id: company.id } }); if (error || data?.error) { toast(error ? errMsg(error) : String(data.error), 'err'); return; } toast(t('saved') + ' · ' + data.date); changed(); reloadRefs(); }}>{t('update_fx')}</button></div>}
        <CrudTable key={'fx' + rk} table="erp_fx_rates" module="finance" order="date" onChanged={reloadRefs} fields={[{ key: 'date', label: t('date'), type: 'date', required: true, def: today(), list: true }, { key: 'currency', label: t('currency'), type: 'select', group: 'currency', required: true, list: true }, { key: 'rate_to_base', label: t('rate_to_base') + ' (' + base + ')', type: 'number', required: true, list: true, num: true }, { key: 'source', label: t('source'), list: true, def: 'manual' }]} /></>}
      {tab === 'acc' && <CrudTable key="acc" table="erp_fin_accounts" module="finance" fields={accFields} order="name" asc onChanged={reloadRefs} />}
      {open && can(perms, 'finance', 'view') && <DocEditor kind={open.kind} id={open.id} onClose={() => { setOpen(null); changed(); }} onChanged={changed} />}
    </div>
  );
}

function Overview() {
  const { t, lang, company, toBase, base } = useApp();
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    (async () => {
      const [acc, tx, inv] = await Promise.all([
        sb.from('erp_fin_accounts').select('id,name,kind,opening_balance,active,is_demo,currency').eq('company_id', company.id).order('name'),
        sb.from('erp_fin_transactions').select('account_id,date,kind,amount').eq('company_id', company.id).limit(20000),
        sb.from('erp_invoices').select('id,direction,status,issue_date,due_date,subtotal,tax_total,total,paid_amount,currency,fx_rate').eq('company_id', company.id).neq('status', 'draft').limit(20000),
      ]);
      setD({ acc: acc.data || [], tx: tx.data || [], inv: inv.data || [] });
    })();
  }, []);
  const m = (v: number) => fmtMoney(lang, v, base);
  const calc = useMemo(() => {
    if (!d) return null;
    const bal: Record<string, number> = {};
    d.acc.forEach((a: any) => (bal[a.id] = Number(a.opening_balance)));
    d.tx.forEach((x: any) => (bal[x.account_id] = (bal[x.account_id] || 0) + (x.kind === 'income' ? 1 : -1) * Number(x.amount)));
    const live = d.inv.filter((i: any) => ['issued', 'partial'].includes(i.status));
    const accCur = (id: string) => d.acc.find((a: any) => a.id === id)?.currency || base;
    const open = (dir: string) => live.filter((i: any) => i.direction === dir).reduce((s: number, i: any) => s + toBase(Number(i.total) - Number(i.paid_amount), i.currency, i.fx_rate), 0);
    const overdue = live.filter((i: any) => i.due_date && i.due_date < today());
    const months: { key: string; label: string; inc: number; exp: number }[] = [];
    const now = new Date();
    for (let k = 11; k >= 0; k--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - k, 1);
      months.push({ key: dt.toISOString().slice(0, 7), label: dt.toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-GB', { month: 'short', year: '2-digit' }), inc: 0, exp: 0 });
    }
    d.tx.forEach((x: any) => { const mo = months.find((z) => z.key === x.date.slice(0, 7)); const a = toBase(x.amount, accCur(x.account_id)); if (mo) x.kind === 'income' ? (mo.inc += a) : (mo.exp += a); });
    const year = now.getFullYear();
    const q = [1, 2, 3, 4].map((n) => ({ n, out: 0, inn: 0 }));
    d.inv.filter((i: any) => i.status !== 'cancelled' && i.issue_date.startsWith(String(year))).forEach((i: any) => {
      const qq = q[Math.floor((Number(i.issue_date.slice(5, 7)) - 1) / 3)];
      const tx = toBase(i.tax_total, i.currency, i.fx_rate); i.direction === 'sale' ? (qq.out += tx) : (qq.inn += tx);
    });
    const cur = months[11];
    return { bal, rec: open('sale'), pay: open('purchase'), overdue, months, q, year, cash: d.acc.reduce((s: number, a: any) => s + toBase(bal[a.id] || 0, a.currency), 0), cur };
  }, [d]);
  if (!d || !calc) return <Empty text={t('loading')} />;
  const maxM = Math.max(1, ...calc.months.map((x) => Math.max(x.inc, x.exp)));
  return (
    <>
      <div className="kpis">
        <div className="kpi static"><Wallet size={18} aria-hidden="true" /><span className="kpi-v sm">{m(calc.cash)}</span><span className="kpi-l">{t('cash_now')}</span></div>
        <div className="kpi static"><TrendingUp size={18} aria-hidden="true" /><span className="kpi-v sm">{m(calc.rec)}</span><span className="kpi-l">{t('receivable')}</span></div>
        <div className="kpi static"><TrendingDown size={18} aria-hidden="true" /><span className="kpi-v sm">{m(calc.pay)}</span><span className="kpi-l">{t('payable')}</span></div>
        <div className={'kpi static' + (calc.overdue.length ? ' warn' : '')}><AlertTriangle size={18} aria-hidden="true" /><span className="kpi-v sm">{calc.overdue.length}</span><span className="kpi-l">{t('overdue_invoices')}</span></div>
        <div className="kpi static"><Landmark size={18} aria-hidden="true" /><span className={'kpi-v sm ' + (calc.cur.inc - calc.cur.exp < 0 ? 'txt-red' : '')}>{m(calc.cur.inc - calc.cur.exp)}</span><span className="kpi-l">{t('net')} · {t('this_month')}</span></div>
      </div>
      <div className="grid2">
        <section className="card">
          <h2 className="card-title"><Wallet size={16} aria-hidden="true" /> {t('accounts')}</h2>
          {d.acc.length === 0 ? <Empty /> : <table className="tbl"><tbody>{d.acc.map((a: any) => <tr key={a.id}><td>{a.name}{a.is_demo && <span className="badge b-purple demo">{t('demo')}</span>}</td><td className="num nowrap strong">{fmtMoney(lang, calc.bal[a.id] || 0, a.currency || base)}</td></tr>)}</tbody></table>}
        </section>
        <section className="card">
          <h2 className="card-title"><Percent size={16} aria-hidden="true" /> {t('vat_quarter')} · {calc.year}</h2>
          <table className="tbl"><thead><tr><th /><th className="num">{t('vat_out')}</th><th className="num">{t('vat_in')}</th><th className="num">{t('vat_diff')}</th></tr></thead>
            <tbody>{calc.q.map((x) => <tr key={x.n}><td className="strong">T{x.n}</td><td className="num">{m(x.out)}</td><td className="num">{m(x.inn)}</td><td className={'num strong ' + (x.out - x.inn < 0 ? 'txt-green' : '')}>{m(x.out - x.inn)}</td></tr>)}</tbody></table>
          <p className="hint">{t('fiscal_note')}</p>
        </section>
        <section className="card span2">
          <h2 className="card-title"><TrendingUp size={16} aria-hidden="true" /> {t('cashflow')}</h2>
          <div className="legend"><span><i className="sw inc" /> {t('income')}</span><span><i className="sw exp" /> {t('expense')}</span></div>
          <div className="cf">{calc.months.map((x) => (
            <div key={x.key} className="cf-col" title={`${x.label} · ${t('income')} ${m(x.inc)} · ${t('expense')} ${m(x.exp)}`}>
              <div className="cf-bars"><span className="cf-bar inc" style={{ height: (x.inc / maxM) * 100 + '%' }} /><span className="cf-bar exp" style={{ height: (x.exp / maxM) * 100 + '%' }} /></div>
              <span className="cf-lbl">{x.label}</span><span className={'cf-net ' + (x.inc - x.exp < 0 ? 'txt-red' : '')}>{x.inc || x.exp ? m(x.inc - x.exp) : ''}</span>
            </div>))}</div>
        </section>
      </div>
    </>
  );
}
