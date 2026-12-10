import React, { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { sb, can } from '../supabase';
import { useApp, Empty, Badge, toneFor } from '../ui';
import { CrudTable, Field } from '../crud';
import { fmtMoney } from '../i18n';

export default function Marketing() {
  const { t, e, lang, company, perms, reloadRefs } = useApp();
  const [rk, setRk] = useState(0);
  const [stats, setStats] = useState<any[] | null>(null);
  const fields: Field[] = [
    { key: 'name', label: t('name'), required: true, list: true, full: true },
    { key: 'channel', label: t('channel'), type: 'select', group: 'campaign_channel', required: true, def: 'instagram', list: true },
    { key: 'status', label: t('status'), type: 'select', group: 'campaign_status', required: true, def: 'planned', list: true },
    { key: 'start_date', label: t('start'), type: 'date', list: true },
    { key: 'end_date', label: t('end'), type: 'date' },
    { key: 'budget', label: t('budget') + ' (€)', type: 'money', list: true },
    { key: 'spent', label: t('spent') + ' (€)', type: 'money', list: true },
    { key: 'goal', label: t('goal'), full: true },
    { key: 'notes', label: t('notes'), type: 'textarea' },
  ];
  useEffect(() => {
    (async () => {
      const [c, o] = await Promise.all([
        sb.from('erp_campaigns').select('id,name,channel,status,spent').eq('company_id', company.id),
        can(perms, 'sales', 'view') ? sb.from('erp_opportunities').select('campaign_id,stage,value').eq('company_id', company.id).not('campaign_id', 'is', null) : Promise.resolve({ data: [] as any[] }),
      ]);
      setStats((c.data || []).map((x: any) => {
        const os = (o.data || []).filter((y: any) => y.campaign_id === x.id);
        const won = os.filter((y: any) => y.stage === 'won').reduce((s: number, y: any) => s + Number(y.value || 0), 0);
        return { ...x, opps: os.length, won, cpo: os.length && x.spent ? Number(x.spent) / os.length : null };
      }));
    })();
  }, [rk]);
  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_marketing')}</h1></div>
      <section className="card">
        <h2 className="card-title"><Megaphone size={16} aria-hidden="true" /> {t('campaigns')} · {t('leads_from')}</h2>
        {stats === null ? <Empty text={t('loading')} /> : stats.length === 0 ? <Empty /> : (
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>{t('name')}</th><th>{t('channel')}</th><th>{t('status')}</th><th className="num">{t('spent')}</th><th className="num">{t('leads_from')}</th><th className="num">{t('cost_per_opp')}</th><th className="num">{t('won_value')}</th></tr></thead>
            <tbody>{stats.map((x) => <tr key={x.id}><td className="strong">{x.name}</td><td>{e('campaign_channel', x.channel)}</td><td><Badge tone={toneFor(x.status)}>{e('campaign_status', x.status)}</Badge></td><td className="num">{fmtMoney(lang, x.spent)}</td><td className="num">{x.opps}</td><td className="num">{x.cpo == null ? '—' : fmtMoney(lang, x.cpo)}</td><td className="num">{fmtMoney(lang, x.won)}</td></tr>)}</tbody>
          </table></div>)}
      </section>
      <CrudTable table="erp_campaigns" module="marketing" fields={fields} filterKey="status" onChanged={() => { setRk((x) => x + 1); reloadRefs(); }} />
    </div>
  );
}
