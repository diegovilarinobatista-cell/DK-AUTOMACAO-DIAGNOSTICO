import React, { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Tabs, Empty, Badge, toneFor, DemoTag, downloadCSV, Modal } from '../ui';
import { CrudTable, Field, useRefLabel } from '../crud';
import { Attachments } from '../files';
import { fmtDate, fmtDateTime } from '../i18n';

export const hoursOf = (r: any) => (r.clock_out ? Math.max(0, (new Date(r.clock_out).getTime() - new Date(r.clock_in).getTime()) / 36e5 - (r.break_minutes || 0) / 60) : null);
export const fmtH = (h: number | null) => (h == null ? '—' : `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`);

export default function HR() {
  const { t, perms } = useApp();
  const [tab, setTab] = useState('records');
  const [open, setOpen] = useState<any>(null);
  const recFields: Field[] = [
    { key: 'member_id', label: t('person'), type: 'ref', ref: 'member', required: true, list: true },
    { key: 'job_title', label: t('job_title'), list: true },
    { key: 'department_id', label: t('department'), type: 'ref', ref: 'department', list: true },
    { key: 'contract_type', label: t('contract_type'), type: 'select', group: 'contract_type', required: true, def: 'indefinite', list: true },
    { key: 'start_date', label: t('start'), type: 'date', list: true },
    { key: 'end_date', label: t('end'), type: 'date' },
    { key: 'weekly_hours', label: t('weekly_hours'), type: 'number', def: 40, list: true, num: true },
    { key: 'vacation_days', label: t('vacation_days'), type: 'number', def: 22, num: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_hr')}</h1></div>
      <p className="hint-bar">{t('hr_legal')}</p>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'records', label: t('hr_records') }, { id: 'time', label: t('timesheet') }, { id: 'leave', label: t('leave') }]} />
      {tab === 'records' && <CrudTable key="r" table="erp_hr_records" module="hr" fields={recFields} onOpen={(r) => setOpen(r)} />}
      {tab === 'time' && <Timesheet />}
      {tab === 'leave' && <LeaveList all />}
      {open && <RecordFiles row={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function RecordFiles({ row, onClose }: { row: any; onClose: () => void }) {
  const { t, e, lang } = useApp();
  const refLabel = useRefLabel();
  return (
    <Modal title={refLabel('member', row.member_id)} onClose={onClose}>
      <dl className="dl">
        <dt>{t('job_title')}</dt><dd>{row.job_title || '—'}</dd>
        <dt>{t('department')}</dt><dd>{refLabel('department', row.department_id)}</dd>
        <dt>{t('contract_type')}</dt><dd>{e('contract_type', row.contract_type)}</dd>
        <dt>{t('start')}</dt><dd>{fmtDate(lang, row.start_date)}</dd>
        <dt>{t('weekly_hours')}</dt><dd>{row.weekly_hours}</dd>
        <dt>{t('vacation_days')}</dt><dd>{row.vacation_days}</dd>
      </dl>
      <Attachments module="hr" entity="hr_record" entityId={row.id} />
    </Modal>
  );
}

function Timesheet() {
  const { t, lang, company, members, perms, toast } = useApp();
  const refLabel = useRefLabel();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [who, setWho] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [rk, setRk] = useState(0);
  useEffect(() => {
    (async () => {
      const start = month + '-01T00:00:00';
      const end = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1).toISOString();
      let q = sb.from('erp_time_entries').select('*').eq('company_id', company.id).gte('clock_in', new Date(start).toISOString()).lt('clock_in', end).order('clock_in', { ascending: false }).limit(5000);
      if (who) q = q.eq('member_id', who);
      const { data, error } = await q;
      if (error) toast(errMsg(error), 'err');
      setRows(data || []);
    })();
  }, [month, who, rk]);
  const totals = useMemo(() => {
    const m: Record<string, number> = {};
    (rows || []).forEach((r) => { const h = hoursOf(r); if (h != null) m[r.member_id] = (m[r.member_id] || 0) + h; });
    return m;
  }, [rows]);
  const fields: Field[] = [
    { key: 'member_id', label: t('person'), type: 'ref', ref: 'member', required: true, list: true },
    { key: 'clock_in', label: t('clock_in'), type: 'datetime', required: true, list: true },
    { key: 'clock_out', label: t('clock_out'), type: 'datetime', list: true },
    { key: 'break_minutes', label: t('break_min'), type: 'number', def: 0, list: true, num: true },
    { key: 'hours', label: t('hours'), ro: true, list: true, num: true, render: (r) => fmtH(hoursOf(r)) },
    { key: 'notes', label: t('notes'), full: true },
  ];
  const exportCsv = () => downloadCSV('registro-jornada-' + month, rows || [], [
    { key: 'member_id', label: t('person'), fmt: (r) => refLabel('member', r.member_id) },
    { key: 'clock_in', label: t('clock_in'), fmt: (r) => fmtDateTime(lang, r.clock_in) },
    { key: 'clock_out', label: t('clock_out'), fmt: (r) => fmtDateTime(lang, r.clock_out) },
    { key: 'break_minutes', label: t('break_min') },
    { key: 'hours', label: t('hours'), fmt: (r) => (hoursOf(r) ?? '').toString().replace('.', ',') },
  ]);
  return (
    <>
      <div className="card">
        <div className="toolbar">
          <label htmlFor="ts_m" className="sr">{t('date')}</label><input id="ts_m" type="month" value={month} onChange={(ev) => setMonth(ev.target.value)} />
          <label htmlFor="ts_w" className="sr">{t('person')}</label>
          <select id="ts_w" value={who} onChange={(ev) => setWho(ev.target.value)}><option value="">{t('person')}: {t('all')}</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select>
          <div className="spacer" />
          {can(perms, 'hr', 'export') && <button className="btn ghost" onClick={exportCsv}>{t('export')}</button>}
        </div>
        {Object.keys(totals).length > 0 && <table className="tbl"><thead><tr><th>{t('person')}</th><th className="num">{t('hours')}</th></tr></thead>
          <tbody>{Object.entries(totals).map(([id, h]) => <tr key={id}><td>{refLabel('member', id)}</td><td className="num strong">{fmtH(h)}</td></tr>)}</tbody></table>}
        <p className="hint">{t('time_note')}</p>
      </div>
      <CrudTable key={month + who + rk} table="erp_time_entries" module="hr" fields={fields} order="clock_in" onChanged={() => setRk((x) => x + 1)}
        extraFilter={(q) => { let x = q.gte('clock_in', new Date(month + '-01T00:00:00').toISOString()).lt('clock_in', new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1).toISOString()); if (who) x = x.eq('member_id', who); return x; }} />
    </>
  );
}

export function LeaveList({ all }: { all?: boolean }) {
  const { t, e, lang, company, me, perms, toast, members } = useApp();
  const refLabel = useRefLabel();
  const [rows, setRows] = useState<any[] | null>(null);
  const [form, setForm] = useState<any>(null);
  const load = async () => {
    let q = sb.from('erp_leave_requests').select('*').eq('company_id', company.id).order('start_date', { ascending: false }).limit(1000);
    if (!all) q = q.eq('member_id', me.id);
    const { data } = await q; setRows(data || []);
  };
  useEffect(() => { load(); }, []);
  const fail = (err: any) => toast(errMsg(err) === 'PERM' ? t('perm_denied') : errMsg(err), 'err');
  const setStatus = async (r: any, status: string) => {
    const { error } = await sb.from('erp_leave_requests').update({ status }).eq('id', r.id);
    if (error) { fail(error); return; }
    toast(t('saved')); load();
  };
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const { error } = await sb.from('erp_leave_requests').insert({ company_id: company.id, member_id: form.member_id || me.id, kind: form.kind, start_date: form.start_date, end_date: form.end_date, reason: form.reason || null });
    if (error) { fail(error); return; }
    toast(t('saved')); setForm(null); load();
  };
  const approver = can(perms, 'hr', 'approve');
  return (
    <div className="card">
      <div className="toolbar"><div className="spacer" /><button className="btn primary" onClick={() => setForm({ kind: 'vacation', member_id: me.id })}>{t('request_leave')}</button></div>
      {rows === null ? <Empty text={t('loading')} /> : rows.length === 0 ? <Empty /> : (
        <div className="table-wrap"><table className="tbl">
          <thead><tr>{all && <th>{t('person')}</th>}<th>{t('kind')}</th><th>{t('start')}</th><th>{t('end')}</th><th className="num">{t('days')}</th><th>{t('status')}</th><th className="act"><span className="sr">{t('actions')}</span></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}>
            {all && <td className="strong">{refLabel('member', r.member_id)} <DemoTag row={r} /></td>}
            <td>{e('leave_kind', r.kind)}{!all && <DemoTag row={r} />}{r.reason && <><br /><span className="muted small">{r.reason}</span></>}</td>
            <td>{fmtDate(lang, r.start_date)}</td><td>{fmtDate(lang, r.end_date)}</td><td className="num">{r.days}</td>
            <td><Badge tone={toneFor(r.status)}>{e('leave_status', r.status)}</Badge></td>
            <td className="act">
              {r.status === 'pending' && approver && <><button className="btn sm" onClick={() => setStatus(r, 'approved')}><Check size={14} aria-hidden="true" /> {t('approve')}</button> <button className="btn sm ghost danger" onClick={() => setStatus(r, 'rejected')}><X size={14} aria-hidden="true" /> {t('reject')}</button></>}
              {r.status === 'pending' && r.member_id === me.id && !approver && <button className="btn sm ghost" onClick={() => setStatus(r, 'cancelled')}>{t('cancel')}</button>}
            </td>
          </tr>)}</tbody>
        </table></div>)}
      {form && (
        <Modal title={t('request_leave')} onClose={() => setForm(null)}>
          <form className="form" onSubmit={submit}>
            <div className="grid-form">
              {all && can(perms, 'hr', 'create') && <div className="field full"><label htmlFor="lv_m">{t('person')}</label><select id="lv_m" value={form.member_id} onChange={(ev) => setForm({ ...form, member_id: ev.target.value })}>{members.filter((m) => m.status === 'active').map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></div>}
              <div className="field"><label htmlFor="lv_k">{t('kind')}</label><select id="lv_k" value={form.kind} onChange={(ev) => setForm({ ...form, kind: ev.target.value })}>{['vacation', 'personal', 'sick', 'other'].map((k) => <option key={k} value={k}>{e('leave_kind', k)}</option>)}</select></div>
              <div className="field" />
              <div className="field"><label htmlFor="lv_s">{t('start')}<span className="req"> *</span></label><input id="lv_s" type="date" required value={form.start_date || ''} onChange={(ev) => setForm({ ...form, start_date: ev.target.value })} /></div>
              <div className="field"><label htmlFor="lv_e">{t('end')}<span className="req"> *</span></label><input id="lv_e" type="date" required min={form.start_date} value={form.end_date || ''} onChange={(ev) => setForm({ ...form, end_date: ev.target.value })} /></div>
              <div className="field full"><label htmlFor="lv_r">{t('reason')}</label><input id="lv_r" value={form.reason || ''} onChange={(ev) => setForm({ ...form, reason: ev.target.value })} /></div>
            </div>
            <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setForm(null)}>{t('cancel')}</button><button className="btn primary">{t('save')}</button></div>
          </form>
        </Modal>)}
    </div>
  );
}
