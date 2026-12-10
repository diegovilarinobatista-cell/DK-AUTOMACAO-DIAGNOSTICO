import React, { useMemo, useState } from 'react';
import { Package, AlertTriangle, Coins } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Tabs, Badge, Modal } from '../ui';
import { CrudTable, Field, RecordForm } from '../crud';
import { fmtMoney } from '../i18n';

export default function Inventory() {
  const { t, lang, company, perms, toast, reloadRefs, items } = useApp();
  const [tab, setTab] = useState('items');
  const [rk, setRk] = useState(0);
  const [mv, setMv] = useState<any>(null);
  const low = (r: any) => Number(r.min_stock) > 0 && Number(r.stock) <= Number(r.min_stock);
  const itemFields: Field[] = [
    { key: 'sku', label: t('sku'), list: true },
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'category', label: t('category'), list: true },
    { key: 'unit', label: t('unit'), def: 'un' },
    { key: 'location', label: t('location'), list: true },
    { key: 'stock', label: t('stock'), ro: true, list: true, num: true, render: (r) => <span className={low(r) ? 'txt-red strong' : 'strong'}>{Number(r.stock)} {r.unit}{low(r) && <> <Badge tone="red">{t('low_stock')}</Badge></>}</span> },
    { key: 'min_stock', label: t('min_stock'), type: 'number', def: 0, list: true, num: true },
    { key: 'avg_cost', label: t('avg_cost'), ro: true, list: true, num: true, render: (r) => fmtMoney(lang, r.avg_cost) },
    { key: 'sale_price', label: t('sale_price') + ' (€)', type: 'money', list: true },
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier' },
    { key: 'active', label: t('active'), type: 'bool', def: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  const mvFields: Field[] = [
    { key: 'created_at', label: t('date'), type: 'datetime', ro: true, list: true },
    { key: 'item_id', label: t('item'), type: 'ref', ref: 'item', required: true, list: true },
    { key: 'kind', label: t('kind'), type: 'select', group: 'move_kind', required: true, def: 'out', list: true },
    { key: 'qty', label: t('qty'), type: 'number', required: true, list: true, num: true, hint: t('adjust_hint') },
    { key: 'unit_cost', label: t('unit_cost') + ' (€)', type: 'money', list: true },
    { key: 'reason', label: t('reason'), list: true },
    { key: 'reference', label: t('reference') },
  ];
  const k = useMemo(() => ({
    n: items.filter((i) => i.active !== false).length,
    low: items.filter((i) => i.active !== false && low(i)).length,
    value: items.reduce((s, i) => s + Math.max(0, Number(i.stock)) * Number(i.avg_cost || 0), 0),
  }), [items]);
  const refresh = () => { setRk((x) => x + 1); reloadRefs(); };
  const saveMove = async (v: any) => {
    const { error } = await sb.from('erp_stock_movements').insert({ company_id: company.id, item_id: v.item_id, kind: v.kind, qty: Number(v.qty), unit_cost: v.unit_cost ?? null, reason: v.reason || null, reference: v.reference || null });
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('saved')); setMv(null); refresh();
  };
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_inventory')}</h1><div className="spacer" />{can(perms, 'inventory', 'create') && <button className="btn primary" onClick={() => setMv({ kind: 'out' })}>{t('new_movement')}</button>}</div>
      <div className="kpis">
        <div className="kpi static"><Package size={18} aria-hidden="true" /><span className="kpi-v sm">{k.n}</span><span className="kpi-l">{t('items')}</span></div>
        <div className={'kpi static' + (k.low ? ' warn' : '')}><AlertTriangle size={18} aria-hidden="true" /><span className="kpi-v sm">{k.low}</span><span className="kpi-l">{t('low_stock')}</span></div>
        <div className="kpi static"><Coins size={18} aria-hidden="true" /><span className="kpi-v sm">{fmtMoney(lang, k.value)}</span><span className="kpi-l">{t('stock_value')}</span></div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'items', label: t('items') }, { id: 'mv', label: t('movements') }]} />
      {tab === 'items' && <CrudTable key={'i' + rk} table="erp_items" module="inventory" fields={itemFields} order="name" asc newLabel={t('new_item')} onChanged={refresh} />}
      {tab === 'mv' && <CrudTable key={'m' + rk} table="erp_stock_movements" module="inventory" fields={mvFields} filterKey="kind" noEdit newLabel={t('new_movement')} onNew={() => setMv({ kind: 'out' })} onChanged={refresh} />}
      {mv && <Modal title={t('new_movement')} onClose={() => setMv(null)}>
        <RecordForm fields={mvFields} initial={mv} onSubmit={saveMove} onCancel={() => setMv(null)} />
      </Modal>}
    </div>
  );
}
