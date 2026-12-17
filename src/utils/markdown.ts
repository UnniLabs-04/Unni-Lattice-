/**
 * Converts the editor's HTML into Markdown.
 *
 * Deliberately small and dependency-free: the editor only ever produces a known
 * subset of tags (`sanitizeHtml` guarantees the allow-list), so a full HTML
 * parser would be overkill. Anything unrecognised degrades to its text content
 * rather than disappearing.
 */
import { decodeEntities } from './text';

interface MarkdownOptions {
  /** Document title, rendered as an H1 above the body. */
  title?: string;
  /** Optional metadata line, e.g. "Updated 12 Nov 2026". */
  subtitle?: string;
}

const BLOCK_SEPARATOR = '\n\n';

/** Strips tags, keeping text, for inline extraction. */
function textOf(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, '')).replace(/[ \t]+/g, ' ');
}

/** Collapses 3+ blank lines that block conversion can leave behind. */
function tidy(markdown: string): string {
  return markdown
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Inline formatting: bold, italic, strikethrough, code and links. */
function inlineToMarkdown(html: string): string {
  let out = html;

  // Links first, so emphasis inside link text is not double-processed.
  out = out.replace(/<a\b[^>]*href\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
    const text = textOf(label).trim() || href;
    // Our sanitiser rewrites unsafe hrefs to "#", which is not worth a link.
    return href === '#' ? text : `[${text}](${href})`;
  });

  out = out
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, (_m, _t, inner: string) => `**${textOf(inner).trim()}**`)
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, (_m, _t, inner: string) => `*${textOf(inner).trim()}*`)
    .replace(/<(s|strike|del)>([\s\S]*?)<\/\1>/gi, (_m, _t, inner: string) => `~~${textOf(inner).trim()}~~`)
    .replace(/<code>([\s\S]*?)<\/code>/gi, (_m, inner: string) => `\`${textOf(inner).trim()}\``)
    .replace(/<br\s*\/?>/gi, '  \n');

  // Anything still tagged is plain text by now.
  return textOf(out).replace(/[ \t]{2,}/g, ' ').trim();
}

/** Converts editor HTML to a Markdown document. */
export function htmlToMarkdown(html: string, options: MarkdownOptions = {}): string {
  const parts: string[] = [];

  // Documents often open with their own <h1>; injecting the title again would
  // duplicate the heading, so only add it when the body lacks one.
  const bodyHasHeading = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html ?? '');
  if (options.title && !bodyHasHeading) parts.push(`# ${options.title.trim()}`);
  if (options.subtitle) parts.push(`_${options.subtitle.trim()}_`);

  if (!html || !html.trim()) {
    parts.push('');
    return tidy(parts.join(BLOCK_SEPARATOR));
  }

  // Protect list blocks from the generic paragraph pass by extracting them first.
  const blocks: string[] = [];
  let remaining = html;

  // <pre> blocks become fenced code.
  remaining = remaining.replace(/<pre>([\s\S]*?)<\/pre>/gi, (_m, inner: string) => {
    const code = decodeEntities(String(inner).replace(/<[^>]*>/g, ''));
    blocks.push(`\`\`\`\n${code.trim()}\n\`\`\``);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // <blockquote> becomes a quoted paragraph.
  remaining = remaining.replace(/<blockquote>([\s\S]*?)<\/blockquote>/gi, (_m, inner: string) => {
    const body = inlineToMarkdown(inner);
    const quoted = body
      .split('\n')
      .map((line) => (line ? `> ${line}` : '>'))
      .join('\n');
    blocks.push(quoted);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // Ordered and unordered lists.
  remaining = remaining.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, tag: string, inner: string) => {
    const items = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/gi)].map((match) => match[1] ?? '');
    const list = items
      .map((item, index) => `${tag.toLowerCase() === 'ol' ? `${index + 1}.` : '-'} ${inlineToMarkdown(item)}`)
      .join('\n');
    blocks.push(list);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // Headings.
  remaining = remaining.replace(/<h([1-6])>([\s\S]*?)<\/h\1>/gi, (_m, level: string, inner: string) => {
    blocks.push(`${'#'.repeat(Number(level))} ${inlineToMarkdown(inner)}`);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // Horizontal rules.
  remaining = remaining.replace(/<hr\s*\/?>/gi, () => {
    blocks.push('---');
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // Paragraphs (and any loose text left between them).
  remaining = remaining.replace(/<p>([\s\S]*?)<\/p>/gi, (_m, inner: string) => {
    const body = inlineToMarkdown(inner);
    blocks.push(body);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  });

  // Placeholders may be interleaved with loose text; rebuild in document order.
  const placeholder = /\u0000BLOCK(\d+)\u0000/g;
  const assembled = remaining.replace(placeholder, (_m, index: string) => {
    return `\n\n${blocks[Number(index)] ?? ''}\n\n`;
  });

  // Anything left after removing placeholders is stray text between blocks.
  const trailing = textOf(remaining.replace(placeholder, '')).trim();

  const ordered = assembled
    .split(BLOCK_SEPARATOR)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (trailing) ordered.push(trailing);

  parts.push(ordered.join(BLOCK_SEPARATOR));
  return tidy(parts.join(BLOCK_SEPARATOR));
}

/** Safe file name for a downloaded export. */
export function toFileName(title: string, extension: string): string {
  const base =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'document';
  return `${base}.${extension}`;
}