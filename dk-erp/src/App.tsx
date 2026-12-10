import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Inbox, ListChecks, Users, Building2, Network, ShieldCheck, Sparkles, LogOut, Menu, Landmark, Target, Megaphone, UserCog, ShoppingCart, Package, CircleUser, Wrench, FolderKanban, Cpu, Bot, FileBarChart, Globe2, Download, Building } from 'lucide-react';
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
import Platform from './pages/Platform';
import { CreateCompany } from './pages/Signup';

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
  { id: 'platform', mod: null, icon: Globe2, label: 'm_platform', C: Platform },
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
        {mode === 'in' && <p className="hint">{t('try_free')}</p>}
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
  const [refs, setRefs] = useState<any>({ depts: [], members: [], clients: [], suppliers: [], items: [], accounts: [], campaigns: [], opps: [], equipment: [], projects: [], branches: [], fx: {} });
  const [route, setRoute] = useState<string>(() => location.hash.replace('#/', '') || 'dashboard');
  const [nav, setNav] = useState(false);
  const [creating, setCreating] = useState(false);
  const [branch, setBranchS] = useState('');
  const [installEv, setInstallEv] = useState<any>(null);
  const { toast, view: toasts } = useToastState();
  const { t, e } = makeT(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setRecovery(true); setSession(s); });
    const h = () => { const r = location.hash.replace('#/', ''); if (r && !r.includes('access_token')) setRoute(r); };
    window.addEventListener('hashchange', h);
    const bip = (ev: any) => { ev.preventDefault(); setInstallEv(ev); };
    window.addEventListener('beforeinstallprompt', bip);
    return () => { window.removeEventListener('beforeinstallprompt', bip); data.subscription.unsubscribe(); window.removeEventListener('hashchange', h); };
  }, []);

  const reloadRefs = useCallback(async (cid?: string) => {
    const id = cid || boot?.company?.id; if (!id) return;
    const [d, m, c, s, it, ac, cp, op, eq, pj, br, fx] = await Promise.all([
      sb.from('erp_departments').select('*').eq('company_id', id).order('code'),
      sb.from('erp_members').select('*').eq('company_id', id).order('full_name'),
      sb.from('erp_clients').select('id,name,is_demo').eq('company_id', id).order('name'),
      sb.from('erp_suppliers').select('id,name,is_demo').eq('company_id', id).order('name'),
      sb.from('erp_items').select('id,sku,name,unit,sale_price,avg_cost,stock,active').eq('company_id', id).order('name'),
      sb.from('erp_fin_accounts').select('id,name,active,kind,currency').eq('company_id', id).order('name'),
      sb.from('erp_campaigns').select('id,name').eq('company_id', id).order('created_at', { ascending: false }),
      sb.from('erp_opportunities').select('id,title,client_id,stage').eq('company_id', id).order('created_at', { ascending: false }).limit(500),
      sb.from('erp_equipment').select('id,code,name,client_id,status,hours_per_day').eq('company_id', id).order('code'),
      sb.from('erp_projects').select('id,code,name,client_id,status').eq('company_id', id).order('created_at', { ascending: false }).limit(500),
      sb.from('erp_branches').select('*').eq('company_id', id).order('name'),
      sb.from('erp_fx_rates').select('currency,rate_to_base,date').eq('company_id', id).order('date', { ascending: false }).limit(500),
    ]);
    const fxm: Record<string, number> = {};
    (fx.data || []).forEach((r: any) => { if (!(r.currency in fxm)) fxm[r.currency] = Number(r.rate_to_base); });
    setRefs({ depts: d.data || [], members: m.data || [], clients: c.data || [], suppliers: s.data || [], items: it.data || [], accounts: ac.data || [], campaigns: cp.data || [], opps: op.data || [], equipment: eq.data || [], projects: pj.data || [], branches: br.data || [], fx: fxm });
  }, [boot?.company?.id]);

  useEffect(() => {
    if (!session) { setBoot(null); return; }
    (async () => {
      setBoot({ loading: true });
      await sb.rpc('erp_claim_membership');
      const [{ data: mems }, { data: isAdmin }] = await Promise.all([
        sb.from('erp_members').select('*, erp_companies(*)').eq('user_id', session.user.id).eq('status', 'active'),
        sb.rpc('erp_is_platform_admin'),
      ]);
      const list = (mems || []).filter((x: any) => x.erp_companies).sort((a: any, b: any) => a.erp_companies.created_at < b.erp_companies.created_at ? -1 : 1);
      if (!list.length) {
        const { data: pm } = await sb.rpc('erp_portal_me');
        if (pm && pm.length) { setBoot({ portal: pm[0] }); return; }
        setBoot({ none: true, platformAdmin: !!isAdmin }); return;
      }
      const want = localStorage.getItem('dk_erp_company');
      const me = list.find((x: any) => x.company_id === want) || list[0];
      const company = me.erp_companies;
      const { data: p } = await sb.rpc('erp_my_permissions', { p_company: company.id });
      const perms: Perms = { owner: !!me.is_owner, set: new Set((p || []).map((x: any) => `${x.module}:${x.action}`)) };
      setBranchS(localStorage.getItem('dk_erp_branch_' + company.id) || '');
      setBoot({ company, me, perms, companies: list.map((x: any) => x.erp_companies), platformAdmin: !!isAdmin });
      await reloadRefs(company.id);
    })();
  }, [session?.user?.id, boot?.reload]);

  const go = (r: string) => { location.hash = '#/' + r; setRoute(r); setNav(false); window.scrollTo(0, 0); };

  if (session === undefined) return <div className="splash">…</div>;
  if (!session || recovery) return <Login lang={lang} setLang={(l) => setLang(l)} recovery={recovery} />;
  if (!boot || boot.loading) return <div className="splash">{t('loading')}</div>;
  if (boot.portal) return <Portal me={boot.portal} lang={lang} setLang={setLang} Lang={LangSwitch} />;
  const switchCompany = (id: string) => { localStorage.setItem('dk_erp_company', id); location.hash = '#/dashboard'; location.reload(); };
  if (boot.none || creating) return <CreateCompany lang={lang} setLang={setLang} LangSwitch={LangSwitch} email={session.user.email} first={!!boot.none}
    onCancel={boot.none ? undefined : () => setCreating(false)} onCreated={(id: string) => switchCompany(id)} />;

  const visible = ROUTES.filter((r) => (r.id === 'platform' ? boot.platformAdmin : !r.mod || can(boot.perms, r.mod, 'view')));
  const qrToken = route.startsWith('eq/') ? route.slice(3) : null;
  const cur = visible.find((r) => r.id === route) || (qrToken ? { id: 'eq', icon: Wrench, label: 'equipment_one', C: () => <EquipmentByToken token={qrToken} /> } as any : visible[0]);
  const setBranch = (b: string) => { localStorage.setItem('dk_erp_branch_' + boot.company.id, b); setBranchS(b); };
  const base = boot.company.currency || 'EUR';
  const toBase = (v: any, cur?: string | null, rate?: any) => { const n = Number(v || 0); if (!cur || cur === base) return n; if (rate != null && Number(rate) !== 1) return n * Number(rate); return refs.fx[cur] ? n * refs.fx[cur] : n; };
  const ctx = { lang, t, e, company: boot.company, me: boot.me, perms: boot.perms, userId: session.user.id, ...refs, reloadRefs: () => reloadRefs(), toast, go, branch, setBranch, toBase, base };
  const c = boot.company;
  const daysLeft = c.status === 'trial' && c.trial_ends_at ? Math.ceil((new Date(c.trial_ends_at).getTime() - Date.now()) / 864e5) : null;
  const readOnly = c.status === 'suspended' || c.status === 'cancelled' || (daysLeft != null && daysLeft <= 0);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const Page = cur.C;

  return (
    <AppCtx.Provider value={ctx}>
      <div className={'shell' + (nav ? ' nav-open' : '')}>
        <aside className="side">
          <div className="side-top"><Logo /><NotificationBell dark /></div>
          <nav aria-label="Menu">{visible.map((r) => { const I = r.icon; return <a key={r.id} href={'#/' + r.id} className={cur.id === r.id ? 'on' : ''} aria-current={cur.id === r.id ? 'page' : undefined} onClick={(ev) => { ev.preventDefault(); go(r.id); }}><I size={18} aria-hidden="true" /> {t(r.label)}</a>; })}</nav>
          {refs.branches.length > 0 && <div className="side-branch"><label htmlFor="sw_br" className="sr">{t('branch')}</label>
            <select id="sw_br" value={branch} onChange={(ev) => setBranch(ev.target.value)}><option value="">{t('all_branches')}</option>{refs.branches.filter((b: any) => b.active).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>}
          <div className="side-foot">
            {(boot.companies.length > 1 || boot.me.is_owner) && <div className="side-company"><Building size={14} aria-hidden="true" /><label htmlFor="sw_co" className="sr">{t('switch_company')}</label>
              <select id="sw_co" value={c.id} onChange={(ev) => (ev.target.value === '__new' ? setCreating(true) : switchCompany(ev.target.value))}>{boot.companies.map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="__new">{t('new_company')}</option></select></div>}
            {installEv && <button className="btn side-btn" onClick={async () => { installEv.prompt(); await installEv.userChoice; setInstallEv(null); }}><Download size={16} aria-hidden="true" /> {t('install_app')}</button>}
            {!installEv && ios && <p className="small side-hint">{t('ios_install')}</p>}
            <div className="me"><span className="avatar" aria-hidden="true">{(boot.me.full_name || '?').slice(0, 1)}</span><span><b>{boot.me.full_name}</b><br /><span className="small">{boot.me.email}</span></span></div>
            <LangSwitch lang={lang} setLang={setLang} />
            <button className="btn side-btn" onClick={() => sb.auth.signOut()}><LogOut size={16} aria-hidden="true" /> {t('logout')}</button>
          </div>
        </aside>
        <div className="scrim" onClick={() => setNav(false)} />
        <main className="main">
          <header className="topbar"><button className="icon-btn menu-btn" aria-label="Menu" onClick={() => setNav(!nav)}><Menu size={20} /></button><span className="strong">{t(cur.label)}</span></header>
          {daysLeft != null && daysLeft > 0 && <div className="trial-bar">{t('trial_left').replace('{n}', String(daysLeft))}</div>}
          {readOnly && <div className="trial-bar over">{c.status === 'suspended' ? t('suspended') : t('trial_over')}</div>}
          <Page key={cur.id + branch} />
        </main>
      </div>
      {toasts}
    </AppCtx.Provider>
  );
}
