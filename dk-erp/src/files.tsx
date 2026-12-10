import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, Download, Trash2, Upload } from 'lucide-react';
import { sb, can, errMsg } from './supabase';
import { useApp, Empty } from './ui';
import { fmtDateTime } from './i18n';

const MAX = 25 * 1024 * 1024;
const safe = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-120);
const size = (b: number) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

/** Arquivos de um registro, guardados na pasta privada empresa/módulo/entidade/id. */
export function Attachments({ module, entity, entityId }: { module: string; entity: string; entityId?: string | null }) {
  const { t, lang, company, perms, toast, userId } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const canAdd = can(perms, module, 'create') || can(perms, module, 'edit');

  const load = async () => {
    if (!entityId) return;
    const { data } = await sb.from('erp_attachments').select('*').eq('entity', entity).eq('entity_id', entityId).order('created_at', { ascending: false });
    setRows(data || []);
  };
  useEffect(() => { load(); }, [entityId]);

  if (!entityId) return <p className="muted small">{t('save_first')}</p>;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    for (const f of Array.from(files)) {
      if (f.size > MAX) { toast(f.name + ': ' + t('file_too_big'), 'err'); continue; }
      const path = `${company.id}/${module}/${entity}/${entityId}/${crypto.randomUUID()}-${safe(f.name)}`;
      const up = await sb.storage.from('erp-files').upload(path, f, { contentType: f.type || undefined });
      if (up.error) { toast(errMsg(up.error) === 'PERM' ? t('perm_denied') : up.error.message, 'err'); continue; }
      const ins = await sb.from('erp_attachments').insert({ company_id: company.id, module, entity, entity_id: entityId, path, file_name: f.name, size_bytes: f.size, mime: f.type || null });
      if (ins.error) { await sb.storage.from('erp-files').remove([path]); toast(errMsg(ins.error) === 'PERM' ? t('perm_denied') : errMsg(ins.error), 'err'); }
    }
    setBusy(false); if (input.current) input.current.value = '';
    load();
  };
  const open = async (r: any) => {
    const { data, error } = await sb.storage.from('erp-files').createSignedUrl(r.path, 120, { download: r.file_name });
    if (error || !data) { toast(error ? error.message : 'Erro', 'err'); return; }
    window.open(data.signedUrl, '_blank', 'noopener');
  };
  const remove = async (r: any) => {
    if (!confirm(t('confirm_del'))) return;
    const st = await sb.storage.from('erp-files').remove([r.path]);
    if (st.error) { toast(st.error.message, 'err'); return; }
    const { error } = await sb.from('erp_attachments').delete().eq('id', r.id);
    if (error) { toast(errMsg(error) === 'PERM' ? t('perm_denied') : errMsg(error), 'err'); return; }
    load();
  };

  return (
    <div className="attach">
      <div className="toolbar">
        <h3 className="sub flat"><Paperclip size={15} aria-hidden="true" /> {t('attachments')}</h3>
        <div className="spacer" />
        {canAdd && <>
          <input ref={input} type="file" multiple className="sr" id={'up_' + entityId} onChange={(ev) => upload(ev.target.files)} />
          <label htmlFor={'up_' + entityId} className={'btn' + (busy ? ' disabled' : '')}><Upload size={16} aria-hidden="true" /> {busy ? t('uploading') : t('upload')}</label>
        </>}
      </div>
      {rows === null ? <Empty text={t('loading')} /> : rows.length === 0 ? <p className="muted small">{t('no_files')}</p> : (
        <ul className="files">{rows.map((r) => (
          <li key={r.id}>
            <button className="link" onClick={() => open(r)}>{r.file_name}</button>
            <span className="muted small">{r.size_bytes ? size(r.size_bytes) + ' · ' : ''}{fmtDateTime(lang, r.created_at)}</span>
            <span className="spacer" />
            <button className="icon-btn" aria-label={t('download')} onClick={() => open(r)}><Download size={16} /></button>
            {(can(perms, module, 'delete') || (r.uploaded_by === userId && canAdd)) && <button className="icon-btn danger" aria-label={t('del')} onClick={() => remove(r)}><Trash2 size={16} /></button>}
          </li>))}</ul>
      )}
    </div>
  );
}
