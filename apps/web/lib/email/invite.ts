// The invitation email: plain HTML with inline styles (email clients ignore stylesheets),
// colors from the design tokens.
import { colors } from '@nineacre/ui';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const CAN: Record<string, string> = {
  viewer: 'see the work we publish and leave comments',
  approver: 'see the work we publish, leave comments and approve designs',
  client_admin: 'see the work we publish, approve designs and invite your colleagues',
};

export function inviteEmail(i: { inviter: string; project: string; email: string; role: string; url: string }) {
  const can = CAN[i.role] ?? CAN.viewer!;
  const subject = `${i.inviter} invited you to ${i.project}`;
  const text = [
    `${i.inviter} has shared ${i.project} with you on the Nine Acre client portal, where you can ${can}.`,
    '',
    `Sign in with ${i.email}: ${i.url}`,
    '',
    'If you weren’t expecting this, you can ignore this email.',
    '',
    'Nine Acre Design Co.',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;background:${colors.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${colors.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:${colors.white};border-radius:18px;padding:32px">
<tr><td style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;font-weight:700;color:${colors.primary.DEFAULT}">Nine Acre Design Co.</td></tr>
<tr><td style="padding-top:14px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.15">You’re invited to ${esc(i.project)}.</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:${colors.fg[2]}">${esc(i.inviter)} has shared ${esc(i.project)} with you on the Nine Acre client portal, where you can ${can}.</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(i.url)}" style="display:inline-block;background:${colors.primary.DEFAULT};color:${colors.white};text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">Open the portal</a></td></tr>
<tr><td style="padding-top:18px;font-size:13px;line-height:1.6;color:${colors.fg.muted}">Sign in with ${esc(i.email)}, using Google or an emailed sign-in link.</td></tr>
<tr><td style="padding-top:24px"><div style="border-top:1px solid ${colors.line.DEFAULT};padding-top:16px;font-size:12px;line-height:1.6;color:${colors.fg.subtle}">If you weren’t expecting this, you can ignore this email.</div></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

const STUDIO_CAN: Record<string, string> = {
  editor: 'write and publish work for every client project and manage client access',
  owner: 'write and publish work for every client project, create projects and manage the studio team',
};

/** Invitation to join the studio itself (Owner or Editor), not a client project. */
export function studioInviteEmail(i: { inviter: string; email: string; role: string; url: string }) {
  const can = STUDIO_CAN[i.role] ?? STUDIO_CAN.editor!;
  const as = i.role === 'owner' ? 'an Owner' : 'an Editor';
  const subject = `${i.inviter} invited you to the Nine Acre studio`;
  const text = [
    `${i.inviter} has added you to the Nine Acre studio as ${as}, where you can ${can}.`,
    '',
    `Sign in with ${i.email}: ${i.url}`,
    '',
    'If you weren’t expecting this, you can ignore this email.',
    '',
    'Nine Acre Design Co.',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;background:${colors.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${colors.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:${colors.white};border-radius:18px;padding:32px">
<tr><td style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;font-weight:700;color:${colors.primary.DEFAULT}">Nine Acre Design Co.</td></tr>
<tr><td style="padding-top:14px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.15">You’re invited to the studio.</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:${colors.fg[2]}">${esc(i.inviter)} has added you to the Nine Acre studio as ${as}, where you can ${can}.</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(i.url)}" style="display:inline-block;background:${colors.primary.DEFAULT};color:${colors.white};text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">Open the studio</a></td></tr>
<tr><td style="padding-top:18px;font-size:13px;line-height:1.6;color:${colors.fg.muted}">Sign in with ${esc(i.email)}, using Google or an emailed sign-in link.</td></tr>
<tr><td style="padding-top:24px"><div style="border-top:1px solid ${colors.line.DEFAULT};padding-top:16px;font-size:12px;line-height:1.6;color:${colors.fg.subtle}">If you weren’t expecting this, you can ignore this email.</div></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
