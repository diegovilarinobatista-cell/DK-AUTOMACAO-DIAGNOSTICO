import React, { useState } from 'react';
import { useApp, Tabs } from '../ui';
import { CrudTable, Field } from '../crud';

export default function Secretariat() {
  const { t } = useApp();
  const [tab, setTab] = useState('inbox');
  const inbox: Field[] = [
    { key: 'subject', label: t('subject'), required: true, list: true, full: true },
    { key: 'channel', label: t('channel'), type: 'select', group: 'channel', required: true, def: 'phone', list: true },
    { key: 'priority', label: t('priority'), type: 'select', group: 'priority', required: true, def: 'medium', list: true },
    { key: 'from_name', label: t('from') },
    { key: 'from_email', label: t('email'), type: 'email' },
    { key: 'from_phone', label: t('phone'), type: 'tel' },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client' },
    { key: 'body', label: t('description'), type: 'textarea' },
    { key: 'department_id', label: t('routed_to'), type: 'ref', ref: 'department', list: true, hint: t('auto_route_hint') },
    { key: 'assigned_member_id', label: t('responsible'), type: 'ref', ref: 'member' },
    { key: 'due_date', label: t('due'), type: 'date' },
    { key: 'status', label: t('status'), type: 'select', group: 'inbox_status', def: 'new', list: true },
    { key: 'created_at', label: t('created'), type: 'datetime', list: true, ro: true },
  ];
  const events: Field[] = [
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'event_kind', required: true, def: 'meeting', list: true },
    { key: 'starts_at', label: t('starts'), type: 'datetime', required: true, list: true },
    { key: 'ends_at', label: t('ends'), type: 'datetime' },
    { key: 'location', label: t('location'), list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'description', label: t('description'), type: 'textarea' },
  ];
  const corr: Field[] = [
    { key: 'subject', label: t('subject'), required: true, list: true, full: true },
    { key: 'direction', label: t('direction'), type: 'select', group: 'direction', required: true, def: 'in', list: true },
    { key: 'counterpart', label: t('counterpart'), required: true, list: true },
    { key: 'date', label: t('date'), type: 'date', required: true, list: true, def: new Date().toISOString().slice(0, 10) },
    { key: 'department_id', label: t('department'), type: 'ref', ref: 'department', list: true },
    { key: 'carrier', label: t('carrier') },
    { key: 'tracking', label: t('tracking') },
    { key: 'status', label: t('status'), type: 'select', group: 'corr_status', required: true, def: 'registered', list: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  const rules: Field[] = [
    { key: 'category', label: t('category'), required: true, list: true },
    { key: 'keywords', label: t('keywords'), type: 'keywords', required: true, list: true, full: true },
    { key: 'department_id', label: t('department'), type: 'ref', ref: 'department', required: true, list: true },
    { key: 'priority', label: '#', type: 'number', def: 100, list: true },
    { key: 'active', label: t('active'), type: 'bool', def: true, list: true },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_secretariat')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'inbox', label: t('inbox') }, { id: 'agenda', label: t('agenda') }, { id: 'corr', label: t('correspondence') }, { id: 'rules', label: t('routing') }]} />
      {tab === 'inbox' && <CrudTable key="inbox" table="erp_inbox" module="secretariat" fields={inbox} filterKey="status" newLabel={t('new_request')} />}
      {tab === 'agenda' && <CrudTable key="agenda" table="erp_events" module="secretariat" fields={events} order="starts_at" asc />}
      {tab === 'corr' && <CrudTable key="corr" table="erp_correspondence" module="secretariat" fields={corr} order="date" filterKey="direction" />}
      {tab === 'rules' && <CrudTable key="rules" table="erp_routing_rules" module="secretariat" fields={rules} order="priority" asc />}
    </div>
  );
}
