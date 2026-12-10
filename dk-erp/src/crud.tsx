import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Download, Search } from 'lucide-react';
import { sb, can, errMsg } from './supabase';
import { useApp, Modal, Badge, toneFor, DemoTag, Empty, downloadCSV } from './ui';
import { enumOptions, deptName, fmtDate, fmtDateTime, fmtMoney } from './i18n';

export type Field = {
  key: string; label: string;
  type?: 'text' | 'email' | 'tel' | 'url' | 'date' | 'datetime' | 'number' | 'money' | 'textarea' | 'select' | 'ref' | 'bool' | 'keywords' | 'lines';
  group?: string; ref?: 'department' | 'member' | 'client' | 'supplier' | 'item' | 'account' | 'campaign' | 'opp' | 'equipment' | 'project' | 'branch';
  required?: boolean; list?: boolean; full?: boolean; hint?: string; def?: any; ro?: boolean; render?: (row: any) => React.ReactNode; num?: boolean;
};

export function useRefLabel() {
  const { depts, members, clients, suppliers, items, accounts, campaigns, opps, equipment, projects, branches, lang } = useApp();
  return (ref: string | undefined, id: any) => {
    if (ref === 'branch') return branches.find((x) => x.id === id)?.name || '—';
    if (ref === 'equipment') { const x = equipment.find((y) => y.id === id); return x ? x.code + ' · ' + x.name : '—'; }
    if (ref === 'project') { const x = projects.find((y) => y.id === id); return x ? x.code + ' · ' + x.name : '—'; }
    if (ref === 'item') { const i = items.find((x) => x.id === id); return i ? (i.sku ? i.sku + ' · ' : '') + i.name : '—'; }
    if (ref === 'account') return accounts.find((x) => x.id === id)?.name || '—';
    if (ref === 'campaign') return campaigns.find((x) => x.id === id)?.name || '—';
    if (ref === 'opp') return opps.find((x) => x.id === id)?.title || '—';
    if (!id) return '—';
    if (ref === 'department') return deptName(lang, depts.find((d) => d.id === id));
    if (ref === 'member') return members.find((m) => m.id === id)?.full_name || '—';
    if (ref === 'client') return clients.find((c) => c.id === id)?.name || '—';
    if (ref === 'supplier') return suppliers.find((c) => c.id === id)?.name || '—';
    return String(id);
  };
}

export function CellValue({ f, row }: { f: Field; row: any }) {
  const { lang, e } = useApp();
  const refLabel = useRefLabel();
  const v = row[f.key];
  if (f.render) return <>{f.render(row)}</>;
  switch (f.type) {
    case 'select': return <Badge tone={toneFor(v)}>{e(f.group!, v)}</Badge>;
    case 'ref': return <>{refLabel(f.ref, v)}</>;
    case 'date': return <>{fmtDate(lang, v)}</>;
    case 'datetime': return <>{fmtDateTime(lang, v)}</>;
    case 'money': return <>{fmtMoney(lang, v, row.currency || 'EUR')}</>;
    case 'bool': return <>{v ? '✓' : '—'}</>;
    case 'keywords': return <span className="muted">{(v || []).join(', ')}</span>;
    case 'lines': return <span className="muted">{(v || []).length}</span>;
    case 'url': return v ? <a href={/^https?:/.test(v) ? v : '#'} target="_blank" rel="noopener">{v}</a> : <>—</>;
    default: return <>{v ?? '—'}</>;
  }
}

export function FieldInput({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  const { lang, depts, members, clients, suppliers, items, accounts, campaigns, opps, equipment, projects, branches } = useApp();
  const id = 'f_' + f.key;
  let input: React.ReactNode;
  const common = { id, required: f.required };
  switch (f.type) {
    case 'lines': input = <textarea {...common} rows={5} value={Array.isArray(value) ? value.join('\n') : value ?? ''} onChange={(ev) => onChange(ev.target.value)} />; break;
    case 'textarea': input = <textarea {...common} rows={4} value={value ?? ''} onChange={(ev) => onChange(ev.target.value)} />; break;
    case 'select': input = <select {...common} value={value ?? ''} onChange={(ev) => onChange(ev.target.value || null)}>{!f.required && <option value="">—</option>}{enumOptions(lang, f.group!).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>; break;
    case 'ref': {
      const opts = f.ref === 'department' ? depts.map((d) => ({ value: d.id, label: d.code + ' · ' + deptName(lang, d) }))
        : f.ref === 'member' ? members.filter((m) => m.status === 'active').map((m) => ({ value: m.id, label: m.full_name }))
        : f.ref === 'client' ? clients.map((c) => ({ value: c.id, label: c.name }))
        : f.ref === 'item' ? items.filter((x) => x.active !== false).map((x) => ({ value: x.id, label: (x.sku ? x.sku + ' · ' : '') + x.name }))
        : f.ref === 'account' ? accounts.filter((x) => x.active !== false).map((x) => ({ value: x.id, label: x.name }))
        : f.ref === 'campaign' ? campaigns.map((x) => ({ value: x.id, label: x.name }))
        : f.ref === 'opp' ? opps.map((x) => ({ value: x.id, label: x.title }))
        : f.ref === 'equipment' ? equipment.filter((x) => x.status !== 'retired').map((x) => ({ value: x.id, label: x.code + ' · ' + x.name }))
        : f.ref === 'project' ? projects.map((x) => ({ value: x.id, label: x.code + ' · ' + x.name }))
        : f.ref === 'branch' ? branches.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))
        : suppliers.map((c) => ({ value: c.id, label: c.name }));
      input = <select {...common} value={value ?? ''} onChange={(ev) => onChange(ev.target.value || null)}><option value="">—</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>; break;
    }
    case 'bool': input = <label className="check"><input id={id} type="checkbox" checked={!!value} onChange={(ev) => onChange(ev.target.checked)} /> {f.label}</label>; break;
    case 'keywords': input = <input {...common} value={Array.isArray(value) ? value.join(', ') : value ?? ''} onChange={(ev) => onChange(ev.target.value)} />; break;
    case 'datetime': input = <input {...common} type="datetime-local" value={value ? toLocalInput(value) : ''} onChange={(ev) => onChange(ev.target.value ? new Date(ev.target.value).toISOString() : null)} />; break;
    case 'money': case 'number': input = <input {...common} type="number" step={f.type === 'money' ? '0.01' : 'any'} value={value ?? ''} onChange={(ev) => onChange(ev.target.value === '' ? null : Number(ev.target.value))} />; break;
    default: input = <input {...common} type={f.type || 'text'} value={value ?? ''} onChange={(ev) => onChange(ev.target.value)} />;
  }
  return (
    <div className={'field' + (f.full || f.type === 'textarea' || f.type === 'lines' ? ' full' : '')}>
      {f.type !== 'bool' && <label htmlFor={id}>{f.label}{f.required && <span className="req"> *</span>}</label>}
      {input}
      {f.hint && <div className="hint">{f.hint}</div>}
    </div>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function RecordForm({ fields, initial, onSubmit, onCancel, busy }: { fields: Field[]; initial: any; onSubmit: (v: any) => void; onCancel: () => void; busy?: boolean }) {
  const { t } = useApp();
  const [v, setV] = useState<any>(() => { const o: any = { ...initial }; fields.forEach((f) => { if (o[f.key] === undefined && f.def !== undefined) o[f.key] = f.def; }); return o; });
  return (
    <form className="form" onSubmit={(ev) => { ev.preventDefault(); onSubmit(v); }}>
      <div className="grid-form">{fields.filter((f) => !f.ro).map((f) => <FieldInput key={f.key} f={f} value={v[f.key]} onChange={(x) => setV((o: any) => ({ ...o, [f.key]: x }))} />)}</div>
      <div className="form-actions"><button type="button" className="btn ghost" onClick={onCancel}>{t('cancel')}</button><button className="btn primary" disabled={busy}>{t('save')}</button></div>
    </form>
  );
}

export function cleanPayload(fields: Field[], v: any) {
  const out: any = {};
  fields.filter((f) => !f.ro).forEach((f) => {
    let x = v[f.key];
    if (f.type === 'keywords' && typeof x === 'string') x = x.split(',').map((s: string) => s.trim().toLowerCase()).filter(Boolean);
    if (f.type === 'lines') x = (Array.isArray(x) ? x : String(x ?? '').split('\n')).map((s: string) => s.trim()).filter(Boolean);
    if (x === '') x = null;
    out[f.key] = x;
  });
  return out;
}

export const BRANCH_TABLES = new Set(['erp_members', 'erp_equipment', 'erp_work_orders', 'erp_tasks', 'erp_invoices', 'erp_items', 'erp_projects', 'erp_events', 'erp_inbox', 'erp_purchase_orders', 'erp_fin_accounts', 'erp_quotes']);

export function CrudTable({ table, module, title, fields, order = 'created_at', asc = false, filterKey, onOpen, newLabel, extraFilter, reloadKey, onChanged, fixed, onNew, noEdit, rowsHook, select = '*' }: {
  table: string; module: string; title?: string; fields: Field[]; order?: string; asc?: boolean; filterKey?: string;
  onOpen?: (row: any) => void; newLabel?: string; extraFilter?: (q: any) => any; reloadKey?: any; onChanged?: () => void; fixed?: Record<string, any>;
  onNew?: () => void; noEdit?: boolean; rowsHook?: (rows: any[]) => void; select?: string;
}) {
  const { t, company, perms, toast, e, lang, branch, branches } = useApp();
  const withBranch = BRANCH_TABLES.has(table) && branches.length > 0;
  if (withBranch && !fields.some((f) => f.key === 'branch_id')) fields = [...fields, { key: 'branch_id', label: t('branch'), type: 'ref', ref: 'branch', list: !branch, def: branch || undefined }];
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState('');
  const [fv, setFv] = useState('');
  const [editing, setEditing] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const refLabel = useRefLabel();
  const listFields = fields.filter((f) => f.list);
  const filterField = fields.find((f) => f.key === filterKey);

  const load = async () => {
    let query = sb.from(table).select(select).eq('company_id', company.id).order(order, { ascending: asc }).limit(1000);
    if (extraFilter) query = extraFilter(query);
    if (branch && BRANCH_TABLES.has(table)) query = query.eq('branch_id', branch);
    const { data, error } = await query;
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); setRows([]); return; }
    setRows(data || []); rowsHook?.(data || []);
  };
  useEffect(() => { load(); }, [table, company.id, reloadKey]);

  const shown = useMemo(() => (rows || []).filter((r) => {
    if (fv && filterKey && r[filterKey] !== fv) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return fields.some((f) => { const v = f.type === 'ref' ? refLabel(f.ref, r[f.key]) : r[f.key]; return v != null && String(v).toLowerCase().includes(s); });
  }), [rows, q, fv]);

  const save = async (v: any) => {
    setBusy(true);
    const payload = cleanPayload(fields, v);
    const res = v.id ? await sb.from(table).update(payload).eq('id', v.id) : await sb.from(table).insert({ ...payload, ...(fixed || {}), company_id: company.id });
    setBusy(false);
    if (res.error) { toast(errMsg(res.error) === 'PERM' ? t('perm_denied') : errMsg(res.error), 'err'); return; }
    toast(t('saved')); setEditing(null); await load(); onChanged?.();
  };
  const remove = async (r: any) => {
    if (!confirm(t('confirm_del'))) return;
    const { error } = await sb.from(table).delete().eq('id', r.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('deleted')); await load(); onChanged?.();
  };
  const exportCsv = () => downloadCSV(table.replace('erp_', ''), shown, listFields.map((f) => ({ key: f.key, label: f.label, fmt: (r: any) => f.type === 'select' ? e(f.group!, r[f.key]) : f.type === 'ref' ? refLabel(f.ref, r[f.key]) : f.type === 'keywords' ? (r[f.key] || []).join(', ') : r[f.key] ?? '' })));

  return (
    <div className="card">
      <div className="toolbar">
        {title && <h2 className="card-title">{title}</h2>}
        <div className="search"><Search size={16} aria-hidden="true" /><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(ev) => setQ(ev.target.value)} /></div>
        {filterField && <select aria-label={filterField.label} value={fv} onChange={(ev) => setFv(ev.target.value)}><option value="">{filterField.label}: {t('all')}</option>{enumOptions(lang, filterField.group!).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
        <div className="spacer" />
        {can(perms, module, 'export') && <button className="btn ghost" onClick={exportCsv}><Download size={16} aria-hidden="true" /> {t('export')}</button>}
        {can(perms, module, 'create') && <button className="btn primary" onClick={() => (onNew ? onNew() : setEditing({}))}><Plus size={16} aria-hidden="true" /> {newLabel || t('new')}</button>}
      </div>
      {rows === null ? <Empty text={t('loading')} /> : shown.length === 0 ? <Empty /> : (
        <div className="table-wrap"><table className="tbl">
          <thead><tr>{listFields.map((f) => <th key={f.key} className={f.num || f.type === 'money' ? 'num' : ''}>{f.label}</th>)}<th className="act"><span className="sr">{t('actions')}</span></th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className={onOpen ? 'click' : ''} onClick={() => onOpen?.(r)}>
              {listFields.map((f, i) => <td key={f.key} className={f.num || f.type === 'money' ? 'num nowrap' : ''}>{i === 0 ? <span className="strong">{onOpen ? <a href="#" onClick={(ev) => { ev.preventDefault(); }}><CellValue f={f} row={r} /></a> : <CellValue f={f} row={r} />} <DemoTag row={r} /></span> : <CellValue f={f} row={r} />}</td>)}
              <td className="act" onClick={(ev) => ev.stopPropagation()}>
                {!noEdit && can(perms, module, 'edit') && <button className="icon-btn" aria-label={t('edit')} onClick={() => setEditing(r)}><Pencil size={16} /></button>}
                {can(perms, module, 'delete') && <button className="icon-btn danger" aria-label={t('del')} onClick={() => remove(r)}><Trash2 size={16} /></button>}
              </td>
            </tr>))}</tbody>
        </table></div>
      )}
      {editing && <Modal title={(editing.id ? t('edit') : newLabel || t('new')) + (title ? ' · ' + title : '')} onClose={() => setEditing(null)} wide>
        <RecordForm fields={fields} initial={editing} busy={busy} onSubmit={save} onCancel={() => setEditing(null)} />
      </Modal>}
    </div>
  );
}
