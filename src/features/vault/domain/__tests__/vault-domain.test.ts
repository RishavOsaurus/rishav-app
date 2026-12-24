import { inline, parseMarkdown, plainText, toggleCheck } from '../markdown';
import { bookmarkInputSchema, domainOf, noteInputSchema, webAddress } from '../schema';
import { monthOverview, noteTitle, periodStart, periodTitle, preview } from '../text';

describe('Markdown', () => {
  it('reads headings, lists, checks, quotes, code and rules', () => {
    const blocks = parseMarkdown(
      '# Trip\nline one\nline two\n\n- a\n  - b\n2. c\n- [x] done\n- [ ] not\n> wise\n---\n```\n**raw**\n```',
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'paragraph',
      'item',
      'item',
      'item',
      'check',
      'check',
      'quote',
      'rule',
      'code',
    ]);
    expect(blocks[1]).toMatchObject({ spans: [{ text: 'line one\nline two' }] });
    expect(blocks[3]).toMatchObject({ depth: 1, mark: '•' });
    expect(blocks[4]).toMatchObject({ mark: '2.' });
    expect(blocks[9]).toEqual({ kind: 'code', text: '**raw**' });
  });

  it('ticks one checkbox and touches nothing else', () => {
    const body = 'a\n- [ ] milk\n- [x] eggs';
    const [, milk, eggs] = parseMarkdown(body);
    expect(milk).toMatchObject({ kind: 'check', line: 1 });
    expect(toggleCheck(body, 1)).toBe('a\n- [x] milk\n- [x] eggs');
    expect(eggs).toMatchObject({ line: 2 });
    expect(toggleCheck(body, 2)).toBe('a\n- [ ] milk\n- [ ] eggs');
    expect(toggleCheck(body, 0)).toBe(body);
  });

  it('reads styles inside a line', () => {
    expect(inline('a **b *c*** `d*` ~~e~~ [f](https://x.np)')).toEqual([
      { text: 'a ' },
      { text: 'b ', bold: true },
      { text: 'c', bold: true, italic: true },
      { text: ' ' },
      { text: 'd*', code: true },
      { text: ' ' },
      { text: 'e', struck: true },
      { text: ' ' },
      { text: 'f', url: 'https://x.np' },
    ]);
  });

  it('leaves alone what isn’t Markdown, and links that aren’t safe', () => {
    const same = (text: string) => expect(inline(text)).toEqual([{ text }]);
    same('2 * 3 * 4 = 24');
    same('snake_case_name');
    same('[x](javascript:alert(1))');
    expect(inline('see https://x.np/a.')).toEqual([
      { text: 'see ' },
      { text: 'https://x.np/a', url: 'https://x.np/a' },
      { text: '.' },
    ]);
  });

  it('never loses words, and stays quick on odd input', () => {
    const start = Date.now();
    for (const odd of ['*'.repeat(5000), '['.repeat(5000), '**a '.repeat(3000), '_'.repeat(5000)]) {
      plainText(odd);
    }
    expect(Date.now() - start).toBeLessThan(2000);
    expect(plainText('# A\n\n- **b** c')).toBe('A b c');
  });
});

it('names notes and previews them', () => {
  expect(noteTitle({ title: '', body: '# Shopping\n- milk' })).toBe('Shopping milk');
  expect(noteTitle({ title: 'Plan', body: 'x' })).toBe('Plan');
  expect(noteTitle({ title: '', body: '' })).toBe('Empty note');
  expect(preview('word '.repeat(50), 20)).toHaveLength(20);
  expect(noteInputSchema.safeParse({ title: ' ', body: ' ' }).success).toBe(false);
});

it('sums up a month of moods', () => {
  const day = (d: string, mood: number | null, kind: 'day' | 'custom' | 'month' = 'day') => ({
    day: d,
    mood,
    kind,
  });
  const entries = [day('1', 4), day('1', 4, 'custom'), day('2', 2), day('3', null)];
  expect(monthOverview([...entries, day('1', 5, 'month')])).toEqual({
    days: 3,
    moods: '2 good, 1 low',
  });
});

it('finds the start of a month or year in either calendar', () => {
  expect(periodStart('month', '2026-12-24', 'bs')).toBe('2026-12-16');
  expect(periodTitle('month', '2026-12-24', 'bs')).toBe('Poush 2083');
  expect(periodStart('year', '2026-12-24', 'bs')).toBe('2026-04-14');
  expect(periodStart('year', '2026-12-24', 'ad')).toBe('2026-01-01');
  expect(periodTitle('year', '2026-04-14', 'bs')).toBe('2083');
});

it('accepts web addresses only', () => {
  expect(webAddress(' example.com/a ')).toBe('https://example.com/a');
  expect(webAddress('http://x.com.np')).toBe('http://x.com.np');
  expect(webAddress('example.com:8080/x')).toBe('https://example.com:8080/x');
  for (const bad of ['', 'hello', 'javascript:alert(1)', 'file:///x', 'two words.com', 'a@b.com']) {
    expect(webAddress(bad)).toBeNull();
  }
  expect(domainOf('https://www.Example.com/x?y')).toBe('example.com');
  expect(bookmarkInputSchema.parse({ url: 'x.np' }).url).toBe('https://x.np');
});
