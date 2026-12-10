import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Printer, Send, CheckCircle2, XCircle, Receipt, PackageCheck, FileOutput, Ban, MessageCircle, Mail } from 'lucide-react';
import { sb, can, errMsg } from './supabase';
import { useApp, Modal, Badge, toneFor, DemoTag } from './ui';
import { Field, FieldInput, cleanPayload, useRefLabel } from './crud';
import { Attachments } from './files';
import { fmtDate, fmtMoney } from './i18n';

export type DocKind = 'sale' | 'purchase' | 'quote' | 'po';

const CFG: Record<DocKind, { table: string; lines: string; fk: string; module: string; group: string; entity: string }> = {
  sale: { table: 'erp_invoices', lines: 'erp_invoice_lines', fk: 'invoice_id', module: 'finance', group: 'invoice_status', entity: 'invoice' },
  purchase: { table: 'erp_invoices', lines: 'erp_invoice_lines', fk: 'invoice_id', module: 'finance', group: 'invoice_status', entity: 'invoice' },
  quote: { table: 'erp_quotes', lines: 'erp_quote_lines', fk: 'quote_id', module: 'sales', group: 'quote_status', entity: 'quote' },
  po: { table: 'erp_purchase_orders', lines: 'erp_po_lines', fk: 'po_id', module: 'purchasing', group: 'po_status', entity: 'purchase_order' },
};
const VAT = [21, 10, 4, 0];
const r2 = (n: number) => Math.round(n * 100) / 100;

export function headerFields(kind: DocKind, t: (k: string) => string, base = 'EUR'): Field[] {
  const cur: Field = { key: 'currency', label: t('currency'), type: 'select', group: 'currency', required: true, def: base };
  return headerFields0(kind, t).flatMap((f, i) => (i === 0 ? [f, cur] : [f]));
}
function headerFields0(kind: DocKind, t: (k: string) => string): Field[] {
  if (kind === 'sale') return [
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', required: true },
    { key: 'issue_date', label: t('issue_date'), type: 'date', required: true, def: new Date().toISOString().slice(0, 10) },
    { key: 'due_date', label: t('due_date'), type: 'date' },
    { key: 'withholding_rate', label: t('withholding') + ' %', type: 'number', def: 0, hint: '15% / 7% / 0%' },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  if (kind === 'purchase') return [
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier', required: true },
    { key: 'number', label: t('number'), hint: t('number') + ' do fornecedor' },
    { key: 'issue_date', label: t('issue_date'), type: 'date', required: true, def: new Date().toISOString().slice(0, 10) },
    { key: 'due_date', label: t('due_date'), type: 'date' },
    { key: 'withholding_rate', label: t('withholding') + ' %', type: 'number', def: 0 },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  if (kind === 'quote') return [
    { key: 'title', label: t('title'), full: true },
    { key: 'client_id', label: t('client'), type: 'ref', ref: 'client', required: true },
    { key: 'opportunity_id', label: t('opportunity'), type: 'ref', ref: 'opp' },
    { key: 'issue_date', label: t('issue_date'), type: 'date', required: true, def: new Date().toISOString().slice(0, 10) },
    { key: 'valid_until', label: t('valid_until'), type: 'date' },
    { key: 'terms', label: t('terms'), type: 'textarea' },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  return [
    { key: 'supplier_id', label: t('suppliers'), type: 'ref', ref: 'supplier', required: true },
    { key: 'order_date', label: t('order_date'), type: 'date', required: true, def: new Date().toISOString().slice(0, 10) },
    { key: 'expected_date', label: t('expected_date'), type: 'date' },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
}

function editable(kind: DocKind, status: string) {
  if (kind === 'sale') return status === 'draft';
  if (kind === 'purchase') return !['paid', 'cancelled'].includes(status);
  if (kind === 'quote') return ['draft', 'sent'].includes(status);
  return ['draft', 'sent'].includes(status);
}

/** Cabeçalho + linhas + totais + ações de fatura, proposta ou pedido de compra. */
export function DocEditor({ kind, id, onClose, onChanged }: { kind: DocKind; id: string | null; onClose: () => void; onChanged: () => void }) {
  const { t, e, lang, company, perms, toast, items, accounts, go, base, toBase } = useApp();
  const c = CFG[kind];
  const refLabel = useRefLabel();
  const [doc, setDoc] = useState<any>(null);
  const [head, setHead] = useState<any>({});
  const [lines, setLines] = useState<any[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pay, setPay] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [party, setParty] = useState<any>(null);
  const hf = headerFields(kind, t, base);
  const fail = (err: any) => { toast(errMsg(err) === 'PERM' ? t('perm_denied') : errMsg(err), 'err'); };

  const load = async (docId = doc?.id || id) => {
    if (!docId) { const h: any = {}; hf.forEach((f) => { if (f.def !== undefined) h[f.key] = f.def; }); setHead(h); return; }
    const [d, l] = await Promise.all([sb.from(c.table).select('*').eq('id', docId).single(), sb.from(c.lines).select('*').eq(c.fk, docId).order('position')]);
    if (d.error) { fail(d.error); return; }
    setDoc(d.data); setHead(d.data); setLines(l.data || []); setDirty(false);
    if (d.data.client_id) sb.from('erp_clients').select('name,phone,email').eq('id', d.data.client_id).maybeSingle().then(({ data }) => setParty(data));
    else if (d.data.supplier_id) sb.from('erp_suppliers').select('name,phone,email').eq('id', d.data.supplier_id).maybeSingle().then(({ data }) => setParty(data));
  };
  useEffect(() => { load(); }, [id]);

  const status = doc?.status || 'draft';
  const canEdit = can(perms, c.module, doc ? 'edit' : 'create') && editable(kind, status);

  const saveHead = async () => {
    setBusy(true);
    const payload = cleanPayload(hf.filter((f) => !(kind === 'sale' && f.key === 'number')), head);
    let res: any;
    if (doc) res = await sb.from(c.table).update(payload).eq('id', doc.id).select().single();
    else res = await sb.from(c.table).insert({ ...payload, company_id: company.id, ...(kind === 'sale' || kind === 'purchase' ? { direction: kind } : {}) }).select().single();
    setBusy(false);
    if (res.error) { fail(res.error); return null; }
    if (!doc) { setDoc(res.data); setHead(res.data); }
    onChanged();
    return res.data;
  };

  const saveLines = async () => {
    setBusy(true);
    const { data: cur } = await sb.from(c.lines).select('id').eq(c.fk, doc.id);
    const keep = new Set(lines.filter((l) => l.id).map((l) => l.id));
    for (const old of cur || []) if (!keep.has(old.id)) { const r = await sb.from(c.lines).delete().eq('id', old.id); if (r.error) { setBusy(false); fail(r.error); return; } }
    for (const [i, l] of lines.entries()) {
      if (!String(l.description || '').trim()) continue;
      const p = { position: i, item_id: l.item_id || null, description: l.description, qty: Number(l.qty) || 0, unit_price: Number(l.unit_price) || 0, discount_pct: Number(l.discount_pct) || 0, vat_rate: Number(l.vat_rate) };
      const r = l.id ? await sb.from(c.lines).update(p).eq('id', l.id) : await sb.from(c.lines).insert({ ...p, company_id: company.id, [c.fk]: doc.id });
      if (r.error) { setBusy(false); fail(r.error); return; }
    }
    setBusy(false); toast(t('saved')); await load(); onChanged();
  };

  const setStatus = async (st: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    if (dirty) await saveLines();
    const { error } = await sb.from(c.table).update({ status: st }).eq('id', doc.id);
    if (error) { fail(error); return; }
    toast(t('saved')); await load(); onChanged();
  };
  const rpc = async (fn: string, args: any, after?: (d: any) => void) => {
    setBusy(true);
    const { data, error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) { fail(error); return; }
    toast(t('saved')); await load(); onChanged(); after?.(data);
  };

  const setLine = (i: number, k: string, v: any) => {
    setDirty(true);
    setLines((ls) => ls.map((l, j) => {
      if (j !== i) return l;
      const n = { ...l, [k]: v };
      if (k === 'item_id' && v) {
        const it = items.find((x) => x.id === v);
        if (it) { n.description = n.description || it.name; n.unit_price = (kind === 'sale' || kind === 'quote' ? it.sale_price : it.avg_cost) ?? n.unit_price; }
      }
      return n;
    }));
  };
  const addLine = () => { setDirty(true); setLines((ls) => [...ls, { description: '', qty: 1, unit_price: 0, discount_pct: 0, vat_rate: 21 }]); };

  const calc = useMemo(() => {
    let sub = 0, tax = 0;
    const byRate: Record<string, number> = {};
    lines.forEach((l) => { const s = r2((Number(l.qty) || 0) * (Number(l.unit_price) || 0) * (1 - (Number(l.discount_pct) || 0) / 100)); const tx = r2(s * Number(l.vat_rate) / 100); sub += s; tax += tx; byRate[l.vat_rate] = (byRate[l.vat_rate] || 0) + tx; });
    const wr = Number(head.withholding_rate) || 0; const w = r2(sub * wr / 100);
    return { sub: r2(sub), tax: r2(tax), w, total: r2(sub + tax - w), byRate };
  }, [lines, head.withholding_rate]);

  const print = () => {
    const party = kind === 'sale' || kind === 'quote' ? refLabel('client', doc.client_id) : refLabel('supplier', doc.supplier_id);
    const title = kind === 'sale' ? (status === 'draft' ? 'Borrador de factura' : 'Factura') : kind === 'purchase' ? 'Factura recibida' : kind === 'quote' ? 'Presupuesto' : 'Pedido de compra';
    const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[ch]);
    const m = (v: number) => fmtMoney('es', v, doc.currency || 'EUR');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)} ${esc(doc.number || '')}</title>
<style>body{font:13px/1.5 Inter,Arial,sans-serif;color:#1b1f26;margin:32px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{padding:7px 6px;border-bottom:1px solid #ddd;text-align:left}th{font-size:11px;text-transform:uppercase;color:#666}.r{text-align:right}.top{display:flex;justify-content:space-between;gap:20px}.tot{margin-left:auto;width:280px}.tot div{display:flex;justify-content:space-between;padding:3px 0}.big{font-weight:700;font-size:16px;border-top:2px solid #1b1f26;margin-top:4px;padding-top:6px}.muted{color:#666}</style></head><body>
<div class="top"><div><h1>${esc(company.name)}</h1></div><div style="text-align:right"><h1>${esc(title)}</h1><div>${esc(doc.number || '—')}</div><div class="muted">${esc(fmtDate('es', doc.issue_date || doc.order_date))}</div></div></div>
<p><b>${kind === 'sale' || kind === 'quote' ? 'Cliente' : 'Proveedor'}:</b> ${esc(party)}${doc.due_date ? ' · <b>Vencimiento:</b> ' + esc(fmtDate('es', doc.due_date)) : ''}${doc.valid_until ? ' · <b>Válido hasta:</b> ' + esc(fmtDate('es', doc.valid_until)) : ''}</p>
${doc.title ? `<p><b>${esc(doc.title)}</b></p>` : ''}
<table><thead><tr><th>Descripción</th><th class="r">Cant.</th><th class="r">Precio</th><th class="r">Dto.</th><th class="r">IVA</th><th class="r">Importe</th></tr></thead><tbody>
${lines.map((l) => `<tr><td>${esc(l.description)}</td><td class="r">${esc(l.qty)}</td><td class="r">${m(Number(l.unit_price))}</td><td class="r">${Number(l.discount_pct) ? esc(l.discount_pct) + '%' : ''}</td><td class="r">${esc(l.vat_rate)}%</td><td class="r">${m(r2(l.qty * l.unit_price * (1 - l.discount_pct / 100)))}</td></tr>`).join('')}
</tbody></table>
<div class="tot"><div><span>Base imponible</span><span>${m(calc.sub)}</span></div>${Object.entries(calc.byRate).map(([k, v]) => `<div><span>IVA ${k}%</span><span>${m(v as number)}</span></div>`).join('')}${calc.w ? `<div><span>Retención IRPF ${head.withholding_rate}%</span><span>-${m(calc.w)}</span></div>` : ''}<div class="big"><span>Total</span><span>${m(calc.total)}</span></div></div>
${doc.terms ? `<p><b>Condiciones</b><br>${esc(doc.terms).replace(/\n/g, '<br>')}</p>` : ''}${doc.notes ? `<p class="muted">${esc(doc.notes).replace(/\n/g, '<br>')}</p>` : ''}
${doc.is_demo ? '<p style="color:#7a4fb8"><b>DEMO</b> — datos de demostración</p>' : ''}
<script>window.onload=()=>window.print()</script></body></html>`;
    const w = window.open('', '_blank'); if (!w) return; w.document.write(html); w.document.close();
  };

  const titleText = kind === 'sale' ? t('sales_invoices') : kind === 'purchase' ? t('purchase_invoices') : kind === 'quote' ? t('quotes') : t('purchase_orders');
  const remaining = doc ? r2(Number(doc.total) - Number(doc.paid_amount || 0)) : 0;

  return (
    <Modal title={titleText + (doc?.number ? ' · ' + doc.number : '')} onClose={onClose} wide>
      {doc && <div className="doc-status"><Badge tone={toneFor(status)}>{e(c.group, status)}</Badge> <DemoTag row={doc} />
        {(kind === 'sale' || kind === 'purchase') && status !== 'draft' && <span className="muted small"> {t('paid')}: {fmtMoney(lang, doc.paid_amount)} · {t('pending_amount')}: {fmtMoney(lang, remaining)}</span>}
        {doc.currency && doc.currency !== base && <span className="muted small"> · {t('fx_rate')} 1 {doc.currency} = {Number(doc.fx_rate)} {base} · {t('total')} {fmtMoney(lang, toBase(doc.total, doc.currency, doc.fx_rate), base)} ({t('in_base')})</span>}
        {kind === 'po' && doc.invoice_id && <span className="muted small"> · {t('purchase_invoices')} ✓</span>}
        {kind === 'quote' && doc.invoice_id && <span className="muted small"> · {t('sales_invoices')} ✓</span>}
      </div>}

      <form className="form" onSubmit={async (ev) => { ev.preventDefault(); await saveHead(); }}>
        <div className="grid-form">{hf.map((f) => canEdit || !doc ? <FieldInput key={f.key} f={f} value={head[f.key]} onChange={(v) => setHead((h: any) => ({ ...h, [f.key]: v }))} />
          : <div key={f.key} className={'field' + (f.type === 'textarea' ? ' full' : '')}><span className="lbl">{f.label}</span><span>{f.type === 'ref' ? refLabel(f.ref, head[f.key]) : f.type === 'date' ? fmtDate(lang, head[f.key]) : head[f.key] ?? '—'}</span></div>)}</div>
        {canEdit && <div className="form-actions"><button className="btn primary" disabled={busy}>{doc ? t('save') : t('save') + ' → ' + t('lines')}</button></div>}
      </form>

      {doc && <>
        <h3 className="sub">{t('lines')}</h3>
        <div className="table-wrap"><table className="tbl lines">
          <thead><tr><th>{t('item')}</th><th>{t('description')}</th><th className="num">{t('qty')}</th><th className="num">{t('unit_price')}</th><th className="num">{t('discount')}</th><th className="num">{t('vat_rate')}</th><th className="num">{t('total')}</th>{kind === 'po' && <th className="num">{t('received')}</th>}{canEdit && <th />}</tr></thead>
          <tbody>{lines.map((l, i) => {
            const s = r2((Number(l.qty) || 0) * (Number(l.unit_price) || 0) * (1 - (Number(l.discount_pct) || 0) / 100));
            return canEdit ? (
              <tr key={l.id || 'n' + i}>
                <td><select aria-label={t('item')} value={l.item_id || ''} onChange={(ev) => setLine(i, 'item_id', ev.target.value || null)}><option value="">—</option>{items.filter((x) => x.active !== false).map((x) => <option key={x.id} value={x.id}>{(x.sku ? x.sku + ' · ' : '') + x.name}</option>)}</select></td>
                <td><input aria-label={t('description')} value={l.description || ''} onChange={(ev) => setLine(i, 'description', ev.target.value)} /></td>
                <td><input aria-label={t('qty')} className="num" type="number" step="any" value={l.qty ?? ''} onChange={(ev) => setLine(i, 'qty', ev.target.value)} /></td>
                <td><input aria-label={t('unit_price')} className="num" type="number" step="0.01" value={l.unit_price ?? ''} onChange={(ev) => setLine(i, 'unit_price', ev.target.value)} /></td>
                <td><input aria-label={t('discount')} className="num" type="number" step="any" min="0" max="100" value={l.discount_pct ?? 0} onChange={(ev) => setLine(i, 'discount_pct', ev.target.value)} /></td>
                <td><select aria-label={t('vat_rate')} value={l.vat_rate} onChange={(ev) => setLine(i, 'vat_rate', Number(ev.target.value))}>{VAT.map((v) => <option key={v} value={v}>{v}%</option>)}</select></td>
                <td className="num nowrap">{fmtMoney(lang, s, head.currency)}</td>
                {kind === 'po' && <td className="num">{l.received_qty ?? 0}</td>}
                <td><button type="button" className="icon-btn danger" aria-label={t('del')} onClick={() => { setDirty(true); setLines((ls) => ls.filter((_, j) => j !== i)); }}><Trash2 size={16} /></button></td>
              </tr>) : (
              <tr key={l.id}><td>{l.item_id ? refLabel('item', l.item_id) : '—'}</td><td>{l.description}</td><td className="num">{l.qty}</td><td className="num">{fmtMoney(lang, l.unit_price)}</td><td className="num">{Number(l.discount_pct) ? l.discount_pct + '%' : ''}</td><td className="num">{l.vat_rate}%</td><td className="num nowrap">{fmtMoney(lang, s)}</td>{kind === 'po' && <td className="num">{l.received_qty}</td>}</tr>);
          })}</tbody>
        </table></div>
        {canEdit && <div className="toolbar"><button type="button" className="btn ghost" onClick={addLine}><Plus size={16} aria-hidden="true" /> {t('add_line')}</button><div className="spacer" />{dirty && <button type="button" className="btn primary" disabled={busy} onClick={saveLines}>{t('save')} {t('lines').toLowerCase()}</button>}</div>}

        <div className="totals">
          <div><span>{t('subtotal')}</span><span>{fmtMoney(lang, calc.sub, head.currency)}</span></div>
          {Object.entries(calc.byRate).map(([k, v]) => <div key={k}><span>{t('vat')} {k}%</span><span>{fmtMoney(lang, v as number, head.currency)}</span></div>)}
          {calc.w > 0 && <div><span>{t('withholding')} {head.withholding_rate}%</span><span>−{fmtMoney(lang, calc.w, head.currency)}</span></div>}
          <div className="big"><span>{t('total')}</span><span>{fmtMoney(lang, calc.total, head.currency)}</span></div>
        </div>

        <div className="form-actions start doc-actions">
          <button type="button" className="btn ghost" onClick={print}><Printer size={16} aria-hidden="true" /> {t('print')}</button>
          {party && status !== 'draft' && (() => { const msg = shareText(kind, doc, company.name, remaining, lang); const ph = String(party.phone || '').replace(/[^0-9]/g, ''); return <>
            {ph ? <a className="btn ghost" target="_blank" rel="noopener" href={`https://wa.me/${ph.length <= 9 ? '34' + ph : ph}?text=${encodeURIComponent(msg)}`}><MessageCircle size={16} aria-hidden="true" /> {t('send_whatsapp')}</a> : null}
            {party.email && <a className="btn ghost" href={`mailto:${party.email}?subject=${encodeURIComponent((doc.number || '') + ' · ' + company.name)}&body=${encodeURIComponent(msg)}`}><Mail size={16} aria-hidden="true" /> {t('send_email')}</a>}</>; })()}
          {kind === 'sale' && status === 'draft' && can(perms, 'finance', 'edit') && <button type="button" className="btn primary" disabled={busy || lines.length === 0} onClick={() => setStatus('issued', t('issue_confirm'))}><Send size={16} aria-hidden="true" /> {t('issue')}</button>}
          {kind === 'purchase' && status === 'draft' && can(perms, 'finance', 'edit') && <button type="button" className="btn primary" disabled={busy} onClick={() => setStatus('issued')}><CheckCircle2 size={16} aria-hidden="true" /> {t('issue')}</button>}
          {(kind === 'sale' || kind === 'purchase') && ['issued', 'partial'].includes(status) && can(perms, 'finance', 'create') && <button type="button" className="btn primary" onClick={() => setPay({ account_id: accounts.find((a) => (a.currency || 'EUR') === (doc.currency || 'EUR'))?.id, date: new Date().toISOString().slice(0, 10), amount: remaining })}><Receipt size={16} aria-hidden="true" /> {t('register_payment')}</button>}
          {(kind === 'sale' || kind === 'purchase') && status === 'issued' && Number(doc.paid_amount) === 0 && can(perms, 'finance', 'edit') && <button type="button" className="btn ghost danger" onClick={() => setStatus('cancelled', t('cancel_doc') + '?')}><Ban size={16} aria-hidden="true" /> {t('cancel_doc')}</button>}
          {kind === 'quote' && status === 'draft' && can(perms, 'sales', 'edit') && <button type="button" className="btn primary" onClick={() => setStatus('sent')}><Send size={16} aria-hidden="true" /> {e('quote_status', 'sent')}</button>}
          {kind === 'quote' && ['draft', 'sent'].includes(status) && can(perms, 'sales', 'edit') && <>
            <button type="button" className="btn" onClick={() => setStatus('accepted')}><CheckCircle2 size={16} aria-hidden="true" /> {e('quote_status', 'accepted')}</button>
            <button type="button" className="btn ghost danger" onClick={() => setStatus('rejected')}><XCircle size={16} aria-hidden="true" /> {e('quote_status', 'rejected')}</button></>}
          {kind === 'quote' && status === 'accepted' && !doc.invoice_id && can(perms, 'finance', 'create') && <button type="button" className="btn primary" disabled={busy} onClick={() => rpc('erp_quote_to_invoice', { p_quote: doc.id }, () => go('finance'))}><FileOutput size={16} aria-hidden="true" /> {t('to_invoice')}</button>}
          {kind === 'po' && status === 'draft' && can(perms, 'purchasing', 'edit') && <button type="button" className="btn primary" disabled={lines.length === 0} onClick={() => setStatus('sent')}><Send size={16} aria-hidden="true" /> {t('send_po')}</button>}
          {kind === 'po' && ['sent', 'partial'].includes(status) && (can(perms, 'purchasing', 'edit') || can(perms, 'inventory', 'create')) && <button type="button" className="btn primary" disabled={busy} onClick={() => rpc('erp_po_receive', { p_po: doc.id, p_lines: null })}><PackageCheck size={16} aria-hidden="true" /> {t('receive_all')}</button>}
          {kind === 'po' && status !== 'draft' && status !== 'cancelled' && !doc.invoice_id && can(perms, 'finance', 'create') && <button type="button" className="btn" disabled={busy} onClick={() => rpc('erp_po_to_invoice', { p_po: doc.id })}><FileOutput size={16} aria-hidden="true" /> {t('to_invoice')}</button>}
          {kind === 'po' && ['draft', 'sent'].includes(status) && can(perms, 'purchasing', 'edit') && <button type="button" className="btn ghost danger" onClick={() => setStatus('cancelled', t('cancel_doc') + '?')}><Ban size={16} aria-hidden="true" /> {t('cancel_doc')}</button>}
        </div>
        {kind === 'sale' && <p className="hint">{t('fiscal_note')}</p>}
        <Attachments module={c.module} entity={c.entity} entityId={doc.id} />
      </>}

      {pay && <Modal title={t('register_payment')} onClose={() => setPay(null)}>
        <form className="form" onSubmit={async (ev) => {
          ev.preventDefault();
          if (!pay.account_id) { toast(t('account') + ' · ' + t('required'), 'err'); return; }
          const { error } = await sb.from('erp_fin_transactions').insert({ company_id: company.id, account_id: pay.account_id, date: pay.date, amount: Number(pay.amount), kind: kind === 'sale' ? 'income' : 'expense', category: kind === 'sale' ? 'sales' : 'materials', description: (doc.number || '') + ' ' + (kind === 'sale' ? refLabel('client', doc.client_id) : refLabel('supplier', doc.supplier_id)), invoice_id: doc.id, is_demo: doc.is_demo });
          if (error) { fail(error); return; }
          toast(t('saved')); setPay(null); await load(); onChanged();
        }}>
          <div className="grid-form">
            <div className="field"><label htmlFor="py_acc">{t('account')}<span className="req"> *</span></label><select id="py_acc" required value={pay.account_id || ''} onChange={(ev) => setPay({ ...pay, account_id: ev.target.value })}><option value="">—</option>{accounts.filter((a) => a.active !== false && (a.currency || 'EUR') === (doc.currency || 'EUR')).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency || 'EUR'}</option>)}</select></div>
            <FieldInput f={{ key: 'date', label: t('date'), type: 'date', required: true }} value={pay.date} onChange={(v) => setPay({ ...pay, date: v })} />
            <FieldInput f={{ key: 'amount', label: t('amount') + ' (€)', type: 'money', required: true }} value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} />
          </div>
          {accounts.length === 0 && <p className="hint">{t('accounts')}: {t('empty')}</p>}
          <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setPay(null)}>{t('cancel')}</button><button className="btn primary">{t('save')}</button></div>
        </form>
      </Modal>}
    </Modal>
  );
}

function shareText(kind: DocKind, doc: any, company: string, remaining: number, lang: string) {
  const m = (v: number) => fmtMoney(lang as any, v);
  const L = lang === 'pt' ? 0 : lang === 'es' ? 1 : 2;
  const pick = (a: [string, string, string]) => a[L];
  if (kind === 'quote') return pick([`Olá! Segue a proposta ${doc.number} da ${company}, total ${m(doc.total)}, válida até ${fmtDate(lang as any, doc.valid_until)}. Fico à disposição.`, `¡Hola! Te envío el presupuesto ${doc.number} de ${company}, total ${m(doc.total)}, válido hasta ${fmtDate(lang as any, doc.valid_until)}. Quedo a tu disposición.`, `Hello! Here is quote ${doc.number} from ${company}, total ${m(doc.total)}, valid until ${fmtDate(lang as any, doc.valid_until)}.`]);
  if (kind === 'sale') return remaining > 0
    ? pick([`Olá! Lembrete da fatura ${doc.number} da ${company}: ${m(remaining)} pendente, vencimento ${fmtDate(lang as any, doc.due_date)}. Obrigado!`, `¡Hola! Te recordamos la factura ${doc.number} de ${company}: ${m(remaining)} pendiente, vencimiento ${fmtDate(lang as any, doc.due_date)}. ¡Gracias!`, `Hello! Reminder for invoice ${doc.number} from ${company}: ${m(remaining)} outstanding, due ${fmtDate(lang as any, doc.due_date)}. Thanks!`])
    : pick([`Olá! Confirmamos o recebimento da fatura ${doc.number}. Obrigado!`, `¡Hola! Confirmamos el cobro de la factura ${doc.number}. ¡Gracias!`, `Hello! Payment for invoice ${doc.number} received. Thank you!`]);
  if (kind === 'po') return pick([`Olá! Segue o pedido de compra ${doc.number} da ${company}, total ${m(doc.total)}. Por favor confirme o prazo de entrega.`, `¡Hola! Te envío el pedido de compra ${doc.number} de ${company}, total ${m(doc.total)}. Por favor confirma el plazo de entrega.`, `Hello! Purchase order ${doc.number} from ${company}, total ${m(doc.total)}. Please confirm delivery date.`]);
  return `${doc.number || ''} · ${company}`;
}
