import React, { useState } from 'react';
import { useApp, Tabs, Modal } from '../ui';
import { Attachments } from '../files';
import { CrudTable, Field } from '../crud';

export default function Admin() {
  const { t, reloadRefs } = useApp();
  const [tab, setTab] = useState('contracts');
  const [doc, setDoc] = useState<any>(null);
  const contracts: Field[] = [
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'counterparty_type', label: t('counterparty'), type: 'select', group: 'counterparty_type', required: true, def: 'client', list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier' },
    { key: 'counterparty_name', label: t('counterparty') + ' (' + t('name') + ')' },
    { key: 'start_date', label: t('start'), type: 'date' },
    { key: 'end_date', label: t('end'), type: 'date', list: true },
    { key: 'notice_days', label: t('notice_days'), type: 'number', def: 30 },
    { key: 'value', label: t('value') + ' (€)', type: 'money', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'contract_status', required: true, def: 'draft', list: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  const suppliers: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'category', label: t('category'), list: true },
    { key: 'tax_id', label: t('tax_id') },
    { key: 'contact_name', label: t('contact_name'), list: true },
    { key: 'email', label: t('email'), type: 'email', list: true },
    { key: 'phone', label: t('phone'), type: 'tel', list: true },
    { key: 'website', label: t('website'), type: 'url' },
    { key: 'rating', label: t('rating'), type: 'number', list: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  const assets: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'category', label: t('category'), list: true },
    { key: 'serial', label: t('serial') },
    { key: 'location', label: t('location'), list: true },
    { key: 'purchase_date', label: t('purchase_date'), type: 'date' },
    { key: 'value', label: t('value') + ' (€)', type: 'money', list: true },
    { key: 'responsible_member_id', label: t('responsible'), type: 'ref', ref: 'member', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'asset_status', required: true, def: 'in_use', list: true },
  ];
  const documents: Field[] = [
    { key: 'title', label: t('title'), required: true, list: true, full: true },
    { key: 'folder', label: t('folder'), type: 'select', group: 'folder', required: true, def: 'admin', list: true },
    { key: 'category', label: t('category'), list: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', list: true },
    { key: 'reference', label: t('reference'), type: 'url', full: true },
    { key: 'expires_at', label: t('expires'), type: 'date', list: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_admin')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'contracts', label: t('contracts') }, { id: 'suppliers', label: t('suppliers') }, { id: 'assets', label: t('assets') }, { id: 'documents', label: t('documents') }]} />
      {tab === 'contracts' && <CrudTable key="c" table="erp_contracts" module="admin" fields={contracts} filterKey="status" order="end_date" asc />}
      {tab === 'suppliers' && <CrudTable key="s" table="erp_suppliers" module="admin" fields={suppliers} order="name" asc onChanged={reloadRefs} />}
      {tab === 'assets' && <CrudTable key="a" table="erp_assets" module="admin" fields={assets} filterKey="status" order="name" asc />}
      {tab === 'documents' && <><p className="muted hint-bar">{t('docs_hint')}</p><CrudTable key="d" table="erp_documents" module="admin" fields={documents} filterKey="folder" onOpen={(r) => setDoc(r)} /></>}
      {doc && <Modal title={doc.title} onClose={() => setDoc(null)}>{doc.notes && <p className="prewrap">{doc.notes}</p>}{doc.reference && <p><a href={/^https?:/.test(doc.reference) ? doc.reference : '#'} target="_blank" rel="noopener">{doc.reference}</a></p>}<Attachments module="admin" entity="document" entityId={doc.id} /></Modal>}
    </div>
  );
}
