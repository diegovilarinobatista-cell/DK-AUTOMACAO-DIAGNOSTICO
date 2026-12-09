import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, List, Columns3, CheckCircle2, MessageSquare } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Modal, Badge, toneFor, DemoTag, Empty, Tabs } from '../ui';
import { RecordForm, Field, cleanPayload, useRefLabel } from '../crud';
import { enumOptions, deptName, fmtDate, fmtDateTime } from '../i18n';

const STATUSES = ['pending', 'in_progress', 'waiting_approval', 'waiting_third', 'done', 'cancelled'];
const today = () => new Date().toISOString().slice(0, 10);

export function taskFields(t: (k: string) => string): Field[] {
  return [
    { key: 'title', label: t('title'), required: true, full: true },
    { key: 'description', label: t('description'), type: 'textarea' },
    { key: 'department_id', label: t('department'), type: 'ref', ref: 'department' },
    { key: 'assignee_member_id', label: t('responsible'), type: 'ref', ref: 'member' },
    { key: 'priority', label: t('priority'), type: 'select', group: 'priority', required: true, def: 'medium' },
    { key: 'due_date', label: t('due'), type: 'date' },
    { key: 'status', label: t('status'), type: 'select', group: 'task_status', required: true, def: 'pending' },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client' },
    { key: 'requires_approval', label: t('requires_approval'), type: 'bool', def: false },
  ];
}

export default function Tasks() {
  const { t, e, lang, company, perms, me, depts, toast } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  const [view, setView] = useState<'list' | 'kanban'>(() => (localStorage.getItem('dk_erp_taskview') as any) || 'kanban');
  const [scope, setScope] = useState<'all' | 'mine'>(can(perms, 'tasks', 'view') ? 'all' : 'mine');
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<any>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const refLabel = useRefLabel();

  const load = async () => {
    const { data, error } = await sb.from('erp_tasks').select('*').eq('company_id', company.id).order('created_at', { ascending: false }).limit(2000);
    if (error) { toast(errMsg(error), 'err'); setRows([]); return; }
    setRows(data || []);
  };
  useEffect(() => { load(); }, [company.id]);
  useEffect(() => { localStorage.setItem('dk_erp_taskview', view); }, [view]);

  const shown = useMemo(() => (rows || []).filter((r) => {
    if (scope === 'mine' && r.assignee_member_id !== me.id) return false;
    if (dept && r.department_id !== dept) return false;
    if (q && !(r.title + ' ' + (r.description || '')).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [rows, scope, dept, q]);

  const create = async (v: any) => {
    const { error } = await sb.from('erp_tasks').insert({ ...cleanPayload(taskFields(t), v), company_id: company.id });
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('saved')); setCreating(false); load();
  };
  const setStatus = async (id: string, status: string) => {
    const { error } = await sb.from('erp_tasks').update({ status }).eq('id', id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    load();
  };

  const Card = ({ r }: { r: any }) => {
    const late = r.due_date && r.due_date < today() && !['done', 'cancelled'].includes(r.status);
    return (
      <div className="kcard" draggable onDragStart={() => setDrag(r.id)} onDragEnd={() => setDrag(null)}>
        <button className="kcard-btn" onClick={() => setOpen(r)}>
          <span className="strong">{r.title}</span>
          <span className="kmeta">
            <Badge tone={toneFor(r.priority)}>{e('priority', r.priority)}</Badge>
            {r.due_date && <span className={late ? 'late small' : 'muted small'}>{fmtDate(lang, r.due_date)}</span>}
            {r.requires_approval && <span className="muted small">{r.approved_by ? '✓ ' + t('approved') : t('requires_approval')}</span>}
            <DemoTag row={r} />
          </span>
          <span className="muted small">{depts.find((d) => d.id === r.department_id)?.code || '—'} · {refLabel('member', r.assignee_member_id)}</span>
        </button>
      </div>
    );
  };

  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_tasks')}</h1></div>
      <div className="card">
        <div className="toolbar">
          <div className="seg" role="group">
            <button className={view === 'kanban' ? 'on' : ''} onClick={() => setView('kanban')}><Columns3 size={16} aria-hidden="true" /> {t('kanban')}</button>
            <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={16} aria-hidden="true" /> {t('list')}</button>
          </div>
          {can(perms, 'tasks', 'view') && <div className="seg" role="group">
            <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>{t('all')}</button>
            <button className={scope === 'mine' ? 'on' : ''} onClick={() => setScope('mine')}>{t('mine')}</button>
          </div>}
          <select aria-label={t('department')} value={dept} onChange={(ev) => setDept(ev.target.value)}><option value="">{t('department')}: {t('all')}</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.code} · {deptName(lang, d)}</option>)}</select>
          <div className="search"><Search size={16} aria-hidden="true" /><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(ev) => setQ(ev.target.value)} /></div>
          <div className="spacer" />
          {can(perms, 'tasks', 'create') && <button className="btn primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" /> {t('new')}</button>}
        </div>
        {rows === null ? <Empty text={t('loading')} /> : view === 'kanban' ? (
          <div className="kanban">{STATUSES.map((s) => {
            const col = shown.filter((r) => r.status === s);
            return (
              <div key={s} className={'kcol' + (drag ? ' droppable' : '')} onDragOver={(ev) => ev.preventDefault()} onDrop={() => { if (drag) { setStatus(drag, s); setDrag(null); } }}>
                <div className="kcol-head"><Badge tone={toneFor(s)}>{e('task_status', s)}</Badge><span className="muted small">{col.length}</span></div>
                {col.map((r) => <Card key={r.id} r={r} />)}
              </div>
            );
          })}</div>
        ) : shown.length === 0 ? <Empty /> : (
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>{t('title')}</th><th>{t('department')}</th><th>{t('responsible')}</th><th>{t('priority')}</th><th>{t('due')}</th><th>{t('status')}</th></tr></thead>
            <tbody>{shown.map((r) => {
              const late = r.due_date && r.due_date < today() && !['done', 'cancelled'].includes(r.status);
              return (
                <tr key={r.id} className="click" onClick={() => setOpen(r)}>
                  <td><span className="strong"><a href="#" onClick={(ev) => ev.preventDefault()}>{r.title}</a></span> <DemoTag row={r} /></td>
                  <td>{refLabel('department', r.department_id)}</td>
                  <td>{refLabel('member', r.assignee_member_id)}</td>
                  <td><Badge tone={toneFor(r.priority)}>{e('priority', r.priority)}</Badge></td>
                  <td className={late ? 'late' : ''}>{fmtDate(lang, r.due_date)}</td>
                  <td><Badge tone={toneFor(r.status)}>{e('task_status', r.status)}</Badge></td>
                </tr>);
            })}</tbody>
          </table></div>
        )}
      </div>
      {creating && <Modal title={t('new') + ' · ' + t('m_tasks')} onClose={() => setCreating(false)} wide><RecordForm fields={taskFields(t)} initial={{}} onSubmit={create} onCancel={() => setCreating(false)} /></Modal>}
      {open && <TaskDetail task={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}

export function TaskDetail({ task, onClose, onChanged }: { task: any; onClose: () => void; onChanged: () => void }) {
  const { t, e, lang, company, perms, me, members, toast } = useApp();
  const [row, setRow] = useState(task);
  const [tab, setTab] = useState('details');
  const [comments, setComments] = useState<any[]>([]);
  const [hist, setHist] = useState<any[] | null>(null);
  const [txt, setTxt] = useState('');
  const [editing, setEditing] = useState(false);
  const [src, setSrc] = useState<any>(null);
  const refLabel = useRefLabel();
  const isAssignee = row.assignee_member_id === me.id;
  const canEdit = can(perms, 'tasks', 'edit');
  const memberByUser = (uid: string) => members.find((m) => m.user_id === uid)?.full_name || '—';

  const reload = async () => {
    const { data } = await sb.from('erp_tasks').select('*').eq('id', row.id).single();
    if (data) setRow(data);
    const c = await sb.from('erp_task_comments').select('*').eq('task_id', row.id).order('created_at');
    setComments(c.data || []);
    if (row.source_inbox_id && can(perms, 'secretariat', 'view')) {
      const s = await sb.from('erp_inbox').select('subject,channel,from_name,created_at').eq('id', row.source_inbox_id).maybeSingle();
      setSrc(s.data);
    }
  };
  useEffect(() => { reload(); }, []);
  useEffect(() => {
    if (tab === 'history' && hist === null) sb.from('erp_audit_log').select('*').eq('table_name', 'erp_tasks').eq('row_id', row.id).order('at', { ascending: false }).limit(50).then(({ data }) => setHist(data || []));
  }, [tab]);

  const update = async (patch: any) => {
    const { error } = await sb.from('erp_tasks').update(patch).eq('id', row.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return false; }
    toast(t('saved')); await reload(); onChanged(); return true;
  };
  const addComment = async () => {
    if (!txt.trim()) return;
    const { error } = await sb.from('erp_task_comments').insert({ task_id: row.id, company_id: company.id, body: txt.trim() });
    if (error) { toast(errMsg(error), 'err'); return; }
    setTxt(''); reload();
  };
  const del = async () => {
    if (!confirm(t('confirm_del'))) return;
    const { error } = await sb.from('erp_tasks').delete().eq('id', row.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('deleted')); onChanged(); onClose();
  };

  return (
    <Modal title={row.title} onClose={onClose} wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'details', label: t('details') }, { id: 'comments', label: t('comments') + ` (${comments.length})` }, ...(can(perms, 'audit', 'view') ? [{ id: 'history', label: t('history') }] : [])]} />
      {tab === 'details' && (editing ? (
        <RecordForm fields={taskFields(t)} initial={row} onCancel={() => setEditing(false)} onSubmit={async (v) => { if (await update(cleanPayload(taskFields(t), v))) setEditing(false); }} />
      ) : (
        <div>
          <dl className="dl">
            <dt>{t('status')}</dt><dd>{(canEdit || isAssignee) ? <select aria-label={t('status')} value={row.status} onChange={(ev) => update({ status: ev.target.value })}>{enumOptions(lang, 'task_status').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : <Badge tone={toneFor(row.status)}>{e('task_status', row.status)}</Badge>}</dd>
            <dt>{t('priority')}</dt><dd><Badge tone={toneFor(row.priority)}>{e('priority', row.priority)}</Badge> <DemoTag row={row} /></dd>
            <dt>{t('department')}</dt><dd>{refLabel('department', row.department_id)}</dd>
            <dt>{t('responsible')}</dt><dd>{refLabel('member', row.assignee_member_id)}</dd>
            <dt>{t('due')}</dt><dd>{fmtDate(lang, row.due_date)}</dd>
            <dt>{t('client')}</dt><dd>{refLabel('client', row.client_id)}</dd>
            <dt>{t('requires_approval')}</dt><dd>{row.requires_approval ? (row.approved_by ? `✓ ${t('approved')} · ${memberByUser(row.approved_by)} · ${fmtDateTime(lang, row.approved_at)}` : t('yes')) : t('no')}</dd>
            <dt>{t('created')}</dt><dd>{fmtDateTime(lang, row.created_at)} · {memberByUser(row.created_by)}</dd>
            {src && <><dt>{t('from_request')}</dt><dd>{src.subject} · {e('channel', src.channel)}{src.from_name ? ' · ' + src.from_name : ''}</dd></>}
          </dl>
          {row.description && <p className="prewrap">{row.description}</p>}
          <div className="form-actions">
            {can(perms, 'tasks', 'delete') && <button className="btn ghost danger" onClick={del}>{t('del')}</button>}
            <div className="spacer" />
            {row.requires_approval && !row.approved_by && can(perms, 'tasks', 'approve') && <button className="btn" onClick={() => update({ approved_by: me.user_id, status: row.status === 'waiting_approval' ? 'done' : row.status })}><CheckCircle2 size={16} aria-hidden="true" /> {t('approve')}</button>}
            {canEdit && <button className="btn primary" onClick={() => setEditing(true)}>{t('edit')}</button>}
          </div>
        </div>
      ))}
      {tab === 'comments' && (
        <div>
          {comments.length === 0 ? <Empty /> : <ul className="comments">{comments.map((c) => <li key={c.id}><span className="strong">{memberByUser(c.author)}</span> <span className="muted small">{fmtDateTime(lang, c.created_at)}</span><p className="prewrap">{c.body}</p></li>)}</ul>}
          <div className="comment-box"><label htmlFor="cbox" className="sr">{t('add_comment')}</label><textarea id="cbox" rows={2} value={txt} onChange={(ev) => setTxt(ev.target.value)} /><button className="btn primary" onClick={addComment}><MessageSquare size={16} aria-hidden="true" /> {t('add_comment')}</button></div>
        </div>
      )}
      {tab === 'history' && (hist === null ? <Empty text={t('loading')} /> : hist.length === 0 ? <Empty /> : (
        <ul className="comments">{hist.map((h) => <li key={h.id}><span className="strong">{h.action}</span> · {memberByUser(h.actor)} <span className="muted small">{fmtDateTime(lang, h.at)}</span>{h.action === 'UPDATE' && <p className="muted small">{diff(h.old_data, h.new_data)}</p>}</li>)}</ul>
      ))}
    </Modal>
  );
}

function diff(a: any, b: any) {
  if (!a || !b) return '';
  return Object.keys(b).filter((k) => !['updated_at'].includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k}: ${a[k] ?? '—'} → ${b[k] ?? '—'}`).join(' · ');
}
