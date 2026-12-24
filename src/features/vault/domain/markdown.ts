/**
 * The Markdown a personal note needs: headings, lists, checkboxes, quotes,
 * code, bold, italic, struck out and links. Anything else stays as typed, so
 * nothing written is ever hidden.
 */
export type Span = {
  text: string;
  bold?: true;
  italic?: true;
  code?: true;
  struck?: true;
  url?: string;
};
export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; spans: Span[] }
  | { kind: 'paragraph' | 'quote'; spans: Span[] }
  | { kind: 'item'; mark: string; depth: number; spans: Span[] }
  /** `line` is where it is in the text, for ticking it. */
  | { kind: 'check'; done: boolean; line: number; depth: number; spans: Span[] }
  | { kind: 'code'; text: string }
  | { kind: 'rule' };

/** Only addresses that open a web page, an email or a call. */
export const isSafeLink = (url: string) => /^(https?:\/\/|mailto:|tel:)\S+$/i.test(url);

const INLINE =
  /`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*(\S(?:[^\n]*?\S)?)\*\*(?!\*)|~~(\S(?:[^\n]*?\S)?)~~|\*(\S(?:[^*\n]*?\S)?)\*|\b_(\S(?:[^_\n]*?\S)?)_\b|(https?:\/\/[^\s<>)]+[^\s<>).,;:!?'"])/g;

export function inline(text: string, style: Omit<Span, 'text'> = {}): Span[] {
  const spans: Span[] = [];
  const plain = (part: string) => part && spans.push({ text: part, ...style });
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    const [whole, code, label, url, bold, struck, star, underscore, bare] = m;
    if (url !== undefined && !isSafeLink(url)) continue; // Shown as typed.
    plain(text.slice(at, m.index));
    at = m.index + whole.length;
    if (code !== undefined) spans.push({ text: code, ...style, code: true });
    else if (url !== undefined) spans.push({ text: label, ...style, url });
    else if (bare !== undefined) spans.push({ text: bare, ...style, url: bare });
    else if (bold !== undefined) spans.push(...inline(bold, { ...style, bold: true }));
    else if (struck !== undefined) spans.push(...inline(struck, { ...style, struck: true }));
    else spans.push(...inline(star ?? underscore, { ...style, italic: true }));
  }
  plain(text.slice(at));
  return spans;
}

const depthOf = (indent: string) => Math.min(3, Math.floor(indent.replace(/\t/g, '  ').length / 2));

export function parseMarkdown(body: string): Block[] {
  const blocks: Block[] = [];
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  let paragraph: string[] = [];
  const flush = () => {
    // Line breaks are kept: people expect a note to look the way they typed it.
    if (paragraph.length > 0)
      blocks.push({ kind: 'paragraph', spans: inline(paragraph.join('\n')) });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const code: string[] = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    const check = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(line);
    const item = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(line);
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push({ kind: 'rule' });
    } else if (heading) {
      flush();
      const level = Math.min(3, heading[1].length) as 1 | 2 | 3;
      blocks.push({ kind: 'heading', level, spans: inline(heading[2]) });
    } else if (check) {
      flush();
      blocks.push({
        kind: 'check',
        done: check[2] !== ' ',
        line: i,
        depth: depthOf(check[1]),
        spans: inline(check[3]),
      });
    } else if (item) {
      flush();
      const mark = /\d/.test(item[2]) ? item[2].replace(')', '.') : '•';
      blocks.push({ kind: 'item', mark, depth: depthOf(item[1]), spans: inline(item[3]) });
    } else if (quote) {
      flush();
      blocks.push({ kind: 'quote', spans: inline(quote[1]) });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/** Ticks or unticks the checkbox on a line; anything else is left as it is. */
export function toggleCheck(body: string, line: number): string {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  lines[line] = lines[line]?.replace(
    /^(\s*[-*+]\s+\[)([ xX])(\])/,
    (_all, open: string, mark: string, close: string) =>
      `${open}${mark === ' ' ? 'x' : ' '}${close}`,
  );
  return lines.join('\n');
}

/** The words without the marks, for previews. */
export const plainText = (body: string): string =>
  parseMarkdown(body)
    .map((b) =>
      b.kind === 'rule' ? '' : b.kind === 'code' ? b.text : b.spans.map((s) => s.text).join(''),
    )
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ');
