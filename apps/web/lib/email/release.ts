// The "new work published" email sent to a project's client contacts when the Editor leaves
// notification on (spec §5). Same frame as the invitation email.
import { colors } from '@nineacre/ui';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function releaseEmail(r: { publisher: string; project: string; pages: string[]; note: string; url: string }) {
  const what = r.pages.length === 1 ? r.pages[0]! : `${r.pages.length} pages`;
  const subject = `New in ${r.project}: ${what}`;
  const text = [
    `${r.publisher} published new work in ${r.project}:`,
    ...r.pages.map((p) => `· ${p}`),
    ...(r.note ? ['', r.note] : []),
    '',
    `See it in the portal: ${r.url}`,
    '',
    'Nine Acre Design Co.',
  ].join('\n');
  const pageRows = r.pages.map((p) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid ${colors.line.DEFAULT};font-size:15px;font-weight:600">${esc(p)}</td></tr>`).join('');
  const note = r.note
    ? `<tr><td style="padding-top:20px"><div style="border-left:3px solid ${colors.primary.DEFAULT};padding:2px 0 2px 14px;font-size:15px;line-height:1.6;color:${colors.fg[2]};white-space:pre-wrap">${esc(r.note)}</div><div style="padding:6px 0 0 17px;font-size:12px;color:${colors.fg.subtle}">${esc(r.publisher)}</div></td></tr>`
    : '';
  const html = `<!doctype html><html><body style="margin:0;background:${colors.surface};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${colors.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:${colors.white};border-radius:18px;padding:32px">
<tr><td style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;font-weight:700;color:${colors.primary.DEFAULT}">${esc(r.project)}</td></tr>
<tr><td style="padding-top:14px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.15">New work to look at.</td></tr>
<tr><td style="padding-top:14px;font-size:15px;line-height:1.6;color:${colors.fg[2]}">${esc(r.publisher)} published ${r.pages.length === 1 ? 'a page' : `${r.pages.length} pages`} in the Nine Acre client portal.</td></tr>
<tr><td style="padding-top:14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${colors.line.DEFAULT}">${pageRows}</table></td></tr>
${note}
<tr><td style="padding-top:24px"><a href="${esc(r.url)}" style="display:inline-block;background:${colors.primary.DEFAULT};color:${colors.white};text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">Open the portal</a></td></tr>
<tr><td style="padding-top:24px"><div style="border-top:1px solid ${colors.line.DEFAULT};padding-top:16px;font-size:12px;line-height:1.6;color:${colors.fg.subtle}">You’re receiving this because you’re a client contact on ${esc(r.project)}.</div></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
