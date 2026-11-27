export interface EmailContent {
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
  /** Small print under the button, e.g. "This link expires in 1 hour." */
  note?: string;
  /** Present on optional emails: where to stop receiving them. */
  unsubscribeUrl?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One content description, rendered as both HTML and plain text (every email has both). */
export function render(brand: string, c: EmailContent): { html: string; text: string } {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a2e;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="background:#2563EB;color:#ffffff;padding:16px 24px;font-size:16px;font-weight:700;">${esc(brand)}</td></tr>
<tr><td style="padding:24px;">
<h1 style="margin:0 0 14px;font-size:20px;">${esc(c.heading)}</h1>
${c.paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.55;">${esc(p)}</p>`).join('\n')}
${c.cta ? `<p style="margin:18px 0;"><a href="${esc(c.cta.url)}" style="background:#2563EB;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;">${esc(c.cta.label)}</a></p><p style="margin:0 0 12px;font-size:12px;color:#6b7280;word-break:break-all;">Or open: ${esc(c.cta.url)}</p>` : ''}
${c.note ? `<p style="margin:0 0 12px;font-size:12px;color:#6b7280;">${esc(c.note)}</p>` : ''}
</td></tr>
<tr><td style="padding:14px 24px;background:#f9fafb;font-size:11px;color:#9ca3af;">
Sent by ${esc(brand)}.${c.unsubscribeUrl ? ` Don't want emails like this? <a href="${esc(c.unsubscribeUrl)}" style="color:#6b7280;">Unsubscribe</a>.` : ''}
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    c.heading,
    '',
    ...c.paragraphs.flatMap((p) => [p, '']),
    ...(c.cta ? [`${c.cta.label}: ${c.cta.url}`, ''] : []),
    ...(c.note ? [c.note, ''] : []),
    `— ${brand}`,
    ...(c.unsubscribeUrl ? [`Unsubscribe from emails like this: ${c.unsubscribeUrl}`] : []),
  ].join('\n');

  return { html, text };
}
