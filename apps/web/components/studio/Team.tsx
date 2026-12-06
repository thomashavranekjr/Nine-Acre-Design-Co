'use client';
// The studio team (Addendum A2): Owners and Editors work on every project. Owners invite people
// by email, change roles and remove people; Editors see the list. Collaborators stay per project
// (each project's Access panel). Saved through migration 20261210… (studio_invitations).
import { useState } from 'react';
import { EnvelopeSimple, LockSimple, Trash } from '@phosphor-icons/react';
import { inviteToStudio, removeFromStudio, setStudioRole, studioStaff, studioTeam, userById, withdrawStudioInvite, type DB, type User } from '@nineacre/db';
import { Avatar, Eyebrow, cx, field } from '@/components/ui';
import { act, now } from '@/lib/store';
import * as ops from '@/lib/ops';
import { firstName, when } from '@/lib/format';

type Role = 'Owner' | 'Editor';
const ROLE_D: Record<Role, string> = {
  Owner: 'Everything, including the studio team and new projects',
  Editor: 'Write, publish and manage client access on every project',
};

export function Team({ db, user, wide }: { db: DB; user: User; wide: boolean }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('Editor');
  const owner = studioStaff(db).get(user.id) === 'Owner';
  const team = studioTeam(db);
  const invites = db.studioInvites;

  const send = () => {
    const to = email.trim();
    if (act((d) => inviteToStudio(d, to, role, user.id, now()), `Invite sent to ${to.toLowerCase()}`, ops.inviteToStudio)) setEmail('');
  };
  const changeRole = (u: User, r: Role) => act((d) => setStudioRole(d, u.id, r, user.id), `${firstName(u.name)} is now ${r === 'Owner' ? 'an Owner' : 'an Editor'}`, ops.setStudioRole(u.id, r));
  const remove = (u: User) => {
    if (!confirm(`Remove ${u.name} from the studio? They’ll lose access to every project. Their past work stays.`)) return;
    act((d) => removeFromStudio(d, u.id, user.id), `${u.name} was removed from the studio`, ops.removeFromStudio(u.id));
  };

  return (
    <section className={cx('flex max-w-[760px] flex-col gap-8', wide ? 'pt-10' : 'pt-2')}>
      <header className="flex flex-col gap-2.5">
        <Eyebrow>Studio</Eyebrow>
        <h1 className="font-display-72 text-[clamp(32px,3.4vw,46px)] leading-[1.1] tracking-[-.025em]">Team</h1>
        <p className="max-w-[60ch] text-[14px] leading-[1.6] text-fg-muted">Owners and Editors see every project, its drafts and its team notes. Freelancers are added per project, from that project’s Access panel.</p>
      </header>

      {owner && (
        <div className="flex flex-wrap gap-2">
          <input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Invite by email" type="email" aria-label="Email"
            className={cx(field, 'min-w-[220px] flex-1 rounded-xl px-3.5 py-[11px]')} />
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Role" className={cx(field, 'rounded-xl px-3')}><option>Editor</option><option>Owner</option></select>
          <button type="button" onClick={send} disabled={!email.trim()} className="rounded-xl bg-ink px-[18px] py-[11px] text-[13.5px] font-medium text-white disabled:bg-line-control">Invite</button>
        </div>
      )}

      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-2.5 pb-1.5"><span className="text-[13.5px] font-semibold">People</span><span className="text-xs text-fg-subtle">{team.length}</span></div>
        {team.map(({ user: u, role: r }) => (
          <div key={u.id} className="group flex flex-wrap items-center gap-3 border-t border-line-soft py-2.5">
            <Avatar user={u} size={32} />
            <span className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="text-[13.5px] font-medium">{u.name}{u.id === user.id && <span className="font-normal text-fg-subtle"> · you</span>}</span>
              <span className="truncate text-xs text-fg-subtle">{u.email}</span>
            </span>
            {owner ? (
              <select value={r} onChange={(e) => changeRole(u, e.target.value as Role)} aria-label={`${u.name}’s role`} title={ROLE_D[r]}
                className={cx(field, 'rounded-pill bg-wash-2 px-2.5 py-[5px] text-xs font-medium sm:text-xs')}><option>Owner</option><option>Editor</option></select>
            ) : (
              <span title={ROLE_D[r]} className="whitespace-nowrap rounded-pill bg-wash-2 px-2.5 py-[5px] text-xs font-medium">{r}</span>
            )}
            {owner && (
              <button type="button" onClick={() => remove(u)} aria-label={`Remove ${u.name} from the studio`} title="Remove from the studio"
                className="flex size-8 items-center justify-center rounded-lg text-fg-faint transition hover:bg-tint-red hover:text-tint-red-fg [@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"><Trash size={14} /></button>
            )}
          </div>
        ))}
      </div>

      {invites.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2.5 pb-1.5"><span className="text-[13.5px] font-semibold">Invited</span><span className="text-xs text-fg-subtle">They join when they first sign in with this address</span></div>
          {invites.map((i) => (
            <div key={i.id} className="group flex items-center gap-3 border-t border-line-soft py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-wash-2 text-fg-muted"><EnvelopeSimple size={15} /></span>
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate text-[13.5px] font-medium">{i.email}</span>
                <span className="truncate text-xs text-fg-subtle">Invited by {firstName(userById(db, i.invitedBy)?.name ?? 'an owner')} · {when(i.createdAt)}</span>
              </span>
              <span className="whitespace-nowrap rounded-pill bg-tint-amber px-2.5 py-[5px] text-xs font-medium text-tint-amber-fg">Invited · {i.role}</span>
              {owner && (
                <button type="button" onClick={() => act((d) => withdrawStudioInvite(d, i.id, user.id), 'Invitation withdrawn', ops.withdrawStudioInvite(i.id))}
                  className="rounded-pill px-2.5 py-[5px] text-xs font-medium text-fg-muted transition hover:bg-wash-2 hover:text-ink">Withdraw</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-[#F6F8FA] px-3.5 py-3 text-[12.5px] leading-[1.6] text-fg-3">
        <LockSimple size={15} className="mt-0.5 shrink-0" />
        <span>Owners: {ROLE_D.Owner.toLowerCase()}. Editors: {ROLE_D.Editor.toLowerCase()}. {owner ? 'The studio always keeps at least one Owner.' : 'Only Owners can invite, change roles or remove people.'}</span>
      </div>
    </section>
  );
}
