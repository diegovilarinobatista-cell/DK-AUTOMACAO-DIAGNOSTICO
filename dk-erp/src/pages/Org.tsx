import React, { useEffect, useState } from 'react';
import { Plus, Power } from 'lucide-react';
import { sb, can, errMsg } from '../supabase';
import { useApp, Modal, Badge, Empty } from '../ui';
import { RecordForm, Field } from '../crud';
import { deptName } from '../i18n';

export default function Org() {
  const { t, e, lang, company, perms, depts, members, toast } = useApp();
  const [positions, setPositions] = useState<any[] | null>(null);
  const [holders, setHolders] = useState<any[]>([]);
  const [adding, setAdding] = useState<string | null>(null);
  const admin = can(perms, 'users', 'admin');

  const load = async () => {
    const [p, h] = await Promise.all([
      sb.from('erp_positions').select('*').eq('company_id', company.id).order('level'),
      sb.from('erp_member_positions').select('*').eq('company_id', company.id),
    ]);
    setPositions(p.data || []); setHolders(h.data || []);
  };
  useEffect(() => { load(); }, [company.id]);

  const fields: Field[] = [
    { key: 'title', label: t('title'), required: true, full: true },
    { key: 'level', label: t('level'), type: 'select', group: 'level', required: true, def: '6' },
  ];
  const add = async (v: any) => {
    const { error } = await sb.from('erp_positions').insert({ company_id: company.id, department_id: adding, title: v.title, level: Number(v.level) });
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    toast(t('saved')); setAdding(null); load();
  };
  const toggle = async (p: any) => {
    const { error } = await sb.from('erp_positions').update({ active: !p.active }).eq('id', p.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    load();
  };

  if (!positions) return <Empty text={t('loading')} />;
  const top = depts.find((d) => d.code === 'A');
  const posOf = (d: any) => positions.filter((p) => p.department_id === d.id);
  const holderNames = (p: any) => holders.filter((h) => h.position_id === p.id).map((h) => members.find((m) => m.id === h.member_id)?.full_name).filter(Boolean);

  const DeptCard = ({ d, top: isTop }: { d: any; top?: boolean }) => (
    <section className={'card dept' + (isTop ? ' top' : '')}>
      <div className="dept-head"><span className="dept-code">{d.code}</span><h2>{deptName(lang, d)}</h2></div>
      {posOf(d).length === 0 ? <p className="muted small">—</p> : <ul className="pos">{posOf(d).map((p) => {
        const hs = holderNames(p);
        return (
          <li key={p.id} className={p.active ? '' : 'off'}>
            <div><span className="strong">{p.title}</span> <span className="muted small">· {e('level', String(p.level))}</span>{!p.active && <Badge>{t('inactive')}</Badge>}<br />
              <span className="small">{hs.length ? hs.join(', ') : <span className="muted">{t('vacant')}</span>}</span></div>
            {admin && <button className="icon-btn" aria-label={p.active ? t('inactive') : t('active')} title={p.active ? t('inactive') : t('active')} onClick={() => toggle(p)}><Power size={15} /></button>}
          </li>);
      })}</ul>}
      {admin && <button className="btn ghost small" onClick={() => setAdding(d.id)}><Plus size={14} aria-hidden="true" /> {t('new_position')}</button>}
    </section>
  );

  return (
    <div className="page">
      <div className="page-head"><h1>{t('m_org')}</h1></div>
      {top && <div className="org-top"><DeptCard d={top} top /></div>}
      <div className="org-grid">{depts.filter((d) => d.code !== 'A').map((d) => <DeptCard key={d.id} d={d} />)}</div>
      {adding && <Modal title={t('new_position') + ' · ' + deptName(lang, depts.find((d) => d.id === adding))} onClose={() => setAdding(null)}>
        <RecordForm fields={fields} initial={{}} onSubmit={add} onCancel={() => setAdding(null)} />
      </Modal>}
    </div>
  );
}
