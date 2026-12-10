import React, { useEffect, useState } from 'react';
import { Plus, Database, Trash2 } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Modal, Badge, Tabs, Empty } from '../ui';
import { deptName, fmtDateTime } from '../i18n';

const MODULES = ['dashboard', 'secretariat', 'tasks', 'clients', 'admin', 'finance', 'sales', 'marketing', 'hr', 'purchasing', 'inventory', 'users', 'audit'];
const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'admin'];

export default function Users() {
  const { t, perms } = useApp();
  const [tab, setTab] = useState('members');
  const tabs = [{ id: 'members', label: t('members') }, { id: 'roles', label: t('roles') }];
  if (can(perms, 'audit', 'view')) tabs.push({ id: 'audit', label: t('audit') });
  if (can(perms, 'users', 'admin')) tabs.push({ id: 'demo', label: t('demo_data') });
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_users')}</h1></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'members' && <Members />}
      {tab === 'roles' && <Roles />}
      {tab === 'audit' && <Audit />}
      {tab === 'demo' && <Demo />}
    </div>
  );
}

function useOrgData() {
  const { company } = useApp();
  const [d, setD] = useState<any>(null);
  const load = async () => {
    const [roles, mr, pos, mp] = await Promise.all([
      sb.from('erp_roles').select('*').eq('company_id', company.id).order('name'),
      sb.from('erp_member_roles').select('*').eq('company_id', company.id),
      sb.from('erp_positions').select('*').eq('company_id', company.id).eq('active', true).order('level'),
      sb.from('erp_member_positions').select('*').eq('company_id', company.id),
    ]);
    setD({ roles: roles.data || [], mr: mr.data || [], pos: pos.data || [], mp: mp.data || [] });
  };
  useEffect(() => { load(); }, [company.id]);
  return { d, load };
}

function Members() {
  const { t, lang, company, perms, members, depts, toast, reloadRefs } = useApp();
  const { d, load } = useOrgData();
  const [inv, setInv] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const admin = can(perms, 'users', 'admin');
  if (!d) return <Empty text={t('loading')} />;

  const invite = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const { error } = await sb.from('erp_members').insert({ company_id: company.id, full_name: String(f.get('name')).trim(), email: String(f.get('email')).trim().toLowerCase(), phone: String(f.get('phone') || '') || null });
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('saved')); setInv(false); await reloadRefs();
  };

  return (
    <div className="card">
      <div className="toolbar"><div className="spacer" />{admin && <button className="btn primary" onClick={() => setInv(true)}><Plus size={16} aria-hidden="true" /> {t('invite')}</button>}</div>
      <div className="table-wrap"><table className="tbl">
        <thead><tr><th>{t('name')}</th><th>{t('email')}</th><th>{t('roles')}</th><th>{t('positions')}</th><th>{t('status')}</th></tr></thead>
        <tbody>{members.map((m) => (
          <tr key={m.id} className={admin ? 'click' : ''} onClick={() => admin && setEdit(m)}>
            <td><span className="strong">{admin ? <a href="#" onClick={(ev) => ev.preventDefault()}>{m.full_name}</a> : m.full_name}</span> {m.is_owner && <Badge tone="gold">{t('owner')}</Badge>}</td>
            <td>{m.email}<br /><span className="muted small">{m.user_id ? t('linked') : t('pending_signup')}</span></td>
            <td>{d.mr.filter((x: any) => x.member_id === m.id).map((x: any) => d.roles.find((r: any) => r.id === x.role_id)?.name).filter(Boolean).join(', ') || '—'}</td>
            <td>{d.mp.filter((x: any) => x.member_id === m.id).length}</td>
            <td><Badge tone={m.status === 'active' ? 'green' : 'grey'}>{t(m.status)}</Badge></td>
          </tr>))}</tbody>
      </table></div>
      {inv && <Modal title={t('invite')} onClose={() => setInv(false)}>
        <form className="form" onSubmit={invite}>
          <div className="grid-form">
            <div className="field full"><label htmlFor="i_name">{t('name')}<span className="req"> *</span></label><input id="i_name" name="name" required /></div>
            <div className="field"><label htmlFor="i_email">{t('email')}<span className="req"> *</span></label><input id="i_email" name="email" type="email" required /></div>
            <div className="field"><label htmlFor="i_phone">{t('phone')}</label><input id="i_phone" name="phone" type="tel" /></div>
          </div>
          <p className="hint">{t('invite_hint')}</p>
          <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setInv(false)}>{t('cancel')}</button><button className="btn primary">{t('save')}</button></div>
        </form>
      </Modal>}
      {edit && <MemberEdit m={edit} d={d} onClose={() => setEdit(null)} onSaved={async () => { await load(); await reloadRefs(); setEdit(null); }} />}
    </div>
  );
}

function MemberEdit({ m, d, onClose, onSaved }: { m: any; d: any; onClose: () => void; onSaved: () => void }) {
  const { t, e, lang, company, depts, toast } = useApp();
  const [name, setName] = useState(m.full_name);
  const [phone, setPhone] = useState(m.phone || '');
  const [status, setStatus] = useState(m.status);
  const [roles, setRoles] = useState<Set<string>>(new Set(d.mr.filter((x: any) => x.member_id === m.id).map((x: any) => x.role_id)));
  const [pos, setPos] = useState<Set<string>>(new Set(d.mp.filter((x: any) => x.member_id === m.id).map((x: any) => x.position_id)));
  const toggle = (s: Set<string>, set: (x: Set<string>) => void, id: string) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); set(n); };

  const save = async () => {
    const fail = (error: any) => { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return true; };
    const u = await sb.from('erp_members').update({ full_name: name, phone: phone || null, ...(m.is_owner ? {} : { status }) }).eq('id', m.id);
    if (u.error && fail(u.error)) return;
    const oldR = new Set<string>(d.mr.filter((x: any) => x.member_id === m.id).map((x: any) => x.role_id));
    const addR = [...roles].filter((x) => !oldR.has(x)), delR = [...oldR].filter((x) => !roles.has(x));
    if (addR.length) { const r = await sb.from('erp_member_roles').insert(addR.map((role_id) => ({ member_id: m.id, role_id, company_id: company.id }))); if (r.error && fail(r.error)) return; }
    for (const role_id of delR) { const r = await sb.from('erp_member_roles').delete().eq('member_id', m.id).eq('role_id', role_id); if (r.error && fail(r.error)) return; }
    const oldP = new Set<string>(d.mp.filter((x: any) => x.member_id === m.id).map((x: any) => x.position_id));
    const addP = [...pos].filter((x) => !oldP.has(x)), delP = [...oldP].filter((x) => !pos.has(x));
    if (addP.length) { const r = await sb.from('erp_member_positions').insert(addP.map((position_id) => ({ member_id: m.id, position_id, company_id: company.id }))); if (r.error && fail(r.error)) return; }
    for (const position_id of delP) { const r = await sb.from('erp_member_positions').delete().eq('member_id', m.id).eq('position_id', position_id); if (r.error && fail(r.error)) return; }
    toast(t('saved')); onSaved();
  };

  return (
    <Modal title={m.full_name} onClose={onClose} wide>
      <div className="grid-form">
        <div className="field"><label htmlFor="m_name">{t('name')}</label><input id="m_name" value={name} onChange={(ev) => setName(ev.target.value)} /></div>
        <div className="field"><label htmlFor="m_phone">{t('phone')}</label><input id="m_phone" value={phone} onChange={(ev) => setPhone(ev.target.value)} /></div>
        <div className="field"><label htmlFor="m_status">{t('status')}</label><select id="m_status" value={status} disabled={m.is_owner} onChange={(ev) => setStatus(ev.target.value)}><option value="active">{t('active')}</option><option value="inactive">{t('inactive')}</option></select></div>
      </div>
      <h3 className="sub">{t('roles')}</h3>
      <div className="checks">{d.roles.filter((r: any) => r.active).map((r: any) => <label key={r.id} className="check"><input type="checkbox" checked={roles.has(r.id)} onChange={() => toggle(roles, setRoles, r.id)} /> {r.name} <span className="muted small">{r.description}</span></label>)}</div>
      <h3 className="sub">{t('positions')}</h3>
      <div className="checks cols">{depts.map((dep) => {
        const ps = d.pos.filter((p: any) => p.department_id === dep.id);
        if (!ps.length) return null;
        return <div key={dep.id}><div className="muted small strong">{dep.code} · {deptName(lang, dep)}</div>{ps.map((p: any) => <label key={p.id} className="check"><input type="checkbox" checked={pos.has(p.id)} onChange={() => toggle(pos, setPos, p.id)} /> {p.title} <span className="muted small">({e('level', String(p.level))})</span></label>)}</div>;
      })}</div>
      <div className="form-actions"><button className="btn ghost" onClick={onClose}>{t('cancel')}</button><button className="btn primary" onClick={save}>{t('save')}</button></div>
    </Modal>
  );
}

function Roles() {
  const { t, e, company, perms, toast } = useApp();
  const [roles, setRoles] = useState<any[] | null>(null);
  const [rp, setRp] = useState<any[]>([]);
  const [sel, setSel] = useState<string>('');
  const admin = can(perms, 'users', 'admin');
  const load = async () => {
    const [r, p] = await Promise.all([sb.from('erp_roles').select('*').eq('company_id', company.id).order('name'), sb.from('erp_role_permissions').select('*').eq('company_id', company.id)]);
    setRoles(r.data || []); setRp(p.data || []);
    if (!sel && r.data?.length) setSel(r.data[0].id);
  };
  useEffect(() => { load(); }, [company.id]);
  if (!roles) return <Empty text={t('loading')} />;
  const role = roles.find((r) => r.id === sel);
  const has = (m: string, a: string) => rp.some((x) => x.role_id === sel && x.module === m && x.action === a);
  const full = rp.some((x) => x.role_id === sel && x.module === '*');
  const flip = async (m: string, a: string) => {
    const res = has(m, a) ? await sb.from('erp_role_permissions').delete().eq('role_id', sel).eq('module', m).eq('action', a)
      : await sb.from('erp_role_permissions').insert({ role_id: sel, company_id: company.id, module: m, action: a });
    if (res.error) { toast(errMsg(res.error) === 'PERM' ? t('perm_denied') : errMsg(res.error), 'err'); return; }
    load();
  };
  const addRole = async () => {
    const name = prompt(t('new_role'));
    if (!name?.trim()) return;
    const { data, error } = await sb.from('erp_roles').insert({ company_id: company.id, name: name.trim() }).select().single();
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    setSel(data.id); load();
  };
  const toggleActive = async () => {
    const { error } = await sb.from('erp_roles').update({ active: !role.active }).eq('id', role.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    load();
  };
  return (
    <div className="card">
      <div className="toolbar">
        <label htmlFor="role_sel" className="sr">{t('roles')}</label>
        <select id="role_sel" value={sel} onChange={(ev) => setSel(ev.target.value)}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}{r.active ? '' : ' (' + t('inactive') + ')'}</option>)}</select>
        {role && <span className="muted small">{role.description}</span>}
        <div className="spacer" />
        {admin && role && <button className="btn ghost" onClick={toggleActive}>{role.active ? t('inactive') : t('active')}</button>}
        {admin && <button className="btn primary" onClick={addRole}><Plus size={16} aria-hidden="true" /> {t('new_role')}</button>}
      </div>
      {full ? <p className="muted">✓ {e('action', 'admin')} · {t('all')}</p> : (
        <div className="table-wrap"><table className="tbl matrix">
          <thead><tr><th>{t('module')}</th>{ACTIONS.map((a) => <th key={a}>{e('action', a)}</th>)}</tr></thead>
          <tbody>{MODULES.map((m) => <tr key={m}><td className="strong">{e('module', m)}</td>{ACTIONS.map((a) => <td key={a}><input type="checkbox" aria-label={e('module', m) + ' · ' + e('action', a)} checked={has(m, a)} disabled={!admin} onChange={() => flip(m, a)} /></td>)}</tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}

function Audit() {
  const { t, lang, company, members } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { sb.from('erp_audit_log').select('*').eq('company_id', company.id).order('at', { ascending: false }).limit(300).then(({ data }) => setRows(data || [])); }, []);
  if (!rows) return <Empty text={t('loading')} />;
  const who = (uid: string) => (uid ? members.find((m) => m.user_id === uid)?.full_name || uid.slice(0, 8) : 'sistema');
  const label = (r: any) => { const x = r.new_data || r.old_data || {}; return x.name || x.title || x.subject || x.full_name || x.email || x.module && `${x.module}:${x.action}` || r.row_id?.slice(0, 8); };
  return (
    <div className="card"><div className="table-wrap"><table className="tbl">
      <thead><tr><th>{t('when')}</th><th>{t('actor')}</th><th>{t('table')}</th><th>{t('op')}</th><th>{t('details')}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td className="nowrap">{fmtDateTime(lang, r.at)}</td><td>{who(r.actor)}</td><td>{r.table_name.replace('erp_', '')}</td><td><Badge tone={r.action === 'DELETE' ? 'red' : r.action === 'INSERT' ? 'green' : 'blue'}>{r.action}</Badge></td><td>{label(r)}</td></tr>)}</tbody>
    </table></div></div>
  );
}

function Demo() {
  const { t, company, me, depts, toast, reloadRefs } = useApp();
  const [busy, setBusy] = useState(false);
  const dep = (c: string) => depts.find((d) => d.code === c)?.id;
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const load = async () => {
    setBusy(true);
    try {
      const cid = company.id, D = { company_id: cid, is_demo: true };
      const cl = await sb.from('erp_clients').insert([
        { ...D, name: '[DEMO] Panificadora Ejemplo S.L.', sector: 'Alimentación', city: 'Madrid', status: 'active', email: 'compras@ejemplo.test', owner_member_id: me.id },
        { ...D, name: '[DEMO] Envases Norte S.A.', sector: 'Packaging', city: 'Bilbao', status: 'lead', owner_member_id: me.id },
        { ...D, name: '[DEMO] Metalúrgica Sur', sector: 'Metal', city: 'Sevilla', status: 'lead' },
      ]).select();
      if (cl.error) throw cl.error;
      const c0 = cl.data![0].id;
      const steps = [
        sb.from('erp_contacts').insert([{ ...D, client_id: c0, name: '[DEMO] Laura Gómez', role: 'Jefa de mantenimiento', email: 'laura@ejemplo.test' }]),
        sb.from('erp_inbox').insert([
          { ...D, channel: 'phone', subject: '[DEMO] Máquina embolsadora parada, alarma del variador', from_name: 'Laura Gómez', client_id: c0, priority: 'urgent', due_date: day(1) },
          { ...D, channel: 'email', subject: '[DEMO] Solicitan presupuesto de mantenimiento preventivo anual', from_name: 'Envases Norte', priority: 'medium' },
          { ...D, channel: 'email', subject: '[DEMO] Factura pendiente de octubre', priority: 'high' },
        ]),
        sb.from('erp_events').insert([
          { ...D, title: '[DEMO] Visita técnica Panificadora Ejemplo', kind: 'visit', starts_at: new Date(Date.now() + 2 * 864e5).toISOString(), location: 'Madrid', client_id: c0, attendees: [me.id] },
          { ...D, title: '[DEMO] Reunión comercial Envases Norte', kind: 'meeting', attendees: [], starts_at: new Date(Date.now() + 4 * 864e5).toISOString(), location: 'Online' },
        ]),
        sb.from('erp_contracts').insert([{ ...D, title: '[DEMO] Contrato de mantenimiento preventivo', counterparty_type: 'client', client_id: c0, start_date: day(-345), end_date: day(20), value: 12000, status: 'active', notice_days: 30 }]),
        sb.from('erp_suppliers').insert([{ ...D, name: '[DEMO] Distribuidor Eléctrico Centro', category: 'Material eléctrico', rating: 4 }]),
        sb.from('erp_assets').insert([{ ...D, name: '[DEMO] Furgoneta de servicio', category: 'Vehículo', location: 'Madrid', status: 'in_use', responsible_member_id: me.id }]),
        sb.from('erp_documents').insert([{ ...D, title: '[DEMO] Certificado de seguro de responsabilidad civil', folder: 'legal', expires_at: day(60) }]),
        sb.from('erp_tasks').insert([
          { ...D, title: '[DEMO] Enviar informe de la última intervención', department_id: dep('J'), assignee_member_id: me.id, priority: 'high', requires_approval: false, due_date: day(-2) },
          { ...D, title: '[DEMO] Aprobar compra de repuestos', department_id: dep('H'), assignee_member_id: me.id, priority: 'medium', due_date: day(3), requires_approval: true },
        ]),
      ];
      for (const s of steps) { const r = await s; if (r.error) throw r.error; }
      // ===== Fase 2 =====
      const one = async (q: any) => { const r = await q; if (r.error) throw r.error; return r.data; };
      const sup = await one(sb.from('erp_suppliers').insert({ ...D, name: '[DEMO] Suministros Industriales Norte', category: 'Repuestos', rating: 5 }).select().single());
      const acc = await one(sb.from('erp_fin_accounts').insert({ ...D, name: '[DEMO] Cuenta corriente', kind: 'bank', opening_balance: 8000 }).select().single());
      await one(sb.from('erp_fin_accounts').insert({ ...D, name: '[DEMO] Caja', kind: 'cash', opening_balance: 300 }));
      const its = await one(sb.from('erp_items').insert([
        { ...D, sku: 'DEMO-CT25', name: '[DEMO] Contactor 25 A 230 V', category: 'Eléctrico', unit: 'un', min_stock: 4, sale_price: 48, supplier_id: sup.id, location: 'A-01' },
        { ...D, sku: 'DEMO-VF22', name: '[DEMO] Variador 2,2 kW', category: 'Accionamientos', unit: 'un', min_stock: 1, sale_price: 420, supplier_id: sup.id, location: 'A-02' },
        { ...D, sku: 'DEMO-SNS', name: '[DEMO] Sensor inductivo M18', category: 'Sensores', unit: 'un', min_stock: 6, sale_price: 32, supplier_id: sup.id, location: 'B-04' },
      ]).select());
      const po = await one(sb.from('erp_purchase_orders').insert({ ...D, supplier_id: sup.id, expected_date: day(-5), order_date: day(-12) }).select().single());
      await one(sb.from('erp_po_lines').insert([
        { company_id: cid, po_id: po.id, item_id: its[0].id, description: its[0].name.replace('[DEMO] ', ''), qty: 10, unit_price: 22, vat_rate: 21, position: 0 },
        { company_id: cid, po_id: po.id, item_id: its[1].id, description: its[1].name.replace('[DEMO] ', ''), qty: 2, unit_price: 260, vat_rate: 21, position: 1 },
        { company_id: cid, po_id: po.id, item_id: its[2].id, description: its[2].name.replace('[DEMO] ', ''), qty: 8, unit_price: 14, vat_rate: 21, position: 2 },
      ]));
      await one(sb.from('erp_purchase_orders').update({ status: 'sent' }).eq('id', po.id));
      await one(sb.rpc('erp_po_receive', { p_po: po.id, p_lines: null }));
      await one(sb.from('erp_stock_movements').insert({ ...D, item_id: its[2].id, kind: 'out', qty: 3, reason: 'Consumo en intervención' }));
      const pinv = await one(sb.rpc('erp_po_to_invoice', { p_po: po.id }));
      await one(sb.from('erp_invoices').update({ number: 'SIN-2026-118', status: 'issued', due_date: day(25) }).eq('id', pinv));
      const camp = await one(sb.from('erp_campaigns').insert({ ...D, name: '[DEMO] LinkedIn · mantenimiento preventivo', channel: 'linkedin', status: 'active', start_date: day(-40), budget: 600, spent: 380, goal: 'Leads de fábricas de alimentación' }).select().single());
      const opps = await one(sb.from('erp_opportunities').insert([
        { ...D, title: '[DEMO] Contrato anual de mantenimiento', client_id: c0, stage: 'negotiation', value: 12000, expected_close: day(20), owner_member_id: me.id, campaign_id: camp.id },
        { ...D, title: '[DEMO] Retrofit cuadro eléctrico línea 2', client_id: cl.data![1].id, stage: 'proposal', value: 8500, expected_close: day(35), owner_member_id: me.id, campaign_id: camp.id },
        { ...D, title: '[DEMO] Diagnóstico de variadores', client_id: cl.data![2].id, stage: 'qualified', value: 1800, expected_close: day(15), campaign_id: camp.id },
        { ...D, title: '[DEMO] Programación PLC envasadora', client_id: c0, stage: 'won', value: 3200, owner_member_id: me.id },
      ]).select());
      const q = await one(sb.from('erp_quotes').insert({ ...D, client_id: cl.data![1].id, opportunity_id: opps[1].id, title: 'Retrofit cuadro eléctrico línea 2', terms: '50% al aceptar, 50% a la entrega. Garantía 12 meses.' }).select().single());
      await one(sb.from('erp_quote_lines').insert([
        { company_id: cid, quote_id: q.id, description: 'Cuadro eléctrico nuevo con protecciones', qty: 1, unit_price: 5200, vat_rate: 21, position: 0 },
        { company_id: cid, quote_id: q.id, item_id: its[1].id, description: 'Variador 2,2 kW', qty: 2, unit_price: 420, vat_rate: 21, position: 1 },
        { company_id: cid, quote_id: q.id, description: 'Mano de obra y puesta en marcha (h)', qty: 32, unit_price: 45, vat_rate: 21, position: 2 },
      ]));
      await one(sb.from('erp_quotes').update({ status: 'sent' }).eq('id', q.id));
      const inv = await one(sb.from('erp_invoices').insert({ ...D, direction: 'sale', client_id: c0, issue_date: day(-35), due_date: day(-5) }).select().single());
      await one(sb.from('erp_invoice_lines').insert([
        { company_id: cid, invoice_id: inv.id, description: 'Programación PLC envasadora', qty: 1, unit_price: 3200, vat_rate: 21, position: 0 },
        { company_id: cid, invoice_id: inv.id, item_id: its[0].id, description: 'Contactor 25 A 230 V', qty: 2, unit_price: 48, vat_rate: 21, position: 1 },
      ]));
      await one(sb.from('erp_invoices').update({ status: 'issued' }).eq('id', inv.id));
      await one(sb.from('erp_fin_transactions').insert({ ...D, account_id: acc.id, date: day(-20), kind: 'income', amount: 2000, category: 'sales', description: 'Cobro parcial', invoice_id: inv.id }));
      await one(sb.from('erp_fin_transactions').insert([
        { ...D, account_id: acc.id, date: day(-28), kind: 'expense', amount: 950, category: 'rent', description: 'Alquiler taller' },
        { ...D, account_id: acc.id, date: day(-15), kind: 'expense', amount: 120, category: 'software', description: 'Licencias software' },
        { ...D, account_id: acc.id, date: day(-60), kind: 'income', amount: 1500, category: 'services', description: 'Servicio de diagnóstico' },
      ]));
      await one(sb.from('erp_hr_records').upsert({ ...D, member_id: me.id, job_title: 'Director general', department_id: dep('A'), contract_type: 'indefinite', start_date: '2020-01-01', weekly_hours: 40, vacation_days: 22 }, { onConflict: 'member_id', ignoreDuplicates: true }));
      await one(sb.from('erp_leave_requests').insert({ ...D, member_id: me.id, kind: 'vacation', start_date: day(30), end_date: day(34), reason: 'Vacaciones de prueba' }));
      toast(t('saved')); await reloadRefs();
    } catch (err) { toast(errMsg(err), 'err'); }
    setBusy(false);
  };
  const clear = async () => {
    if (!confirm(t('clear_demo') + '?')) return;
    setBusy(true);
    const { data, error } = await sb.rpc('erp_clear_demo', { p_company: company.id });
    setBusy(false);
    if (error) { toast(errMsg(error), 'err'); return; }
    toast(t('deleted') + ': ' + data); await reloadRefs();
  };
  return (
    <div className="card">
      <p>{t('demo_hint')}</p>
      <div className="form-actions start">
        <button className="btn" disabled={busy} onClick={load}><Database size={16} aria-hidden="true" /> {t('load_demo')}</button>
        <button className="btn ghost danger" disabled={busy} onClick={clear}><Trash2 size={16} aria-hidden="true" /> {t('clear_demo')}</button>
      </div>
    </div>
  );
}
