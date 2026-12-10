import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Target, TrendingUp, Trophy } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Tabs, Empty, Modal, Badge, toneFor, DemoTag } from '../ui';
import { CrudTable, Field, RecordForm, cleanPayload, useRefLabel } from '../crud';
import { DocEditor } from '../docs';
import { fmtMoney, fmtDate } from '../i18n';

export const STAGES = ['new', 'contacted', 'qualified', 'visit', 'diagnosis', 'proposal', 'negotiation', 'verbal', 'won', 'lost'];

export function oppFields(t: (k: string) => string): Field[] {
  return [
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'stage', label: t('stage'), type: 'select', group: 'opp_stage', required: true, def: 'new', list: true },
    { key: 'value', label: t('value') + ' (€)', type: 'money', list: true },
    { key: 'probability', label: t('probability'), type: 'number', hint: '0–100', list: true, num: true },
    { key: 'expected_close', label: t('expected_close'), type: 'date', list: true },
    { key: 'owner_member_id', label: t('responsible'), type: 'ref', ref: 'member', list: true },
    { key: 'campaign_id', label: t('campaign'), type: 'ref', ref: 'campaign' },
    { key: 'source', label: t('source') },
    { key: 'lost_reason', label: t('lost_reason') },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
}

export default function Sales() {
  const { t, e, lang, perms, company, toast, reloadRefs } = useApp();
  const [tab, setTab] = useState('pipeline');
  const [rk, setRk] = useState(0);
  const [doc, setDoc] = useState<{ id: string | null } | null>(null);
  const changed = () => { setRk((x) => x + 1); reloadRefs(); };
  const quoteFields: Field[] = [
    { key: 'number', label: t('number'), list: true },
    { key: 'title', label: t('title'), list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'issue_date', label: t('issue_date'), type: 'date', list: true },
    { key: 'valid_until', label: t('valid_until'), type: 'date', list: true },
    { key: 'total', label: t('total'), type: 'money', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'quote_status', list: true },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_sales')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'pipeline', label: t('pipeline') }, { id: 'opps', label: t('opportunities') }, { id: 'quotes', label: t('quotes') }]} />
      {tab === 'pipeline' && <Pipeline key={rk} onChanged={changed} />}
      {tab === 'opps' && <CrudTable key="o" table="erp_opportunities" module="sales" fields={oppFields(t)} filterKey="stage" reloadKey={rk} newLabel={t('new_opp')} onChanged={changed} />}
      {tab === 'quotes' && <CrudTable key="q" table="erp_quotes" module="sales" fields={quoteFields} filterKey="status" order="issue_date" reloadKey={rk} noEdit newLabel={t('new_quote')}
        onNew={() => setDoc({ id: null })} onOpen={(r) => setDoc({ id: r.id })} />}
      {doc && <DocEditor kind="quote" id={doc.id} onClose={() => { setDoc(null); changed(); }} onChanged={() => setRk((x) => x + 1)} />}
    </div>
  );
}

function Pipeline({ onChanged }: { onChanged: () => void }) {
  const { t, e, lang, perms, company, toast } = useApp();
  const refLabel = useRefLabel();
  const [rows, setRows] = useState<any[] | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const load = async () => {
    const { data, error } = await sb.from('erp_opportunities').select('*').eq('company_id', company.id).order('updated_at', { ascending: false }).limit(2000);
    if (error) toast(errMsg(error), 'err');
    setRows(data || []);
  };
  useEffect(() => { load(); }, []);
  const fail = (err: any) => toast(errMsg(err) === 'PERM' ? t('perm_denied') : errMsg(err), 'err');
  const move = async (id: string, stage: string) => {
    const { error } = await sb.from('erp_opportunities').update({ stage }).eq('id', id);
    if (error) { fail(error); return; }
    await load(); onChanged();
  };
  const save = async (v: any) => {
    const p = cleanPayload(oppFields(t), v);
    const res = v.id ? await sb.from('erp_opportunities').update(p).eq('id', v.id) : await sb.from('erp_opportunities').insert({ ...p, company_id: company.id });
    if (res.error) { fail(res.error); return; }
    toast(t('saved')); setEdit(null); await load(); onChanged();
  };
  const k = useMemo(() => {
    const r = rows || [];
    const open = r.filter((x) => !['won', 'lost'].includes(x.stage));
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    return {
      open: open.reduce((s, x) => s + Number(x.value || 0), 0),
      weighted: open.reduce((s, x) => s + Number(x.value || 0) * (x.probability || 0) / 100, 0),
      won: r.filter((x) => x.stage === 'won' && x.closed_at && x.closed_at >= since).reduce((s, x) => s + Number(x.value || 0), 0),
    };
  }, [rows]);
  if (!rows) return <Empty text={t('loading')} />;
  const editable = can(perms, 'sales', 'edit');
  return (
    <>
      <div className="kpis">
        <div className="kpi static"><Target size={18} aria-hidden="true" /><span className="kpi-v sm">{fmtMoney(lang, k.open)}</span><span className="kpi-l">{t('open_value')}</span></div>
        <div className="kpi static"><TrendingUp size={18} aria-hidden="true" /><span className="kpi-v sm">{fmtMoney(lang, k.weighted)}</span><span className="kpi-l">{t('weighted')}</span></div>
        <div className="kpi static"><Trophy size={18} aria-hidden="true" /><span className="kpi-v sm">{fmtMoney(lang, k.won)}</span><span className="kpi-l">{t('won_value')}</span></div>
      </div>
      <div className="card">
        <div className="toolbar"><div className="spacer" />{can(perms, 'sales', 'create') && <button className="btn primary" onClick={() => setEdit({})}><Plus size={16} aria-hidden="true" /> {t('new_opp')}</button>}</div>
        <div className="kanban k10">{STAGES.map((s) => {
          const col = rows.filter((r) => r.stage === s);
          const sum = col.reduce((a, r) => a + Number(r.value || 0), 0);
          return (
            <div key={s} className={'kcol' + (drag ? ' droppable' : '')} onDragOver={(ev) => ev.preventDefault()} onDrop={() => { if (drag && editable) { move(drag, s); setDrag(null); } }}>
              <div className="kcol-head"><Badge tone={toneFor(s)}>{e('opp_stage', s)}</Badge><span className="muted small">{col.length}</span></div>
              {sum > 0 && <div className="muted small strong">{fmtMoney(lang, sum)}</div>}
              {col.map((r) => (
                <div key={r.id} className="kcard" draggable={editable} onDragStart={() => setDrag(r.id)} onDragEnd={() => setDrag(null)}>
                  <button className="kcard-btn" onClick={() => setEdit(r)}>
                    <span className="strong">{r.title}</span>
                    <span className="kmeta">{r.client_id && <span>{refLabel('client', r.client_id)}</span>}<DemoTag row={r} /></span>
                    <span className="kmeta">{r.value != null && <span className="strong">{fmtMoney(lang, r.value)}</span>}<span>{r.probability ?? 0}%</span>{r.expected_close && <span>{fmtDate(lang, r.expected_close)}</span>}</span>
                  </button>
                  {editable && <label className="sr" htmlFor={'st' + r.id}>{t('stage')}</label>}
                  {editable && <select id={'st' + r.id} className="kmove" value={r.stage} onChange={(ev) => move(r.id, ev.target.value)}>{STAGES.map((x) => <option key={x} value={x}>{e('opp_stage', x)}</option>)}</select>}
                </div>))}
            </div>);
        })}</div>
      </div>
      {edit && <Modal title={edit.id ? edit.title : t('new_opp')} onClose={() => setEdit(null)} wide>
        <RecordForm fields={oppFields(t)} initial={edit} onSubmit={save} onCancel={() => setEdit(null)} />
      </Modal>}
    </>
  );
}
