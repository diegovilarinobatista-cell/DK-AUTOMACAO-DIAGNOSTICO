import React, { useEffect, useMemo, useState } from 'react';
import { Clock, LogIn, LogOut, CalendarDays, CalendarPlus, Copy } from 'lucide-react';
import { sb, errMsg, SUPABASE_URL } from '../supabase';
import { useApp, Empty } from '../ui';
import { fmtDateTime } from '../i18n';
import { LeaveList, hoursOf, fmtH } from './HR';

export default function Me() {
  const { t, lang, company, me, toast } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  const [rec, setRec] = useState<any>(null);
  const [used, setUsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const load = async () => {
    const start = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const y0 = new Date().getFullYear() + '-01-01';
    const [te, hr, lv] = await Promise.all([
      sb.from('erp_time_entries').select('*').eq('company_id', company.id).eq('member_id', me.id).or(`clock_in.gte.${start},clock_out.is.null`).order('clock_in', { ascending: false }).limit(200),
      sb.from('erp_hr_records').select('*').eq('member_id', me.id).maybeSingle(),
      sb.from('erp_leave_requests').select('days,kind,status,start_date').eq('member_id', me.id).eq('kind', 'vacation').eq('status', 'approved').gte('start_date', y0),
    ]);
    setRows(te.data || []); setRec(hr.data); setUsed((lv.data || []).reduce((s: number, x: any) => s + Number(x.days || 0), 0));
  };
  useEffect(() => { load(); const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);
  const openEntry = (rows || []).find((r) => !r.clock_out);
  const monthH = useMemo(() => (rows || []).reduce((s, r) => s + (hoursOf(r) || 0), 0), [rows]);
  const clock = async () => {
    setBusy(true);
    const res = openEntry
      ? await sb.from('erp_time_entries').update({ clock_out: new Date().toISOString() }).eq('id', openEntry.id)
      : await sb.from('erp_time_entries').insert({ company_id: company.id, member_id: me.id, clock_in: new Date().toISOString() });
    setBusy(false);
    if (res.error) { toast(errMsg(res.error), 'err'); return; }
    toast(t('saved')); load();
  };
  if (!rows) return <Empty text={t('loading')} />;
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_me')}</h1></div>
      <div className="grid2">
        <section className="card clock-card">
          <h2 className="card-title"><Clock size={16} aria-hidden="true" /> {t('timesheet')}</h2>
          <p className="clock-state">{openEntry ? <>{t('working_now')} <b>{fmtDateTime(lang, openEntry.clock_in)}</b> · {fmtH((now - new Date(openEntry.clock_in).getTime()) / 36e5)}</> : t('not_working')}</p>
          <button className={'btn big ' + (openEntry ? '' : 'primary')} disabled={busy} onClick={clock}>{openEntry ? <><LogOut size={18} aria-hidden="true" /> {t('clock_out_btn')}</> : <><LogIn size={18} aria-hidden="true" /> {t('clock_in_btn')}</>}</button>
          <p className="hint">{t('time_note')}</p>
        </section>
        <section className="card">
          <h2 className="card-title"><CalendarDays size={16} aria-hidden="true" /> {t('my_hours')} · {t('this_month')}</h2>
          <div className="kpi-row"><span className="kpi-v sm">{fmtH(monthH)}</span>{rec && <span className="muted"> / {rec.weekly_hours} h × semana</span>}</div>
          {rec && <p>{t('vac_used')}: <b>{used}</b> / {rec.vacation_days} {t('days').toLowerCase()}</p>}
          <table className="tbl"><tbody>{rows.slice(0, 10).map((r) => <tr key={r.id}><td>{fmtDateTime(lang, r.clock_in)}</td><td>{r.clock_out ? fmtDateTime(lang, r.clock_out) : '…'}</td><td className="num">{fmtH(hoursOf(r))}</td></tr>)}</tbody></table>
        </section>
      </div>
      <h2>{t('my_leave')}</h2>
      <LeaveList />
      <CalendarFeed />
    </div>
  );
}

function CalendarFeed() {
  const { t, company, me, toast } = useApp();
  const [tok, setTok] = useState<string | null | undefined>(undefined);
  const load = () => sb.from('erp_calendar_tokens').select('token').eq('member_id', me.id).maybeSingle().then(({ data }) => setTok(data?.token || null));
  useEffect(() => { load(); }, []);
  const url = tok ? `${SUPABASE_URL}/functions/v1/erp-ics?t=${tok}` : '';
  const create = async () => { const { error } = await sb.from('erp_calendar_tokens').insert({ member_id: me.id, company_id: company.id }); if (error) toast(errMsg(error), 'err'); load(); };
  const revoke = async () => { if (!confirm(t('revoke') + '?')) return; await sb.from('erp_calendar_tokens').delete().eq('member_id', me.id); load(); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch { toast(url); } };
  return (
    <section className="card">
      <h2 className="card-title"><CalendarPlus size={16} aria-hidden="true" /> {t('calendar_feed')}</h2>
      <p className="muted small">{t('calendar_hint')}</p>
      {tok === undefined ? null : tok ? <div className="inline-form">
        <input aria-label={t('calendar_feed')} readOnly value={url} className="grow mono" onFocus={(ev) => ev.target.select()} />
        <button className="btn primary sm" onClick={copy}><Copy size={14} aria-hidden="true" /> {t('copy')}</button>
        <a className="btn sm ghost" href={url.replace(/^https:/, 'webcal:')}>webcal</a>
        <button className="btn sm ghost danger" onClick={revoke}>{t('revoke')}</button>
      </div> : <button className="btn" onClick={create}>{t('create_link')}</button>}
    </section>
  );
}
