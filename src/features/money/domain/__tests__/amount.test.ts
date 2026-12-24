import { amountText, formatMoney, formatSigned, MAX_PAISA, parseAmount } from '../amount';

describe('parseAmount', () => {
  it.each([
    ['1250', 125000],
    ['1250.5', 125050],
    ['1250.05', 125005],
    ['0.10', 10],
    ['.5', 50],
    ['12.', 1200],
    ['0.29', 29], // 0.29 * 100 is 28.999… in decimals
    ['1,25,000', 12500000],
    ['125,000.75', 12500075],
    [' NPR 1,250 ', 125000],
    ['Rs. 40', 4000],
    ['रू ५००', 50000],
    ['007', 700],
    ['0', 0],
    ['1000000000000', MAX_PAISA],
  ])('reads %s', (typed, paisa) => {
    expect(parseAmount(typed)).toEqual({ ok: true, paisa });
  });

  it.each([
    '',
    ' ',
    '.',
    'abc',
    '12,50',
    '1,2',
    '-5',
    '1.2.3',
    '1.234',
    '1e5',
    '1000000000000.01',
    '9'.repeat(30),
  ])('refuses "%s"', (typed) => {
    const result = parseAmount(typed);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/^[A-Z].*\.$/);
  });
});

describe('formatting', () => {
  it.each([
    [0, 'NPR 0'],
    [5, 'NPR 0.05'],
    [99900, 'NPR 999'],
    [100000, 'NPR 1,000'],
    [12500050, 'NPR 1,25,000.50'],
    [1234567800, 'NPR 1,23,45,678'],
    [-50000, '−NPR 500'],
  ])('%d is %s', (paisa, text) => expect(formatMoney(paisa)).toBe(text));

  it('shows a plus for money in', () => {
    expect(formatSigned(500)).toBe('+NPR 5');
    expect(formatSigned(-500)).toBe('−NPR 5');
    expect(formatSigned(0)).toBe('NPR 0');
  });

  it('reads back exactly what it fills in', () => {
    for (const paisa of [1, 10, 29, 100, 105, 12500050, MAX_PAISA]) {
      expect(parseAmount(amountText(paisa))).toEqual({ ok: true, paisa });
    }
    expect(amountText(0)).toBe('');
  });
});
