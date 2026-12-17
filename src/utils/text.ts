/** Trim, collapse runs of whitespace and hard-cap length. */
export function cleanText(input: string, maxLength = 200): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/** Strip tags/entities from editor HTML into a searchable plain-text projection. */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\s*(br|\/p|\/h[1-6]|\/li|\/blockquote|\/div)[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '');
  return decodeEntities(withBreaks).replace(/\s+/g, ' ').trim();
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

export function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    const mapped = ENTITIES[code.toLowerCase()];
    if (mapped !== undefined) return mapped;
    if (code.startsWith('#x') || code.startsWith('#X')) {
      const value = Number.parseInt(code.slice(2), 16);
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    if (code.startsWith('#')) {
      const value = Number.parseInt(code.slice(1), 10);
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    return match;
  });
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del',
  'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'blockquote', 'code', 'pre', 'hr', 'div', 'span',
]);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'svg', 'math']);

/**
 * Conservative allow-list sanitiser for editor HTML. Runs before content is
 * stored *and* after it is loaded from disk/import, so a malicious imported
 * file cannot inject scripts. Regex based on purpose: content is never
 * executed as HTML until it has passed through here, and only structural
 * tags/attributes that the editor itself produces are kept.
 */
export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  let html = dirty.replace(/<!--[\s\S]*?-->/g, '');
  // Remove the *contents* of dangerous elements first, otherwise their bodies
  // survive as visible text once the surrounding tags are dropped.
  html = html.replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  html = html.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (match, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = match.startsWith('</');
    if (DROP_WITH_CONTENT.has(tag)) return '';
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (isClosing) return `</${tag}>`;
    if (tag === 'a') {
      const hrefMatch = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(rawAttrs);
      const href = (hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? '').trim();
      const safeHref = /^(https?:|mailto:|tel:|\/|#)/i.test(href) && !/^javascript:/i.test(href) ? href : '#';
      return `<a href="${escapeHtml(safeHref)}" rel="noopener noreferrer" target="_blank">`;
    }
    if (tag === 'br' || tag === 'hr') return `<${tag}>`;
    return `<${tag}>`;
  });
  return html;
}
