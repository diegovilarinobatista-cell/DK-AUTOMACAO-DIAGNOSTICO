import React, { useState } from 'react';
import { useApp, Tabs } from '../ui';
import { CrudTable, Field } from '../crud';
import { DocEditor } from '../docs';

export default function Purchasing() {
  const { t, reloadRefs } = useApp();
  const [tab, setTab] = useState('po');
  const [doc, setDoc] = useState<{ id: string | null } | null>(null);
  const [rk, setRk] = useState(0);
  const poFields: Field[] = [
    { key: 'number', label: t('number'), list: true },
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier', list: true },
    { key: 'order_date', label: t('order_date'), type: 'date', list: true },
    { key: 'expected_date', label: t('expected_date'), type: 'date', list: true },
    { key: 'total', label: t('total'), type: 'money', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'po_status', list: true },
  ];
  const supFields: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'category', label: t('category'), list: true },
    { key: 'tax_id', label: t('tax_id') },
    { key: 'contact_name', label: t('contact_name'), list: true },
    { key: 'email', label: t('email'), type: 'email', list: true },
    { key: 'phone', label: t('phone'), type: 'tel', list: true },
    { key: 'website', label: t('website'), type: 'url' },
    { key: 'rating', label: t('rating'), type: 'number', list: true, num: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_purchasing')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'po', label: t('purchase_orders') }, { id: 'sup', label: t('suppliers') }]} />
      {tab === 'po' && <CrudTable key="po" table="erp_purchase_orders" module="purchasing" fields={poFields} filterKey="status" order="order_date" reloadKey={rk} noEdit
        newLabel={t('new_po')} onNew={() => setDoc({ id: null })} onOpen={(r) => setDoc({ id: r.id })} />}
      {tab === 'sup' && <CrudTable key="sup" table="erp_suppliers" module="purchasing" fields={supFields} order="name" asc onChanged={reloadRefs} />}
      {doc && <DocEditor kind="po" id={doc.id} onClose={() => { setDoc(null); setRk((x) => x + 1); reloadRefs(); }} onChanged={() => setRk((x) => x + 1)} />}
    </div>
  );
}
