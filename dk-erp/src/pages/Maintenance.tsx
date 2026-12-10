import React, { useEffect, useMemo, useState } from 'react';
import { Play, PauseCircle, CheckCircle2, Plus, Trash2, Wrench, QrCode, Printer, RefreshCw, Gauge, Inbox, Pencil } from 'lucide-react';
import QRCode from 'qrcode';
import { sb, can, errMsg } from '../supabase';
import { useApp, Tabs, Empty, Modal, Badge, toneFor, DemoTag } from '../ui';
import { CrudTable, Field, RecordForm, cleanPayload, useRefLabel, FieldInput } from '../crud';
import { Attachments } from '../files';
import { fmtDate, fmtDateTime } from '../i18n';

const r1 = (n: number) => Math.round(n * 10) / 10;
const pct = (n: number | null) => (n == null || !isFinite(n) ? '—' : Math.round(n * 1000) / 10 + '%');

export function woFields(t: (k: string) => string): Field[] {
  return [
    { key: 'number', label: t('number'), ro: true, list: true },
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'equipment_id', label: t('equipment_one'), type: 'ref', ref: 'equipment', list: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'wo_kind', required: true, def: 'corrective', list: true },
    { key: 'priority', label: t('priority'), type: 'select', group: 'priority', required: true, def: 'medium', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'wo_status', ro: true, list: true },
    { key: 'assignee_member_id', label: t('responsible'), type: 'ref', ref: 'member', list: true },
    { key: 'due_date', label: t('due'), type: 'date', list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', hint: '↺ ' + t('equipment_one') },
    { key: 'project_id', label: t('projects'), type: 'ref', ref: 'project' },
    { key: 'equipment_stopped', label: t('equipment_stopped'), type: 'bool' },
    { key: 'portal_visible', label: t('portal_visible'), type: 'bool', def: true },
    { key: 'description', label: t('description'), type: 'textarea' },
    { key: 'failure_mode', label: t('failure_mode') },
    { key: 'cause', label: t('cause') },
    { key: 'action_taken', label: t('action_taken'), type: 'textarea' },
  ];
}

export default function Maintenance() {
  const { t } = useApp();
  const [tab, setTab] = useState(() => (location.hash.includes('tab=eq') ? 'eq' : 'wo'));
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_maintenance')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'wo', label: t('work_orders') }, { id: 'pm', label: t('preventive_plans') }, { id: 'eq', label: t('equipment') }, { id: 'kpi', label: t('indicators') }]} />
      {tab === 'wo' && <WorkOrders />}
      {tab === 'pm' && <Plans />}
      {tab === 'eq' && <EquipmentList />}
      {tab === 'kpi' && <Kpis />}
    </div>
  );
}

function WorkOrders() {
  const { t, e, lang, company, perms, toast, depts } = useApp();
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [rk, setRk] = useState(0);
  const [reqs, setReqs] = useState<any[] | null>(null);
  useEffect(() => {
    if (!can(perms, 'secretariat', 'view') || !can(perms, 'maintenance', 'create')) { setReqs([]); return; }
    (async () => {
      const k = depts.find((d) => d.code === 'K')?.id;
      const [ib, wo] = await Promise.all([
        sb.from('erp_inbox').select('id,subject,priority,client_id,created_at,is_demo').eq('company_id', company.id).eq('department_id', k).in('status', ['new', 'routed', 'in_progress']).order('created_at', { ascending: false }).limit(30),
        sb.from('erp_work_orders').select('source_inbox_id').eq('company_id', company.id).not('source_inbox_id', 'is', null),
      ]);
      const used = new Set((wo.data || []).map((x: any) => x.source_inbox_id));
      setReqs((ib.data || []).filter((x: any) => !used.has(x.id)));
    })();
  }, [rk]);
  const toWo = async (id: string) => {
    const { data, error } = await sb.rpc('erp_inbox_to_wo', { p_inbox: id, p_equipment: null });
    if (error) { toast(errMsg(error), 'err'); return; }
    setRk((x) => x + 1); setOpen(data as string);
  };
  return (
    <>
      {reqs && reqs.length > 0 && <section className="card">
        <h2 className="card-title"><Inbox size={16} aria-hidden="true" /> {t('requests_for_maint')}</h2>
        <ul className="events">{reqs.map((r) => <li key={r.id}><Badge tone={toneFor(r.priority)}>{e('priority', r.priority)}</Badge><span className="grow"><span className="strong">{r.subject}</span> <DemoTag row={r} /><br /><span className="muted small">{fmtDateTime(lang, r.created_at)}</span></span><button className="btn sm" onClick={() => toWo(r.id)}><Wrench size={14} aria-hidden="true" /> {t('create_wo')}</button></li>)}</ul>
      </section>}
      <CrudTable key={rk} table="erp_work_orders" module="maintenance" fields={woFields(t)} filterKey="status" order="reported_at" noEdit newLabel={t('new_wo')}
        onNew={() => setOpen(null)} onOpen={(r) => setOpen(r.id)} />
      {open !== undefined && <WODetail id={open} onClose={() => { setOpen(undefined); setRk((x) => x + 1); }} />}
    </>
  );
}

export function WODetail({ id, onClose, preset }: { id: string | null; onClose: () => void; preset?: any }) {
  const { t, e, lang, company, perms, toast, me, items, reloadRefs } = useApp();
  const refLabel = useRefLabel();
  const [wo, setWo] = useState<any>(null);
  const [edit, setEdit] = useState(!id);
  const [parts, setParts] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [part, setPart] = useState<any>(null);
  const [log, setLog] = useState<any>(null);
  const [finish, setFinish] = useState<any>(null);
  const fields = woFields(t);
  const fail = (err: any) => toast(errMsg(err) === 'PERM' ? t('perm_denied') : errMsg(err), 'err');
  const load = async (wid = wo?.id || id) => {
    if (!wid) return;
    const [w, p, l] = await Promise.all([
      sb.from('erp_work_orders').select('*').eq('id', wid).single(),
      sb.from('erp_wo_parts').select('*').eq('wo_id', wid).order('created_at'),
      sb.from('erp_time_logs').select('*').eq('wo_id', wid).order('date', { ascending: false }),
    ]);
    if (w.error) { fail(w.error); return; }
    setWo(w.data); setParts(p.data || []); setLogs(l.data || []);
  };
  useEffect(() => { load(); }, [id]);
  const save = async (v: any) => {
    const p = cleanPayload(fields, v);
    const res = wo ? await sb.from('erp_work_orders').update(p).eq('id', wo.id).select().single() : await sb.from('erp_work_orders').insert({ ...p, company_id: company.id }).select().single();
    if (res.error) { fail(res.error); return; }
    toast(t('saved')); setEdit(false); setWo(res.data); load(res.data.id); reloadRefs();
  };
  const setStatus = async (status: string, extra: any = {}) => {
    const { error } = await sb.from('erp_work_orders').update({ status, ...extra }).eq('id', wo.id);
    if (error) { fail(error); return; }
    toast(t('saved')); setFinish(null); load(); reloadRefs();
  };
  const toggleCheck = async (i: number) => {
    const cl = (wo.checklist || []).map((c: any, j: number) => (j === i ? { ...c, done: !c.done } : c));
    const { error } = await sb.from('erp_work_orders').update({ checklist: cl }).eq('id', wo.id);
    if (error) { fail(error); return; }
    setWo({ ...wo, checklist: cl });
  };
  const addPart = async () => {
    const { error } = await sb.from('erp_wo_parts').insert({ company_id: company.id, wo_id: wo.id, item_id: part.item_id, qty: Number(part.qty) });
    if (error) { fail(error); return; }
    setPart(null); load(); reloadRefs();
  };
  const delPart = async (p: any) => {
    if (!confirm(t('confirm_del'))) return;
    const { error } = await sb.from('erp_wo_parts').delete().eq('id', p.id);
    if (error) { fail(error); return; }
    load(); reloadRefs();
  };
  const addLog = async () => {
    const { error } = await sb.from('erp_time_logs').insert({ company_id: company.id, member_id: log.member_id || me.id, wo_id: wo.id, date: log.date, minutes: Number(log.minutes), note: log.note || null });
    if (error) { fail(error); return; }
    setLog(null); load();
  };
  const canEdit = can(perms, 'maintenance', 'edit') || wo?.assignee_member_id === me.id;
  const closed = wo && ['done', 'cancelled'].includes(wo.status);
  const title = wo ? wo.number + ' · ' + wo.title : t('new_wo');
  return (
    <Modal title={title} onClose={onClose} wide>
      {edit ? <RecordForm fields={fields} initial={wo || { ...(preset || {}) }} onSubmit={save} onCancel={() => (wo ? setEdit(false) : onClose())} /> : wo && <>
        <div className="doc-status">
          <Badge tone={toneFor(wo.status)}>{e('wo_status', wo.status)}</Badge><Badge tone={toneFor(wo.kind)}>{e('wo_kind', wo.kind)}</Badge><Badge tone={toneFor(wo.priority)}>{e('priority', wo.priority)}</Badge>
          {wo.equipment_stopped && <Badge tone="red">{t('equipment_stopped')}</Badge>}<DemoTag row={wo} />
          <span className="spacer" />{canEdit && !closed && <button className="btn sm ghost" onClick={() => setEdit(true)}><Pencil size={14} aria-hidden="true" /> {t('edit')}</button>}
        </div>
        <dl className="dl">
          <dt>{t('equipment_one')}</dt><dd>{refLabel('equipment', wo.equipment_id)}</dd>
          <dt>{t('client')}</dt><dd>{refLabel('client', wo.client_id)}</dd>
          <dt>{t('responsible')}</dt><dd>{refLabel('member', wo.assignee_member_id)}</dd>
          <dt>{t('reported_at')}</dt><dd>{fmtDateTime(lang, wo.reported_at)}{wo.due_date ? ' · ' + t('due') + ' ' + fmtDate(lang, wo.due_date) : ''}</dd>
          {wo.started_at && <><dt>{t('started_at')} / {t('finished_at')}</dt><dd>{fmtDateTime(lang, wo.started_at)} → {wo.finished_at ? fmtDateTime(lang, wo.finished_at) : '…'}</dd></>}
          {wo.downtime_minutes != null && <><dt>{t('downtime')}</dt><dd>{wo.downtime_minutes}</dd></>}
          {wo.labor_minutes != null && <><dt>{t('labor')}</dt><dd>{wo.labor_minutes}</dd></>}
          {wo.description && <><dt>{t('description')}</dt><dd className="prewrap">{wo.description}</dd></>}
          {wo.failure_mode && <><dt>{t('failure_mode')}</dt><dd>{wo.failure_mode}</dd></>}
          {wo.cause && <><dt>{t('cause')}</dt><dd>{wo.cause}</dd></>}
          {wo.action_taken && <><dt>{t('action_taken')}</dt><dd className="prewrap">{wo.action_taken}</dd></>}
        </dl>
        {(wo.checklist || []).length > 0 && <><h3 className="sub">{t('checklist')}</h3>
          <div className="checks">{wo.checklist.map((c: any, i: number) => <label key={i} className="check"><input type="checkbox" checked={!!c.done} disabled={!canEdit || closed} onChange={() => toggleCheck(i)} /> {c.text}</label>)}</div></>}

        {canEdit && !closed && <div className="form-actions start doc-actions">
          {wo.status !== 'in_progress' && <button className="btn" onClick={() => setStatus('in_progress')}><Play size={16} aria-hidden="true" /> {t('start_work')}</button>}
          {wo.status !== 'waiting_parts' && <button className="btn ghost" onClick={() => setStatus('waiting_parts')}><PauseCircle size={16} aria-hidden="true" /> {t('waiting_parts_btn')}</button>}
          <button className="btn primary" onClick={() => setFinish({ action_taken: wo.action_taken || '', cause: wo.cause || '', failure_mode: wo.failure_mode || '' })}><CheckCircle2 size={16} aria-hidden="true" /> {t('finish_work')}</button>
        </div>}

        <h3 className="sub">{t('parts')}</h3>
        {parts.length === 0 ? <p className="muted small">{t('empty')}</p> : <table className="tbl"><tbody>{parts.map((p) => <tr key={p.id}><td>{refLabel('item', p.item_id)}</td><td className="num">{Number(p.qty)}</td><td className="act">{canEdit && !closed && <button className="icon-btn danger" aria-label={t('del')} onClick={() => delPart(p)}><Trash2 size={16} /></button>}</td></tr>)}</tbody></table>}
        {canEdit && !closed && (part ? <div className="inline-form">
          <select aria-label={t('item')} value={part.item_id || ''} onChange={(ev) => setPart({ ...part, item_id: ev.target.value })}><option value="">{t('item')}…</option>{items.filter((x) => x.active !== false).map((x) => <option key={x.id} value={x.id}>{(x.sku ? x.sku + ' · ' : '') + x.name} ({Number(x.stock)} {x.unit})</option>)}</select>
          <input aria-label={t('qty')} type="number" step="any" min="0" className="num" value={part.qty} onChange={(ev) => setPart({ ...part, qty: ev.target.value })} />
          <button className="btn primary sm" disabled={!part.item_id || !(Number(part.qty) > 0)} onClick={addPart}>{t('save')}</button><button className="btn ghost sm" onClick={() => setPart(null)}>{t('cancel')}</button>
        </div> : <button className="btn ghost sm" onClick={() => setPart({ qty: 1 })}><Plus size={14} aria-hidden="true" /> {t('add_part')}</button>)}

        <h3 className="sub">{t('time_logged')}</h3>
        {logs.length === 0 ? <p className="muted small">{t('empty')}</p> : <table className="tbl"><tbody>{logs.map((l) => <tr key={l.id}><td>{fmtDate(lang, l.date)}</td><td>{refLabel('member', l.member_id)}</td><td className="num">{l.minutes} min</td><td className="muted">{l.note}</td></tr>)}</tbody></table>}
        {!closed && (log ? <div className="inline-form">
          <input aria-label={t('date')} type="date" value={log.date} onChange={(ev) => setLog({ ...log, date: ev.target.value })} />
          <input aria-label={t('minutes')} type="number" min="1" max="1440" className="num" placeholder={t('minutes')} value={log.minutes} onChange={(ev) => setLog({ ...log, minutes: ev.target.value })} />
          <input aria-label={t('notes')} placeholder={t('notes')} value={log.note || ''} onChange={(ev) => setLog({ ...log, note: ev.target.value })} />
          <button className="btn primary sm" disabled={!(Number(log.minutes) > 0)} onClick={addLog}>{t('save')}</button><button className="btn ghost sm" onClick={() => setLog(null)}>{t('cancel')}</button>
        </div> : <button className="btn ghost sm" onClick={() => setLog({ date: new Date().toISOString().slice(0, 10), minutes: 60 })}><Plus size={14} aria-hidden="true" /> {t('log_time')}</button>)}

        <Attachments module="maintenance" entity="work_order" entityId={wo.id} />
      </>}
      {finish && <Modal title={t('finish_work')} onClose={() => setFinish(null)}>
        <form className="form" onSubmit={(ev) => { ev.preventDefault(); setStatus('done', { action_taken: finish.action_taken || null, cause: finish.cause || null, failure_mode: finish.failure_mode || null, ...(finish.downtime !== '' && finish.downtime != null ? { downtime_minutes: Number(finish.downtime) } : {}) }); }}>
          <div className="grid-form">
            <FieldInput f={{ key: 'action_taken', label: t('action_taken'), type: 'textarea', required: true }} value={finish.action_taken} onChange={(v) => setFinish({ ...finish, action_taken: v })} />
            <FieldInput f={{ key: 'failure_mode', label: t('failure_mode') }} value={finish.failure_mode} onChange={(v) => setFinish({ ...finish, failure_mode: v })} />
            <FieldInput f={{ key: 'cause', label: t('cause') }} value={finish.cause} onChange={(v) => setFinish({ ...finish, cause: v })} />
            {wo.equipment_stopped && <FieldInput f={{ key: 'downtime', label: t('downtime'), type: 'number', hint: '↺ auto' }} value={finish.downtime} onChange={(v) => setFinish({ ...finish, downtime: v })} />}
          </div>
          <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setFinish(null)}>{t('cancel')}</button><button className="btn primary">{t('finish_work')}</button></div>
        </form>
      </Modal>}
    </Modal>
  );
}

function Plans() {
  const { t, lang, company, perms, toast } = useApp();
  const [rk, setRk] = useState(0);
  const today = new Date().toISOString().slice(0, 10);
  const fields: Field[] = [
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'equipment_id', label: t('equipment_one'), type: 'ref', ref: 'equipment', required: true, list: true },
    { key: 'frequency_days', label: t('frequency_days'), type: 'number', required: true, def: 30, list: true, num: true },
    { key: 'next_due', label: t('next_due'), type: 'date', required: true, def: today, list: true, render: (r) => <span className={r.active && r.next_due < today ? 'txt-red strong' : ''}>{fmtDate(lang, r.next_due)}</span> },
    { key: 'last_done', label: t('last_done'), type: 'date', ro: true, list: true },
    { key: 'assignee_member_id', label: t('responsible'), type: 'ref', ref: 'member', list: true },
    { key: 'estimated_minutes', label: t('estimated_minutes'), type: 'number', num: true },
    { key: 'active', label: t('active'), type: 'bool', def: true, list: true },
    { key: 'checklist', label: t('checklist'), type: 'lines', hint: t('checklist_hint'), list: true },
  ];
  const gen = async () => {
    const { data, error } = await sb.rpc('erp_pm_generate', { p_company: company.id, p_days: 7 });
    if (error) { toast(errMsg(error), 'err'); return; }
    toast(t('generated') + ': ' + data); setRk((x) => x + 1);
  };
  return (
    <>
      {can(perms, 'maintenance', 'create') && <div className="toolbar"><div className="spacer" /><button className="btn" onClick={gen}><RefreshCw size={16} aria-hidden="true" /> {t('generate_pm')}</button></div>}
      <CrudTable key={rk} table="erp_pm_plans" module="maintenance" fields={fields} order="next_due" asc newLabel={t('new_plan')} />
    </>
  );
}

export function eqFields(t: (k: string) => string): Field[] {
  return [
    { key: 'code', label: t('code'), list: true, hint: '↺ EQ2026-0001' },
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'category', label: t('category') },
    { key: 'location', label: t('location'), list: true },
    { key: 'manufacturer', label: t('manufacturer') },
    { key: 'model', label: t('model'), list: true },
    { key: 'serial', label: t('serial') },
    { key: 'criticality', label: t('criticality'), type: 'select', group: 'criticality', required: true, def: 'B', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'eq_status', required: true, def: 'operating', list: true },
    { key: 'install_date', label: t('install_date'), type: 'date' },
    { key: 'hours_per_day', label: t('hours_per_day'), type: 'number', def: 8, num: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
}

function EquipmentList() {
  const { t, reloadRefs } = useApp();
  const [open, setOpen] = useState<any>(null);
  return (
    <>
      <CrudTable table="erp_equipment" module="maintenance" fields={eqFields(t)} filterKey="status" order="code" asc newLabel={t('new_equipment')} onChanged={reloadRefs} onOpen={(r) => setOpen(r)} />
      {open && <Modal title={open.code + ' · ' + open.name} onClose={() => setOpen(null)} wide><EquipmentDetail eq={open} /></Modal>}
    </>
  );
}

export function EquipmentDetail({ eq }: { eq: any }) {
  const { t, e, lang, company, perms } = useApp();
  const refLabel = useRefLabel();
  const [qr, setQr] = useState('');
  const [hist, setHist] = useState<any[] | null>(null);
  const [newWo, setNewWo] = useState(false);
  const [openWo, setOpenWo] = useState<string | null>(null);
  const url = `${location.origin}/#/eq/${eq.qr_token}`;
  const loadHist = () => sb.from('erp_work_orders').select('id,number,title,kind,status,reported_at,finished_at,downtime_minutes').eq('equipment_id', eq.id).order('reported_at', { ascending: false }).limit(50).then(({ data }) => setHist(data || []));
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 360 }).then(setQr); loadHist(); }, [eq.id]);
  const label = () => {
    const w = window.open('', '_blank'); if (!w) return;
    const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(eq.code)}</title><style>body{font:14px Arial;margin:20px}.l{display:inline-flex;gap:14px;align-items:center;border:2px solid #000;border-radius:10px;padding:12px 16px}img{width:150px;height:150px}b{font-size:20px}</style></head><body><div class="l"><img src="${qr}"><div><b>${esc(eq.code)}</b><br>${esc(eq.name)}<br><small>${esc(company.name)}</small><br><small>${esc(eq.location || '')}</small></div></div><script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  };
  const corrective = (hist || []).filter((h) => h.kind === 'corrective');
  return (
    <div className="eq-detail">
      <div className="eq-top">
        <dl className="dl grow">
          <dt>{t('status')}</dt><dd><Badge tone={toneFor(eq.status)}>{e('eq_status', eq.status)}</Badge> <Badge tone={eq.criticality === 'A' ? 'red' : eq.criticality === 'B' ? 'orange' : 'grey'}>{e('criticality', eq.criticality)}</Badge> <DemoTag row={eq} /></dd>
          <dt>{t('client')}</dt><dd>{refLabel('client', eq.client_id)}</dd>
          <dt>{t('location')}</dt><dd>{eq.location || '—'}</dd>
          <dt>{t('manufacturer')} / {t('model')}</dt><dd>{[eq.manufacturer, eq.model].filter(Boolean).join(' · ') || '—'}</dd>
          <dt>{t('serial')}</dt><dd>{eq.serial || '—'}</dd>
          <dt>{t('failures')}</dt><dd>{corrective.length}</dd>
        </dl>
        <div className="qr-box">{qr && <img src={qr} alt={t('qr_code') + ' ' + eq.code} width={150} height={150} />}<button className="btn sm ghost" onClick={label}><Printer size={14} aria-hidden="true" /> {t('print_label')}</button></div>
      </div>
      <p className="hint">{t('qr_hint')}</p>
      {can(perms, 'maintenance', 'create') && <button className="btn primary" onClick={() => setNewWo(true)}><Wrench size={16} aria-hidden="true" /> {t('new_wo')}</button>}
      <h3 className="sub">{t('history')}</h3>
      {hist === null ? <Empty text={t('loading')} /> : hist.length === 0 ? <p className="muted small">{t('empty')}</p> : <table className="tbl"><tbody>{hist.map((h) => <tr key={h.id} className="click" onClick={() => setOpenWo(h.id)}><td className="strong">{h.number}</td><td>{h.title}</td><td><Badge tone={toneFor(h.kind)}>{e('wo_kind', h.kind)}</Badge></td><td><Badge tone={toneFor(h.status)}>{e('wo_status', h.status)}</Badge></td><td className="nowrap">{fmtDate(lang, h.reported_at)}</td></tr>)}</tbody></table>}
      <Attachments module="maintenance" entity="equipment" entityId={eq.id} />
      {newWo && <WODetail id={null} preset={{ equipment_id: eq.id, client_id: eq.client_id, kind: 'corrective', priority: 'high', portal_visible: true }} onClose={() => { setNewWo(false); loadHist(); }} />}
      {openWo && <WODetail id={openWo} onClose={() => { setOpenWo(null); loadHist(); }} />}
    </div>
  );
}

export function EquipmentByToken({ token }: { token: string }) {
  const { t } = useApp();
  const [eq, setEq] = useState<any>(undefined);
  useEffect(() => { sb.from('erp_equipment').select('*').eq('qr_token', token).maybeSingle().then(({ data }) => setEq(data || null)); }, [token]);
  if (eq === undefined) return <Empty text={t('loading')} />;
  if (!eq) return <div className="page"><div className="card"><p>{t('not_found')}</p></div></div>;
  return <div className="page"><div className="page-head"><h1>{eq.code} · {eq.name}</h1></div><div className="card"><EquipmentDetail eq={eq} /></div></div>;
}

function Kpis() {
  const { t, e, lang, company, equipment } = useApp();
  const [days, setDays] = useState(90);
  const [wos, setWos] = useState<any[] | null>(null);
  const [oee, setOee] = useState<any[] | null>(null);
  const [rk, setRk] = useState(0);
  useEffect(() => {
    const since = new Date(Date.now() - days * 864e5).toISOString();
    Promise.all([
      sb.from('erp_work_orders').select('equipment_id,kind,status,started_at,finished_at,downtime_minutes,reported_at').eq('company_id', company.id).gte('reported_at', since).limit(10000),
      sb.from('erp_oee_records').select('*').eq('company_id', company.id).gte('date', since.slice(0, 10)).limit(10000),
    ]).then(([w, o]) => { setWos(w.data || []); setOee(o.data || []); });
  }, [days, rk]);
  const rows = useMemo(() => {
    if (!wos) return [];
    return equipment.filter((q) => q.status !== 'retired').map((q) => {
      const c = wos.filter((w) => w.equipment_id === q.id && w.kind === 'corrective' && w.status === 'done');
      const op = days * Number(q.hours_per_day || 8);
      const down = c.reduce((s, w) => s + (w.downtime_minutes || 0), 0) / 60;
      const rep = c.filter((w) => w.started_at && w.finished_at).map((w) => (new Date(w.finished_at).getTime() - new Date(w.started_at).getTime()) / 36e5);
      const o = (oee || []).filter((x) => x.equipment_id === q.id);
      let oe: any = null;
      if (o.length) {
        const planned = o.reduce((s, x) => s + x.planned_minutes, 0), dn = o.reduce((s, x) => s + x.downtime_minutes, 0);
        const run = planned - dn, ideal = o.reduce((s, x) => s + Number(x.ideal_cycle_seconds) * x.total_count, 0) / 60;
        const tot = o.reduce((s, x) => s + x.total_count, 0), good = o.reduce((s, x) => s + x.good_count, 0);
        const A = planned ? run / planned : null, P = run ? Math.min(1, ideal / run) : null, Q = tot ? good / tot : null;
        oe = { A, P, Q, OEE: A != null && P != null && Q != null ? A * P * Q : null };
      }
      return { q, n: c.length, mtbf: c.length ? op / c.length : null, mttr: rep.length ? rep.reduce((s, x) => s + x, 0) / rep.length : null, avail: op ? (op - down) / op : null, down, oe };
    }).sort((a, b) => b.n - a.n);
  }, [wos, oee, equipment]);
  const oeeFields: Field[] = [
    { key: 'date', label: t('date'), type: 'date', required: true, def: new Date().toISOString().slice(0, 10), list: true },
    { key: 'equipment_id', label: t('equipment_one'), type: 'ref', ref: 'equipment', required: true, list: true },
    { key: 'shift', label: t('shift'), list: true },
    { key: 'planned_minutes', label: t('planned_minutes'), type: 'number', required: true, def: 480, list: true, num: true },
    { key: 'downtime_minutes', label: t('downtime'), type: 'number', required: true, def: 0, list: true, num: true },
    { key: 'ideal_cycle_seconds', label: t('ideal_cycle'), type: 'number', required: true, num: true },
    { key: 'total_count', label: t('total_count'), type: 'number', required: true, list: true, num: true },
    { key: 'good_count', label: t('good_count'), type: 'number', required: true, list: true, num: true },
    { key: 'oee', label: t('oee'), ro: true, list: true, num: true, render: (r) => { const run = r.planned_minutes - r.downtime_minutes; const A = run / r.planned_minutes, P = run ? Math.min(1, (Number(r.ideal_cycle_seconds) * r.total_count / 60) / run) : 0, Q = r.total_count ? r.good_count / r.total_count : 0; return <span className="strong">{pct(A * P * Q)}</span>; } },
    { key: 'notes', label: t('notes'), full: true },
  ];
  return (
    <>
      <div className="card">
        <div className="toolbar"><h2 className="card-title flat"><Gauge size={16} aria-hidden="true" /> {t('indicators')}</h2><div className="spacer" />
          <label htmlFor="kp_d" className="sr">{t('period')}</label><select id="kp_d" value={days} onChange={(ev) => setDays(Number(ev.target.value))}>{[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} {t('days_n')}</option>)}</select></div>
        {!wos ? <Empty text={t('loading')} /> : rows.length === 0 ? <Empty /> : <div className="table-wrap"><table className="tbl">
          <thead><tr><th>{t('equipment_one')}</th><th className="num">{t('failures')}</th><th className="num">{t('mtbf')}</th><th className="num">{t('mttr')}</th><th className="num">{t('downtime').replace('(min)', '(h)')}</th><th className="num">{t('availability')}</th><th className="num">{t('oee')}</th><th className="num">A · P · Q</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.q.id}><td className="strong">{r.q.code} · {r.q.name}</td><td className="num">{r.n}</td><td className="num">{r.mtbf == null ? '—' : r1(r.mtbf)}</td><td className="num">{r.mttr == null ? '—' : r1(r.mttr)}</td><td className="num">{r1(r.down)}</td>
            <td className={'num ' + (r.avail != null && r.avail < 0.95 ? 'txt-red strong' : '')}>{pct(r.avail)}</td><td className="num strong">{r.oe ? pct(r.oe.OEE) : '—'}</td><td className="num muted small">{r.oe ? `${pct(r.oe.A)} · ${pct(r.oe.P)} · ${pct(r.oe.Q)}` : ''}</td></tr>)}</tbody>
        </table></div>}
        <p className="hint">{t('kpi_note')}</p>
      </div>
      <CrudTable key={'oee' + rk} table="erp_oee_records" module="maintenance" title={t('oee_records')} fields={oeeFields} order="date" newLabel={t('new_oee')} onChanged={() => setRk((x) => x + 1)} />
    </>
  );
}
