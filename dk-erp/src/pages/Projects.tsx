import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Modal, Badge, toneFor, DemoTag, Empty, Tabs } from '../ui';
import { CrudTable, Field, RecordForm, cleanPayload, useRefLabel } from '../crud';
import { Attachments } from '../files';
import { fmtDate, fmtMoney } from '../i18n';
import { WODetail } from './Maintenance';
import { TaskDetail } from './Tasks';

export function projectFields(t: (k: string) => string): Field[] {
  return [
    { key: 'code', label: t('code'), list: true, hint: '↺ PRJ2026-0001' },
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'project_status', required: true, def: 'planning', list: true },
    { key: 'manager_member_id', label: t('manager'), type: 'ref', ref: 'member', list: true },
    { key: 'start_date', label: t('start'), type: 'date' },
    { key: 'due_date', label: t('due'), type: 'date', list: true },
    { key: 'progress', label: t('progress'), type: 'number', def: 0, list: true, num: true, render: (r) => <span className="prog"><span className="prog-bar"><span style={{ width: (r.progress || 0) + '%' }} /></span>{r.progress || 0}%</span> },
    { key: 'budget', label: t('budget') + ' (€)', type: 'money' },
    { key: 'budget_hours', label: t('budget_hours'), type: 'number' },
    { key: 'hourly_rate', label: t('hourly_rate'), type: 'money' },
    { key: 'portal_visible', label: t('portal_visible'), type: 'bool', def: true },
    { key: 'description', label: t('description'), type: 'textarea' },
  ];
}

export default function Projects() {
  const { t, reloadRefs } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [rk, setRk] = useState(0);
  return (
    <div className="page">
      <div className="page-head"><h1>{t('projects')}</h1></div>
      <CrudTable key={rk} table="erp_projects" module="engineering" fields={projectFields(t)} filterKey="status" newLabel={t('new_project')} onChanged={reloadRefs} onOpen={(r) => setOpen(r.id)} />
      {open && <ProjectDetail id={open} onClose={() => { setOpen(null); setRk((x) => x + 1); }} />}
    </div>
  );
}

function ProjectDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, e, lang, company, me, perms, toast, reloadRefs } = useApp();
  const refLabel = useRefLabel();
  const [p, setP] = useState<any>(null);
  const [tab, setTab] = useState('info');
  const [logs, setLogs] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [wos, setWos] = useState<any[]>([]);
  const [edit, setEdit] = useState(false);
  const [log, setLog] = useState<any>(null);
  const [openWo, setOpenWo] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<any>(null);
  const fail = (err: any) => toast(errMsg(err) === 'PERM' ? t('perm_denied') : errMsg(err), 'err');
  const load = async () => {
    const [a, b, c, d] = await Promise.all([
      sb.from('erp_projects').select('*').eq('id', id).single(),
      sb.from('erp_time_logs').select('*').eq('project_id', id).order('date', { ascending: false }),
      sb.from('erp_tasks').select('*').eq('project_id', id).order('due_date'),
      sb.from('erp_work_orders').select('id,number,title,status,kind,reported_at').eq('project_id', id).order('reported_at', { ascending: false }),
    ]);
    if (a.error) { fail(a.error); return; }
    setP(a.data); setLogs(b.data || []); setTasks(c.data || []); setWos(d.data || []);
  };
  useEffect(() => { load(); }, [id]);
  if (!p) return <Modal title="…" onClose={onClose}><Empty text={t('loading')} /></Modal>;
  const hours = logs.reduce((s, l) => s + l.minutes, 0) / 60;
  const cost = p.hourly_rate ? hours * Number(p.hourly_rate) : null;
  const save = async (v: any) => {
    const { error } = await sb.from('erp_projects').update(cleanPayload(projectFields(t), v)).eq('id', p.id);
    if (error) { fail(error); return; }
    toast(t('saved')); setEdit(false); load(); reloadRefs();
  };
  const addLog = async () => {
    const { error } = await sb.from('erp_time_logs').insert({ company_id: company.id, project_id: p.id, member_id: log.member_id || me.id, date: log.date, minutes: Math.round(Number(log.hours) * 60), billable: log.billable !== false, note: log.note || null });
    if (error) { fail(error); return; }
    setLog(null); load();
  };
  const delLog = async (l: any) => {
    if (!confirm(t('confirm_del'))) return;
    const { error } = await sb.from('erp_time_logs').delete().eq('id', l.id);
    if (error) { fail(error); return; }
    load();
  };
  const newTask = async () => {
    const title = prompt(t('title'));
    if (!title?.trim()) return;
    const { error } = await sb.from('erp_tasks').insert({ company_id: company.id, title: title.trim(), project_id: p.id, client_id: p.client_id, assignee_member_id: me.id });
    if (error) { fail(error); return; }
    load();
  };
  return (
    <Modal title={p.code + ' · ' + p.name} onClose={onClose} wide>
      <div className="doc-status"><Badge tone={toneFor(p.status)}>{e('project_status', p.status)}</Badge><DemoTag row={p} /><span className="prog"><span className="prog-bar"><span style={{ width: p.progress + '%' }} /></span>{p.progress}%</span><span className="spacer" />
        {can(perms, 'engineering', 'edit') && <button className="btn sm ghost" onClick={() => setEdit(true)}><Pencil size={14} aria-hidden="true" /> {t('edit')}</button>}</div>
      <div className="kpis">
        <div className="kpi static"><span className="kpi-v sm">{Math.round(hours * 10) / 10} h</span><span className="kpi-l">{t('hours_used')}{p.budget_hours ? ' / ' + p.budget_hours + ' h' : ''}</span></div>
        {cost != null && <div className={'kpi static' + (p.budget && cost > Number(p.budget) ? ' warn' : '')}><span className="kpi-v sm">{fmtMoney(lang, cost)}</span><span className="kpi-l">{t('labor_cost')}{p.budget ? ' / ' + fmtMoney(lang, p.budget) : ''}</span></div>}
        <div className="kpi static"><span className="kpi-v sm">{tasks.filter((x) => x.status !== 'done' && x.status !== 'cancelled').length}</span><span className="kpi-l">{t('k_tasks')}</span></div>
        <div className="kpi static"><span className="kpi-v sm">{wos.filter((x) => !['done', 'cancelled'].includes(x.status)).length}</span><span className="kpi-l">{t('k_open_wo')}</span></div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'info', label: t('details') }, { id: 'hours', label: t('time_logged') }, { id: 'tasks', label: t('m_tasks') }, { id: 'wo', label: t('work_orders') }, { id: 'files', label: t('attachments') }]} />
      {tab === 'info' && <dl className="dl">
        <dt>{t('client')}</dt><dd>{refLabel('client', p.client_id)}</dd>
        <dt>{t('manager')}</dt><dd>{refLabel('member', p.manager_member_id)}</dd>
        <dt>{t('start')} / {t('due')}</dt><dd>{fmtDate(lang, p.start_date)} → {fmtDate(lang, p.due_date)}</dd>
        <dt>{t('budget')}</dt><dd>{fmtMoney(lang, p.budget)}</dd>
        {p.description && <><dt>{t('description')}</dt><dd className="prewrap">{p.description}</dd></>}
      </dl>}
      {tab === 'hours' && <>
        {logs.length === 0 ? <p className="muted small">{t('empty')}</p> : <table className="tbl"><tbody>{logs.map((l) => <tr key={l.id}><td>{fmtDate(lang, l.date)}</td><td>{refLabel('member', l.member_id)}</td><td className="num">{Math.round(l.minutes / 6) / 10} h</td><td>{l.billable ? t('billable') : ''}</td><td className="muted">{l.note}</td><td className="act">{(l.member_id === me.id || can(perms, 'engineering', 'delete')) && <button className="icon-btn danger" aria-label={t('del')} onClick={() => delLog(l)}><Trash2 size={16} /></button>}</td></tr>)}</tbody></table>}
        {log ? <div className="inline-form">
          <input aria-label={t('date')} type="date" value={log.date} onChange={(ev) => setLog({ ...log, date: ev.target.value })} />
          <input aria-label={t('hours')} type="number" step="0.25" min="0.25" className="num" value={log.hours} onChange={(ev) => setLog({ ...log, hours: ev.target.value })} />
          <label className="check"><input type="checkbox" checked={log.billable !== false} onChange={(ev) => setLog({ ...log, billable: ev.target.checked })} /> {t('billable')}</label>
          <input aria-label={t('notes')} placeholder={t('notes')} value={log.note || ''} onChange={(ev) => setLog({ ...log, note: ev.target.value })} />
          <button className="btn primary sm" disabled={!(Number(log.hours) > 0)} onClick={addLog}>{t('save')}</button><button className="btn ghost sm" onClick={() => setLog(null)}>{t('cancel')}</button>
        </div> : <button className="btn ghost sm" onClick={() => setLog({ date: new Date().toISOString().slice(0, 10), hours: 1 })}><Plus size={14} aria-hidden="true" /> {t('log_time')}</button>}
      </>}
      {tab === 'tasks' && <>
        {tasks.length === 0 ? <p className="muted small">{t('empty')}</p> : <ul className="events">{tasks.map((x) => <li key={x.id} className="click" onClick={() => setOpenTask(x)}><Badge tone={toneFor(x.status)}>{e('task_status', x.status)}</Badge><span className="grow"><span className="strong">{x.title}</span><br /><span className="muted small">{refLabel('member', x.assignee_member_id)} · {fmtDate(lang, x.due_date)}</span></span></li>)}</ul>}
        {can(perms, 'tasks', 'create') && <button className="btn ghost sm" onClick={newTask}><Plus size={14} aria-hidden="true" /> {t('new')}</button>}
      </>}
      {tab === 'wo' && (wos.length === 0 ? <p className="muted small">{t('empty')}</p> : <ul className="events">{wos.map((w) => <li key={w.id} className="click" onClick={() => setOpenWo(w.id)}><Badge tone={toneFor(w.status)}>{e('wo_status', w.status)}</Badge><span className="grow"><span className="strong">{w.number} · {w.title}</span><br /><span className="muted small">{e('wo_kind', w.kind)} · {fmtDate(lang, w.reported_at)}</span></span></li>)}</ul>)}
      {tab === 'files' && <Attachments module="engineering" entity="project" entityId={p.id} />}
      {edit && <Modal title={t('edit')} onClose={() => setEdit(false)} wide><RecordForm fields={projectFields(t)} initial={p} onSubmit={save} onCancel={() => setEdit(false)} /></Modal>}
      {openWo && <WODetail id={openWo} onClose={() => { setOpenWo(null); load(); }} />}
      {openTask && <TaskDetail task={openTask} onClose={() => { setOpenTask(null); load(); }} onChanged={load} />}
    </Modal>
  );
}
