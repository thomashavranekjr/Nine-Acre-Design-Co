// The email the studio team gets when a client comments or replies in the portal. Same frame as
// the invitation and release emails.
import { colors } from '@nineacre/ui';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function commentEmail(c: { author: string; project: string; page: string; body: string; reply: boolean; quote?: string; on?: string; url: string }) {
  const verb = c.reply ? 'replied on' : 'commented on';
  const subject = `${c.author} ${verb} ${c.page} · ${c.project}`;
  const text = [
    `${c.author} ${verb} ${c.page} in ${c.project}:`,
    '',
    ...(c.quote ? [`On “${c.quote}”`, ''] : c.on ? [`On ${c.on}`, ''] : []),
    c.body,
    '',
    `Reply in Studio: ${c.url}`,
  ].join('\n');
  const context = c.quote
    ? `<tr><td style="padding-top:16px"><div style="background:${colors.surface};border-radius:10px;padding:10px 14px;font-size:13px;line-height:1.55;color:${colors.fg.muted}"><span style="background:${colors.tint.amber};color:${colors.ink};border-radius:3px;padding:0 2px">${esc(c.quote)}</span></div></td></tr>`
    : c.on ? `<tr><td style="padding-top:16px;font-size:13px;color:${colors.fg.muted}">On ${esc(c.on)}</td></tr>` : '';
  const html = `<!doctype html><html><body style="margin:0;background:${colors.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${colors.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:${colors.white};border-radius:18px;padding:32px">
<tr><td style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;font-weight:700;color:${colors.primary.DEFAULT}">${esc(c.project)} · ${esc(c.page)}</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:${colors.fg[2]}"><strong style="color:${colors.ink}">${esc(c.author)}</strong> ${verb} ${esc(c.page)}.</td></tr>
${context}
<tr><td style="padding-top:16px;font-size:15px;line-height:1.6;color:${colors.ink};white-space:pre-wrap">${esc(c.body)}</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(c.url)}" style="display:inline-block;background:${colors.primary.DEFAULT};color:${colors.white};text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">Reply in Studio</a></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
