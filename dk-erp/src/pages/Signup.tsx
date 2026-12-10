import React, { useEffect, useState } from 'react';
import { LogOut, Building2 } from 'lucide-react';
import { sb, errMsg } from '../supabase';
import { Lang, fmtMoney } from '../i18n';
import { makeT } from '../ui';

/** Cadastro self-service: a pessoa logada cria a própria empresa com 14 dias de teste. */
export function CreateCompany({ lang, setLang, LangSwitch, email, first, onCancel, onCreated }: {
  lang: Lang; setLang: (l: Lang) => void; LangSwitch: any; email: string; first: boolean; onCancel?: () => void; onCreated: (id: string) => void;
}) {
  const { t, e } = makeT(lang);
  const [f, setF] = useState({ name: '', full: '', country: 'ES', currency: 'EUR', lang });
  const [plans, setPlans] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { sb.from('erp_plans').select('*').order('sort').then(({ data }) => setPlans(data || [])); }, []);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true); setErr('');
    const { data, error } = await sb.rpc('erp_create_company', { p_name: f.name, p_country: f.country, p_currency: f.currency, p_lang: f.lang, p_full_name: f.full });
    setBusy(false);
    if (error) { setErr(errMsg(error)); return; }
    onCreated(data as string);
  };
  return (
    <div className="login-wrap">
      <div className="signup">
        <form className="login card" onSubmit={submit}>
          <div className="logo"><span className="logo-mark">DK</span><span><b>DK INDUSTRIAL 4.0</b></span></div>
          <h1><Building2 size={20} aria-hidden="true" /> {t('create_company')}</h1>
          <p className="muted small">{t('create_company_sub')}</p>
          <div className="field"><label htmlFor="cc_n">{t('company_name')}<span className="req"> *</span></label><input id="cc_n" required minLength={2} maxLength={120} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} /></div>
          <div className="field"><label htmlFor="cc_f">{t('your_name')}</label><input id="cc_f" maxLength={120} value={f.full} onChange={(ev) => setF({ ...f, full: ev.target.value })} /></div>
          <div className="grid-form">
            <div className="field"><label htmlFor="cc_c">{t('country')}</label><select id="cc_c" value={f.country} onChange={(ev) => setF({ ...f, country: ev.target.value })}>{[['ES', 'España'], ['PT', 'Portugal'], ['BR', 'Brasil'], ['MX', 'México'], ['FR', 'France'], ['IT', 'Italia'], ['DE', 'Deutschland'], ['GB', 'United Kingdom'], ['US', 'United States'], ['PL', 'Polska']].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div className="field"><label htmlFor="cc_m">{t('currency')}</label><select id="cc_m" value={f.currency} onChange={(ev) => setF({ ...f, currency: ev.target.value })}>{['EUR', 'USD', 'BRL', 'GBP', 'CHF', 'MXN', 'PLN'].map((k) => <option key={k} value={k}>{e('currency', k)}</option>)}</select></div>
            <div className="field"><label htmlFor="cc_l">{t('language')}</label><select id="cc_l" value={f.lang} onChange={(ev) => setF({ ...f, lang: ev.target.value as Lang })}><option value="es">Español</option><option value="pt">Português</option><option value="en">English</option></select></div>
          </div>
          {err && <p className="msg err" role="status">{err}</p>}
          <button className="btn primary block" disabled={busy}>{busy ? t('loading') : t('create_company')}</button>
          {onCancel && <button type="button" className="btn ghost block" onClick={onCancel}>{t('cancel')}</button>}
          {first && <p className="hint">{t('or_invited')} <b>{email}</b></p>}
          <div className="login-links"><LangSwitch lang={lang} setLang={setLang} /><button type="button" className="link" onClick={() => sb.auth.signOut()}><LogOut size={14} aria-hidden="true" /> {t('logout')}</button></div>
        </form>
        {plans.length > 0 && <div className="plans">
          <h2>{t('plans')}</h2>
          {plans.map((p) => <div key={p.code} className="plan card"><div className="plan-top"><b>{p.name}</b><span className="plan-price">{fmtMoney(lang, p.price_month, p.currency)}<small>{t('per_month')}</small></span></div><p className="small muted">{t('users_up_to').replace('{n}', p.max_users)} · {p.description}</p></div>)}
        </div>}
      </div>
    </div>
  );
}
