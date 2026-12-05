'use client';
// Studio dashboard → "New project": pick a client (existing, new, or none for a Nine Acre
// product), name the project and its engagement. Starts it with a template's pages.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import { TEMPLATES, templateFor } from '@nineacre/blocks';
import { ENGAGEMENTS, cleanDomains, createProject, projectIdFrom, type DB, type NewProject, type User } from '@nineacre/db';
import { colors } from '@nineacre/ui';
import { Eyebrow, Modal, cx, field, primaryBtn } from '@/components/ui';
import * as ops from '@/lib/ops';
import { act, now } from '@/lib/store';

const NEW = '__new', NONE = '__none';

export function NewProjectModal({ db, user, onClose }: { db: DB; user: User; onClose: () => void }) {
  const router = useRouter();
  const [client, setClient] = useState(db.orgs[0]?.id ?? NEW);
  const [orgName, setOrgName] = useState('');
  const [domains, setDomains] = useState('');
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [engagement, setEngagement] = useState<string>(ENGAGEMENTS[0]);
  const [accent, setAccent] = useState<string>(colors.primary.DEFAULT);
  // Follows the engagement until picked by hand.
  const [picked, setPicked] = useState<string | null>(null);
  const template = TEMPLATES.find((t) => t.id === picked) ?? templateFor(engagement);
  const id = projectIdFrom(short || name);
  const parsed = cleanDomains(domains);

  const create = () => {
    const org: NewProject['org'] =
      client === NONE ? null
        : client === NEW ? { create: { id: projectIdFrom(orgName) + '-' + Math.random().toString(36).slice(2, 6), name: orgName, emailDomains: parsed } }
        : { existing: client };
    let projectId = '';
    const done = act((d) => {
      const r = createProject(d, { id, name, short, engagement, accent, org, template: template.id }, user.id, now());
      projectId = r.projectId;
      return r.db;
    }, `${short || name} created`, (sb, next, prev) => ops.createProject(projectId, template.id)(sb, next, prev));
    if (done) router.push(`/studio/${projectId}`);
  };

  return (
    <Modal label="New project" onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <Eyebrow>New project</Eyebrow>
        <span className="font-display-72 text-[30px] leading-[1.1] tracking-[-.02em]">Start a project.</span>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Client</span>
        <select value={client} onChange={(e) => setClient(e.target.value)} className={cx(field, 'rounded-xl px-3.5 py-[11px]')}>
          {db.orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          <option value={NEW}>New client…</option>
          <option value={NONE}>No client · Nine Acre product</option>
        </select>
      </label>
      {client === NEW && (
        <div className="flex flex-col gap-3 rounded-xl bg-wash px-4 py-3.5">
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Organization name</span>
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Company or organization" className={cx(field, 'rounded-xl bg-white px-3.5 py-[11px]')} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Email domains</span>
            <input value={domains} onChange={(e) => setDomains(e.target.value)} placeholder="example.com" className={cx(field, 'rounded-xl bg-white px-3.5 py-[11px]')} />
            <span className="text-xs text-fg-muted">
              {parsed.length ? `Client admins can invite people at ${parsed.join(', ')}.` : 'Client admins can invite people at these domains. Separate several with commas.'}
            </span>
          </label>
        </div>
      )}
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Project name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Brand identity" className={cx(field, 'rounded-xl px-3.5 py-[11px]')} />
      </label>
      <div className="flex gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="text-[13px] font-semibold">Short name</span>
          <input value={short} onChange={(e) => setShort(e.target.value)} placeholder={name || 'Used in Studio and the portal'} className={cx(field, 'rounded-xl px-3.5 py-[11px]')} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Accent</span>
          <input type="color" value={accent} onChange={(e) => setAccent(e.target.value.toUpperCase())} aria-label="Accent color" className="h-[42px] w-14 cursor-pointer rounded-xl bg-surface p-1" />
        </label>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Engagement</span>
        <select value={engagement} onChange={(e) => setEngagement(e.target.value)} className={cx(field, 'rounded-xl px-3.5 py-[11px]')}>
          {ENGAGEMENTS.map((e) => <option key={e}>{e}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Starter pages</span>
        <select value={template.id} onChange={(e) => setPicked(e.target.value)} className={cx(field, 'rounded-xl px-3.5 py-[11px]')}>
          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <span className="text-xs text-fg-muted">{template.pages.map((p) => p.label).join(' · ')}</span>
      </label>
      {id && <span className="text-xs text-fg-muted">Portal address: nineacredesign.com/portal/{id}</span>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-pill bg-wash-2 px-[18px] py-[11px] text-[13.5px] font-medium">Cancel</button>
        <button type="button" onClick={create} disabled={!name.trim() || id.length < 2 || (client === NEW && !orgName.trim())}
          className={cx(primaryBtn, 'flex items-center gap-1.5 px-5 py-[11px] text-[13.5px]')}>
          <Plus size={14} weight="bold" />Create project
        </button>
      </div>
    </Modal>
  );
}
