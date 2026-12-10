import React, { useEffect, useMemo, useState } from 'react';
import { Globe2, Pencil } from 'lucide-react';
import { sb, errMsg } from '../supabase';
import { useApp, Empty, Modal, Badge } from '../ui';
import { fmtDate, fmtDateTime, fmtMoney } from '../i18n';

/** Painel do dono da plataforma: empresas clientes, planos e situação (sem acesso aos dados delas). */
export default function Platform() {
  const { t, e, lang, toast } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(null);
  const load = async () => {
    const [a, b] = await Promise.all([sb.rpc('erp_platform_companies'), sb.from('erp_plans').select('*').order('sort')]);
    if (a.error) { toast(errMsg(a.error), 'err'); setRows([]); return; }
    setRows(a.data || []); setPlans(b.data || []);
  };
  useEffect(() => { load(); }, []);
  const k = useMemo(() => {
    const r = rows || [];
    const mrr = r.filter((x) => x.status === 'active').reduce((s, x) => s + Number(plans.find((p) => p.code === x.plan)?.price_month || 0), 0);
    return { total: r.length, trial: r.filter((x) => x.status === 'trial').length, active: r.filter((x) => x.status === 'active' && x.plan !== 'internal').length, mrr };
  }, [rows, plans]);
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const { error } = await sb.rpc('erp_platform_update', { p_company: edit.id, p_plan: edit.plan, p_status: edit.status, p_trial_days: edit.extend ? Number(edit.extend) : null, p_paid_until: edit.paid_until || null, p_max_users: edit.max_users ? Number(edit.max_users) : null });
    if (error) { toast(errMsg(error), 'err'); return; }
    toast(t('saved')); setEdit(null); load();
  };
  const tone = (s: string) => ({ trial: 'gold', active: 'green', suspended: 'red', cancelled: 'grey' } as any)[s] || 'grey';
  return (
    <div className="page">
      <div className="page-head"><h1><Globe2 size={22} aria-hidden="true" className="gold" /> {t('m_platform')}</h1></div>
      <p className="hint-bar">{t('platform_note')}</p>
      <div className="kpis">
        <div className="kpi static"><span className="kpi-v sm">{k.total}</span><span className="kpi-l">{t('companies')}</span></div>
        <div className="kpi static"><span className="kpi-v sm">{k.trial}</span><span className="kpi-l">{e('company_status', 'trial')}</span></div>
        <div className="kpi static"><span className="kpi-v sm">{k.active}</span><span className="kpi-l">{e('company_status', 'active')}</span></div>
        <div className="kpi static"><span className="kpi-v sm">{fmtMoney(lang, k.mrr)}</span><span className="kpi-l">{t('mrr')}</span></div>
      </div>
      <div className="card">{rows === null ? <Empty text={t('loading')} /> : rows.length === 0 ? <Empty /> : <div className="table-wrap"><table className="tbl">
        <thead><tr><th>{t('company')}</th><th>{t('owner_email')}</th><th>{t('plan')}</th><th>{t('status')}</th><th>{t('trial_ends')}</th><th>{t('paid_until')}</th><th className="num">{t('users')}</th><th>{t('last_activity')}</th><th /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}>
          <td className="strong">{r.name}<br /><span className="muted small">{fmtDate(lang, r.created_at)}</span></td><td className="small">{r.owner_email}</td>
          <td>{plans.find((p) => p.code === r.plan)?.name || r.plan}</td><td><Badge tone={tone(r.status)}>{e('company_status', r.status)}</Badge></td>
          <td className={r.status === 'trial' && r.trial_ends_at && new Date(r.trial_ends_at) < new Date() ? 'txt-red' : ''}>{r.trial_ends_at ? fmtDate(lang, r.trial_ends_at) : '—'}</td>
          <td>{fmtDate(lang, r.paid_until)}</td><td className="num">{r.users}{r.max_users ? ' / ' + r.max_users : ''}</td><td className="small">{r.last_activity ? fmtDateTime(lang, r.last_activity) : '—'}</td>
          <td className="act">{r.plan !== 'internal' && <button className="icon-btn" aria-label={t('edit')} onClick={() => setEdit({ ...r, extend: '' })}><Pencil size={16} /></button>}</td>
        </tr>)}</tbody></table></div>}</div>
      <div className="card"><h2 className="card-title">{t('plans')}</h2><table className="tbl"><tbody>{plans.map((p) => <tr key={p.code}><td className="strong">{p.name}</td><td className="num">{fmtMoney(lang, p.price_month, p.currency)}{t('per_month')}</td><td>{t('users_up_to').replace('{n}', p.max_users)}</td><td className="muted small">{p.description}</td></tr>)}</tbody></table></div>
      {edit && <Modal title={edit.name} onClose={() => setEdit(null)}>
        <form className="form" onSubmit={save}>
          <div className="grid-form">
            <div className="field"><label htmlFor="pf_p">{t('plan')}</label><select id="pf_p" value={edit.plan} onChange={(ev) => setEdit({ ...edit, plan: ev.target.value })}><option value="trial">Trial</option>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</select></div>
            <div className="field"><label htmlFor="pf_s">{t('status')}</label><select id="pf_s" value={edit.status} onChange={(ev) => setEdit({ ...edit, status: ev.target.value })}>{['trial', 'active', 'suspended', 'cancelled'].map((s) => <option key={s} value={s}>{e('company_status', s)}</option>)}</select></div>
            <div className="field"><label htmlFor="pf_e">{t('extend_trial')}</label><input id="pf_e" type="number" min="1" max="365" value={edit.extend} onChange={(ev) => setEdit({ ...edit, extend: ev.target.value })} /></div>
            <div className="field"><label htmlFor="pf_u">{t('paid_until')}</label><input id="pf_u" type="date" value={edit.paid_until || ''} onChange={(ev) => setEdit({ ...edit, paid_until: ev.target.value })} /></div>
            <div className="field"><label htmlFor="pf_m">{t('max_users')}</label><input id="pf_m" type="number" min="1" value={edit.max_users || ''} onChange={(ev) => setEdit({ ...edit, max_users: ev.target.value })} /></div>
          </div>
          <div className="form-actions"><button type="button" className="btn ghost" onClick={() => setEdit(null)}>{t('cancel')}</button><button className="btn primary">{t('save')}</button></div>
        </form>
      </Modal>}
    </div>
  );
}
