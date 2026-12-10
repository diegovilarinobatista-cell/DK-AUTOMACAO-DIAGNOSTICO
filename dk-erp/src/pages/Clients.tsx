import React, { useEffect, useState } from 'react';
import { sb, can } from '../supabase';
import { useApp, Modal, Badge, toneFor, Tabs, Empty } from '../ui';
import { CrudTable, Field, CellValue } from '../crud';
import { fmtDate, fmtMoney } from '../i18n';

export function clientFields(t: (k: string) => string): Field[] {
  return [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'client_kind', required: true, def: 'company', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'client_status', required: true, def: 'lead', list: true },
    { key: 'legal_name', label: t('legal_name') },
    { key: 'tax_id', label: t('tax_id') },
    { key: 'sector', label: t('sector'), list: true },
    { key: 'city', label: t('city'), list: true },
    { key: 'country', label: t('country'), def: 'ES' },
    { key: 'address', label: t('address'), full: true },
    { key: 'email', label: t('email'), type: 'email', list: true },
    { key: 'phone', label: t('phone'), type: 'tel' },
    { key: 'website', label: t('website'), type: 'url' },
    { key: 'owner_member_id', label: t('responsible'), type: 'ref', ref: 'member' },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
}

export default function Clients() {
  const { t, reloadRefs } = useApp();
  const [open, setOpen] = useState<any>(null);
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_clients')}</h1></div>
      <CrudTable table="erp_clients" module="clients" fields={clientFields(t)} filterKey="status" order="name" asc onOpen={setOpen} onChanged={reloadRefs} />
      {open && <ClientDetail client={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ClientDetail({ client, onClose }: { client: any; onClose: () => void }) {
  const { t, e, lang, perms } = useApp();
  const [tab, setTab] = useState('info');
  const [tasks, setTasks] = useState<any[] | null>(null);
  const [contracts, setContracts] = useState<any[] | null>(null);
  const portalAdmin = can(perms, 'clients', 'admin') || can(perms, 'users', 'admin');
  const portalFields: Field[] = [
    { key: 'full_name', label: t('name'), list: true },
    { key: 'email', label: t('email'), type: 'email', required: true, list: true },
    { key: 'user_id', label: t('status'), ro: true, list: true, render: (r) => (r.user_id ? t('linked') : t('pending_signup')) },
    { key: 'active', label: t('active'), type: 'bool', def: true, list: true },
  ];
  useEffect(() => {
    sb.from('erp_tasks').select('id,title,status,due_date').eq('client_id', client.id).order('created_at', { ascending: false }).then(({ data }) => setTasks(data || []));
    if (can(perms, 'admin', 'view')) sb.from('erp_contracts').select('id,title,status,end_date,value,currency').eq('client_id', client.id).then(({ data }) => setContracts(data || []));
  }, []);
  const contactFields: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true },
    { key: 'role', label: t('role'), list: true },
    { key: 'email', label: t('email'), type: 'email', list: true },
    { key: 'phone', label: t('phone'), type: 'tel', list: true },
  ];
  return (
    <Modal title={client.name} onClose={onClose} wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'info', label: t('details') }, { id: 'contacts', label: t('contacts') }, { id: 'tasks', label: t('m_tasks') }, ...(contracts ? [{ id: 'contracts', label: t('contracts') }] : []), ...(portalAdmin ? [{ id: 'portal', label: t('portal_users') }] : [])]} />
      {tab === 'info' && <dl className="dl">{clientFields(t).map((f) => <React.Fragment key={f.key}><dt>{f.label}</dt><dd><CellValue f={f} row={client} /></dd></React.Fragment>)}</dl>}
      {tab === 'contacts' && <CrudTable table="erp_contacts" module="clients" fields={contactFields} order="name" asc extraFilter={(q) => q.eq('client_id', client.id)} fixed={{ client_id: client.id }} />}
      {tab === 'tasks' && (tasks === null ? <Empty text={t('loading')} /> : tasks.length === 0 ? <Empty /> : <ul className="events">{tasks.map((x) => <li key={x.id}><Badge tone={toneFor(x.status)}>{e('task_status', x.status)}</Badge><span><span className="strong">{x.title}</span><br /><span className="muted small">{fmtDate(lang, x.due_date)}</span></span></li>)}</ul>)}
      {tab === 'portal' && <><p className="hint-bar">{t('portal_invite_hint')}</p><CrudTable table="erp_portal_users" module="users" fields={portalFields} order="created_at" newLabel={t('invite_portal')} extraFilter={(q) => q.eq('client_id', client.id)} fixed={{ client_id: client.id }} /></>}
      {tab === 'contracts' && contracts && (contracts.length === 0 ? <Empty /> : <ul className="events">{contracts.map((x) => <li key={x.id}><Badge tone={toneFor(x.status)}>{e('contract_status', x.status)}</Badge><span><span className="strong">{x.title}</span><br /><span className="muted small">{fmtDate(lang, x.end_date)} · {fmtMoney(lang, x.value, x.currency)}</span></span></li>)}</ul>)}
    </Modal>
  );
}
