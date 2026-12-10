import React, { useEffect, useState } from 'react';
import { Plus, HardDrive } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Modal, Badge, DemoTag, Empty } from '../ui';
import { CrudTable, Field, useRefLabel } from '../crud';
import { Attachments } from '../files';
import { fmtDateTime } from '../i18n';

export default function Automation() {
  const { t } = useApp();
  const [open, setOpen] = useState<any>(null);
  const fields: Field[] = [
    { key: 'tag', label: t('tag'), list: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'device_kind', required: true, def: 'plc', list: true },
    { key: 'brand', label: t('brand'), list: true },
    { key: 'model', label: t('model'), list: true },
    { key: 'equipment_id', label: t('equipment_one'), type: 'ref', ref: 'equipment', list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client' },
    { key: 'firmware', label: t('firmware'), list: true },
    { key: 'ip_address', label: t('ip_address'), list: true },
    { key: 'software', label: t('software') },
    { key: 'location', label: t('location') },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_automation')}</h1></div>
      <CrudTable table="erp_devices" module="automation" title={t('devices')} fields={fields} filterKey="kind" order="tag" asc newLabel={t('new_device')} onOpen={(r) => setOpen(r)} />
      {open && <DeviceDetail d={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function DeviceDetail({ d, onClose }: { d: any; onClose: () => void }) {
  const { t, e, lang, company, perms, toast, members, userId } = useApp();
  const refLabel = useRefLabel();
  const [rows, setRows] = useState<any[] | null>(null);
  const [form, setForm] = useState<any>(null);
  const [sel, setSel] = useState<string | null>(null);
  const load = () => sb.from('erp_device_backups').select('*').eq('device_id', d.id).order('created_at', { ascending: false }).then(({ data }) => setRows(data || []));
  useEffect(() => { load(); }, [d.id]);
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const { data, error } = await sb.from('erp_device_backups').insert({ company_id: company.id, device_id: d.id, version: form.version, reason: form.reason || null, notes: form.notes || null }).select().single();
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    setForm(null); await load(); setSel(data.id);
  };
  const who = (uid: string) => members.find((m) => m.user_id === uid)?.full_name || '—';
  return (
    <Modal title={[d.tag, d.brand, d.model].filter(Boolean).join(' · ')} onClose={onClose} wide>
      <dl className="dl">
        <dt>{t('kind')}</dt><dd><Badge tone="blue">{e('device_kind', d.kind)}</Badge> <DemoTag row={d} /></dd>
        <dt>{t('equipment_one')}</dt><dd>{refLabel('equipment', d.equipment_id)}</dd>
        <dt>{t('firmware')}</dt><dd>{d.firmware || '—'}</dd>
        <dt>{t('ip_address')}</dt><dd>{d.ip_address || '—'}</dd>
        <dt>{t('software')}</dt><dd>{d.software || '—'}</dd>
      </dl>
      <div className="toolbar"><h3 className="sub flat"><HardDrive size={15} aria-hidden="true" /> {t('backups')}</h3><div className="spacer" />
        {can(perms, 'automation', 'create') && <button className="btn primary sm" onClick={() => setForm({})}><Plus size={14} aria-hidden="true" /> {t('new_backup')}</button>}</div>
      <p className="hint">{t('backup_hint')}</p>
      {rows === null ? <Empty text={t('loading')} /> : rows.length === 0 ? <p className="muted small">{t('empty')}</p> : (
        <ul className="events">{rows.map((b) => <li key={b.id} className={'click' + (sel === b.id ? ' sel' : '')} onClick={() => setSel(sel === b.id ? null : b.id)}>
          <Badge tone="gold">{b.version}</Badge><span className="grow"><span className="strong">{b.reason || '—'}</span> <DemoTag row={b} /><br /><span className="muted small">{fmtDateTime(lang, b.created_at)} · {who(b.created_by)}</span>
            {sel === b.id && <div onClick={(ev) => ev.stopPropagation()}>{b.notes && <p className="prewrap small">{b.notes}</p>}<Attachments module="automation" entity="device_backup" entityId={b.id} /></div>}</span></li>)}</ul>)}
      {form && <Modal title={t('new_backup')} onClose={() => setForm(null)}>
        <form className="form" onSubmit={save}>
          <div className="grid-form">
            <div className="field"><label htmlFor="bk_v">{t('version')}<span className="req"> *</span></label><input id="bk_v" required value={form.version || ''} onChange={(ev) => setForm({ ...form, version: ev.target.value })} placeholder="v1.4 / 2026-12-10" /></div>
            <div className="field"><label htmlFor="bk_r">{t('reason')}</label><input id="bk_r" value={form.reason || ''} onChange={(ev) => setForm({ ...form, reason: ev.target.value })} /></div>
            <div className="field full"><label htmlFor="bk_n">{t('notes')}</label><textarea id="bk_n" rows={3} value={form.notes || ''} onChange={(ev) => setForm({ ...form, notes: ev.target.value })} /></div>
          </div>
          <p className="hint">{t('save_first')}</p>
          <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setForm(null)}>{t('cancel')}</button><button className="btn primary">{t('save')}</button></div>
        </form>
      </Modal>}
    </Modal>
  );
}
