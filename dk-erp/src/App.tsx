import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Inbox, ListChecks, Users, Building2, Network, ShieldCheck, Sparkles, LogOut, Menu, Landmark, Target, Megaphone, UserCog, ShoppingCart, Package, CircleUser, Wrench, FolderKanban, Cpu, Bot, FileBarChart } from 'lucide-react';
import { sb, Perms, can, errMsg } from './supabase';
import { Lang, detectLang } from './i18n';
import { AppCtx, makeT, useToastState } from './ui';
import Dashboard from './pages/Dashboard';
import Secretariat from './pages/Secretariat';
import Tasks from './pages/Tasks';
import Clients from './pages/Clients';
import Admin from './pages/Admin';
import Org from './pages/Org';
import UsersPage from './pages/Users';
import Finance from './pages/Finance';
import Sales from './pages/Sales';
import Marketing from './pages/Marketing';
import HR from './pages/HR';
import Purchasing from './pages/Purchasing';
import Inventory from './pages/Inventory';
import Me from './pages/Me';
import Maintenance, { EquipmentByToken } from './pages/Maintenance';
import Projects from './pages/Projects';
import Automation from './pages/Automation';
import Portal from './pages/Portal';
import AI from './pages/AI';
import Reports from './pages/Reports';
import { NotificationBell } from './notify';

const ROUTES = [
  { id: 'dashboard', mod: 'dashboard', icon: LayoutDashboard, label: 'm_dashboard', C: Dashboard },
  { id: 'ai', mod: null, icon: Bot, label: 'm_ai', C: AI },
  { id: 'reports', mod: 'dashboard', icon: FileBarChart, label: 'm_reports', C: Reports },
  { id: 'secretariat', mod: 'secretariat', icon: Inbox, label: 'm_secretariat', C: Secretariat },
  { id: 'tasks', mod: 'tasks', icon: ListChecks, label: 'm_tasks', C: Tasks },
  { id: 'clients', mod: 'clients', icon: Users, label: 'm_clients', C: Clients },
  { id: 'admin', mod: 'admin', icon: Building2, label: 'm_admin', C: Admin },
  { id: 'finance', mod: 'finance', icon: Landmark, label: 'm_finance', C: Finance },
  { id: 'sales', mod: 'sales', icon: Target, label: 'm_sales', C: Sales },
  { id: 'marketing', mod: 'marketing', icon: Megaphone, label: 'm_marketing', C: Marketing },
  { id: 'purchasing', mod: 'purchasing', icon: ShoppingCart, label: 'm_purchasing', C: Purchasing },
  { id: 'inventory', mod: 'inventory', icon: Package, label: 'm_inventory', C: Inventory },
  { id: 'maintenance', mod: 'maintenance', icon: Wrench, label: 'm_maintenance', C: Maintenance },
  { id: 'engineering', mod: 'engineering', icon: FolderKanban, label: 'm_engineering', C: Projects },
  { id: 'automation', mod: 'automation', icon: Cpu, label: 'm_automation', C: Automation },
  { id: 'hr', mod: 'hr', icon: UserCog, label: 'm_hr', C: HR },
  { id: 'org', mod: null, icon: Network, label: 'm_org', C: Org },
  { id: 'users', mod: 'users', icon: ShieldCheck, label: 'm_users', C: UsersPage },
  { id: 'me', mod: null, icon: CircleUser, label: 'm_me', C: Me },
  { id: 'soon', mod: null, icon: Sparkles, label: 'm_soon', C: Soon },
];

function Logo() {
  return <div className="logo"><span className="logo-mark">DK</span><span><b>DK INDUSTRIAL 4.0</b></span></div>;
}

function LangSwitch({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return <div className="langs" role="group" aria-label="Idioma">{(['pt', 'es', 'en'] as Lang[]).map((l) => <button key={l} className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>;
}

function Login({ lang, setLang, recovery }: { lang: Lang; setLang: (l: Lang) => void; recovery: boolean }) {
  const { t } = makeT(lang);
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>(recovery ? 'reset' : 'in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ kind: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true); setMsg(null);
    try {
      if (mode === 'in') { const { error } = await sb.auth.signInWithPassword({ email, password: pw }); if (error) throw error; }
      else if (mode === 'up') {
        const { data, error } = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        if (!data.session) setMsg({ kind: 'ok', text: t('check_email') });
      } else {
        const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error;
        location.hash = ''; location.reload();
      }
    } catch (err) { setMsg({ kind: 'err', text: errMsg(err) }); }
    setBusy(false);
  };
  const forgot = async () => {
    if (!email) { setMsg({ kind: 'err', text: t('email') + ' · ' + t('required') }); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    setMsg(error ? { kind: 'err', text: errMsg(error) } : { kind: 'ok', text: t('reset_sent') });
  };
  return (
    <div className="login-wrap">
      <form className="login card" onSubmit={submit}>
        <Logo />
        <p className="muted">{t('app_sub')}</p>
        <h1>{mode === 'reset' ? t('set_password') : mode === 'up' ? t('signup_btn') : t('login_title')}</h1>
        {mode !== 'reset' && <div className="field"><label htmlFor="l_email">{t('email')}</label><input id="l_email" type="email" autoComplete="email" required value={email} onChange={(ev) => setEmail(ev.target.value)} /></div>}
        <div className="field"><label htmlFor="l_pw">{mode === 'reset' ? t('new_password') : t('password')}</label><input id="l_pw" type="password" minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required value={pw} onChange={(ev) => setPw(ev.target.value)} /></div>
        {msg && <p className={'msg ' + msg.kind} role="status">{msg.text}</p>}
        <button className="btn primary block" disabled={busy}>{mode === 'reset' ? t('save') : mode === 'up' ? t('signup_btn') : t('login_btn')}</button>
        {mode !== 'reset' && <div className="login-links">
          {mode === 'in' ? <button type="button" className="link" onClick={() => { setMode('up'); setMsg(null); }}>{t('signup_btn')}</button> : <button type="button" className="link" onClick={() => { setMode('in'); setMsg(null); }}>{t('login_btn')}</button>}
          <button type="button" className="link" onClick={forgot}>{t('forgot')}</button>
        </div>}
        {mode === 'up' && <p className="hint">{t('have_invite')}</p>}
        <LangSwitch lang={lang} setLang={setLang} />
      </form>
    </div>
  );
}

function Soon() {
  const ctx = React.useContext(AppCtx);
  const L = ctx.lang;
  const items: [string, string, string, number][] = [
    ['DK AI: assistente que responde com os dados da empresa que o usuário pode ver', 'DK AI: asistente que responde con los datos de la empresa que el usuario puede ver', 'DK AI: assistant over the company data the user may see', 4],
    ['Relatórios em PDF agendados e automações configuráveis', 'Informes PDF programados y automatizaciones configurables', 'Scheduled PDF reports and configurable automations', 4],
    ['Integrações: Gmail, Google Calendar, WhatsApp Business', 'Integraciones: Gmail, Google Calendar, WhatsApp Business', 'Integrations: Gmail, Google Calendar, WhatsApp Business', 4],
    ['App móvel, filiais, várias moedas e venda como SaaS', 'App móvil, sucursales, varias monedas y venta como SaaS', 'Mobile app, branches, multi-currency, SaaS', 5],
  ];
  const i = L === 'pt' ? 0 : L === 'es' ? 1 : 2;
  return (
    <div className="page">
      <div className="page-head"><h1>{ctx.t('m_soon')}</h1></div>
      <div className="card"><p className="muted">{ctx.t('phase_soon')}</p><ol className="soon">{items.map((x, k) => <li key={k}><span className="badge b-grey">Fase {x[3]}</span> {x[i]}</li>)}</ol></div>
    </div>
  );
}

export default function App() {
  const [lang, setLangS] = useState<Lang>(detectLang());
  const setLang = (l: Lang) => { localStorage.setItem('dk_erp_lang', l); setLangS(l); document.documentElement.lang = l; };
  const [session, setSession] = useState<any>(undefined);
  const [recovery, setRecovery] = useState(false);
  const [boot, setBoot] = useState<any>(null);
  const [refs, setRefs] = useState<any>({ depts: [], members: [], clients: [], suppliers: [], items: [], accounts: [], campaigns: [], opps: [], equipment: [], projects: [] });
  const [route, setRoute] = useState<string>(() => location.hash.replace('#/', '') || 'dashboard');
  const [nav, setNav] = useState(false);
  const { toast, view: toasts } = useToastState();
  const { t, e } = makeT(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setRecovery(true); setSession(s); });
    const h = () => { const r = location.hash.replace('#/', ''); if (r && !r.includes('access_token')) setRoute(r); };
    window.addEventListener('hashchange', h);
    return () => { data.subscription.unsubscribe(); window.removeEventListener('hashchange', h); };
  }, []);

  const reloadRefs = useCallback(async (cid?: string) => {
    const id = cid || boot?.company?.id; if (!id) return;
    const [d, m, c, s, it, ac, cp, op, eq, pj] = await Promise.all([
      sb.from('erp_departments').select('*').eq('company_id', id).order('code'),
      sb.from('erp_members').select('*').eq('company_id', id).order('full_name'),
      sb.from('erp_clients').select('id,name,is_demo').eq('company_id', id).order('name'),
      sb.from('erp_suppliers').select('id,name,is_demo').eq('company_id', id).order('name'),
      sb.from('erp_items').select('id,sku,name,unit,sale_price,avg_cost,stock,active').eq('company_id', id).order('name'),
      sb.from('erp_fin_accounts').select('id,name,active,kind').eq('company_id', id).order('name'),
      sb.from('erp_campaigns').select('id,name').eq('company_id', id).order('created_at', { ascending: false }),
      sb.from('erp_opportunities').select('id,title,client_id,stage').eq('company_id', id).order('created_at', { ascending: false }).limit(500),
      sb.from('erp_equipment').select('id,code,name,client_id,status,hours_per_day').eq('company_id', id).order('code'),
      sb.from('erp_projects').select('id,code,name,client_id,status').eq('company_id', id).order('created_at', { ascending: false }).limit(500),
    ]);
    setRefs({ depts: d.data || [], members: m.data || [], clients: c.data || [], suppliers: s.data || [], items: it.data || [], accounts: ac.data || [], campaigns: cp.data || [], opps: op.data || [], equipment: eq.data || [], projects: pj.data || [] });
  }, [boot?.company?.id]);

  useEffect(() => {
    if (!session) { setBoot(null); return; }
    (async () => {
      setBoot({ loading: true });
      await sb.rpc('erp_claim_membership');
      const { data: comps } = await sb.from('erp_companies').select('*').order('created_at').limit(1);
      const company = comps?.[0];
      if (!company) {
        const { data: pm } = await sb.rpc('erp_portal_me');
        if (pm && pm.length) { setBoot({ portal: pm[0] }); return; }
        setBoot({ none: true }); return;
      }
      const [{ data: me }, { data: p }] = await Promise.all([
        sb.from('erp_members').select('*').eq('company_id', company.id).eq('user_id', session.user.id).maybeSingle(),
        sb.rpc('erp_my_permissions', { p_company: company.id }),
      ]);
      if (!me || me.status !== 'active') {
        const { data: pm } = await sb.rpc('erp_portal_me');
        if (pm && pm.length) { setBoot({ portal: { ...pm[0], company_name: company.name } }); return; }
        setBoot({ none: true }); return;
      }
      const perms: Perms = { owner: !!me.is_owner, set: new Set((p || []).map((x: any) => `${x.module}:${x.action}`)) };
      setBoot({ company, me, perms });
      await reloadRefs(company.id);
    })();
  }, [session?.user?.id]);

  const go = (r: string) => { location.hash = '#/' + r; setRoute(r); setNav(false); window.scrollTo(0, 0); };

  if (session === undefined) return <div className="splash">…</div>;
  if (!session || recovery) return <Login lang={lang} setLang={(l) => setLang(l)} recovery={recovery} />;
  if (!boot || boot.loading) return <div className="splash">{t('loading')}</div>;
  if (boot.portal) return <Portal me={boot.portal} lang={lang} setLang={setLang} Lang={LangSwitch} />;
  if (boot.none) return (
    <div className="login-wrap"><div className="login card"><Logo /><h1>{t('no_access')}</h1><p>{t('no_access_txt')}</p><p className="strong">{session.user.email}</p>
      <button className="btn ghost block" onClick={() => sb.auth.signOut()}><LogOut size={16} aria-hidden="true" /> {t('logout')}</button><LangSwitch lang={lang} setLang={setLang} /></div></div>
  );

  const visible = ROUTES.filter((r) => !r.mod || can(boot.perms, r.mod, 'view'));
  const qrToken = route.startsWith('eq/') ? route.slice(3) : null;
  const cur = visible.find((r) => r.id === route) || (qrToken ? { id: 'eq', icon: Wrench, label: 'equipment_one', C: () => <EquipmentByToken token={qrToken} /> } as any : visible[0]);
  const ctx = { lang, t, e, company: boot.company, me: boot.me, perms: boot.perms, userId: session.user.id, ...refs, reloadRefs: () => reloadRefs(), toast, go };
  const Page = cur.C;

  return (
    <AppCtx.Provider value={ctx}>
      <div className={'shell' + (nav ? ' nav-open' : '')}>
        <aside className="side">
          <div className="side-top"><Logo /><NotificationBell dark /></div>
          <nav aria-label="Menu">{visible.map((r) => { const I = r.icon; return <a key={r.id} href={'#/' + r.id} className={cur.id === r.id ? 'on' : ''} aria-current={cur.id === r.id ? 'page' : undefined} onClick={(ev) => { ev.preventDefault(); go(r.id); }}><I size={18} aria-hidden="true" /> {t(r.label)}</a>; })}</nav>
          <div className="side-foot">
            <div className="me"><span className="avatar" aria-hidden="true">{(boot.me.full_name || '?').slice(0, 1)}</span><span><b>{boot.me.full_name}</b><br /><span className="small">{boot.me.email}</span></span></div>
            <LangSwitch lang={lang} setLang={setLang} />
            <button className="btn side-btn" onClick={() => sb.auth.signOut()}><LogOut size={16} aria-hidden="true" /> {t('logout')}</button>
          </div>
        </aside>
        <div className="scrim" onClick={() => setNav(false)} />
        <main className="main">
          <header className="topbar"><button className="icon-btn menu-btn" aria-label="Menu" onClick={() => setNav(!nav)}><Menu size={20} /></button><span className="strong">{t(cur.label)}</span></header>
          <Page key={cur.id} />
        </main>
      </div>
      {toasts}
    </AppCtx.Provider>
  );
}
