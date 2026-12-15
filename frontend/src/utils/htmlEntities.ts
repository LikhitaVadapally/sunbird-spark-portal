/**
 * Knowlg's HTML sanitizer escapes every string it saves (`&` -> `&amp;`, `"` -> `&#34;`), so names
 * read back from it are HTML text. React renders text literally, so without decoding an admin sees
 * "Communication &amp; Ethics". These helpers turn that text back into what was typed.
 */
const ENTITY = /&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|amp|lt|gt|quot|apos);/g;
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** One pass, so `&amp;lt;` becomes `&lt;` (what was typed), not `<`. Unknown entities are left as they are. */
export function decodeEntities(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(ENTITY, (match, body: string) => {
    const named = NAMED[body];
    if (named) return named;
    const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
  });
}

const TEXT_KEYS = new Set(['name', 'description']);

/** A copy of `value` with every `name` and `description` string decoded, at any depth. */
export function decodeTextFields<T>(value: T): T {
  if (Array.isArray(value)) return value.map(decodeTextFields) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, TEXT_KEYS.has(k) && typeof v === 'string' ? decodeEntities(v) : decodeTextFields(v)])
  ) as T;
}
