import { duesUntil, followingDue } from '../bills';
import { budgetHistory, budgetNow, countsFor, type Line } from '../budgets';
import { yearReport } from '../reports';
import { monthlyNeed, percentOf } from '../savings';
import type { BudgetRow } from '../types';

const line = (day: string, amount: number, extra: Partial<Line> = {}): Line => ({
  day,
  type: 'expense',
  amount,
  category: 'food',
  category_id: null,
  ...extra,
});
const budget = (extra: Partial<BudgetRow> = {}): BudgetRow => ({
  id: 'b',
  name: null,
  category: 'food',
  category_id: null,
  amount: 1000,
  period: 'month',
  calendar: 'ad',
  start_day: '2026-10-15',
  end_day: null,
  rollover: 0,
  alert_percent: 80,
  archived_at: null,
  created_at: '',
  updated_at: '',
  deleted_at: null,
  ...extra,
});
const own = new Map([['momo', { name: 'Momo', parent: 'food' }]]);
const TODAY = '2026-12-24';

describe('budgets', () => {
  const lines = [
    line('2026-10-02', 300),
    line('2026-11-10', 1400),
    line('2026-12-01', 700, { category: null, category_id: 'momo' }),
    line('2026-12-02', 200),
    line('2026-12-03', 100, { type: 'refund' }),
    line('2026-12-04', 5000, { category: 'housing' }),
    line('2026-12-05', 5000, { type: 'income', category: 'salary' }),
  ];

  it('cover their month, with own subcategories and refunds', () => {
    expect(budgetNow(budget(), lines, own, TODAY)).toMatchObject({
      spent: 800,
      left: 200,
      level: 'warn',
    });
  });

  it('carry over what was left, but not what was overspent', () => {
    const months = budgetHistory(budget({ rollover: 1 }), lines, own, TODAY);
    expect(months.map((m) => [m.carried, m.spent, m.left, m.level])).toEqual([
      [0, 300, 700, 'ok'],
      [700, 1400, 300, 'warn'],
      [300, 800, 500, 'ok'],
    ]);
  });

  it('follow Nepali months, including a 32-day one', () => {
    // Asar 2083 runs 15 June to 16 July 2026.
    const asar = budget({ calendar: 'bs', start_day: '2026-06-20' });
    const days = [line('2026-06-14', 1), line('2026-06-15', 10), line('2026-07-16', 100)];
    const now = budgetNow(asar, days, own, '2026-07-16');
    expect(now.range).toEqual({ from: '2026-06-15', to: '2026-07-16' });
    expect(now.spent).toBe(110);
  });

  it('for everything count every expense; for an own category only that', () => {
    const all = budget({ category: null });
    expect(countsFor(all, lines[5], own)).toBe(true);
    expect(countsFor(all, lines[6], own)).toBe(false);
    const momo = budget({ category: null, category_id: 'momo' });
    expect(lines.filter((l) => countsFor(momo, l, own))).toEqual([lines[2]]);
  });
});

describe('bills', () => {
  const quarterly = {
    recurrence: JSON.stringify({ kind: 'monthly', interval: 3 }),
    first_due: '2026-11-30',
    next_due: '2026-11-30',
    end_day: '2027-08-30',
  };
  it('list what’s due, up to their last day', () => {
    expect(duesUntil(quarterly, '2028-01-01')).toEqual([
      '2026-11-30',
      '2027-02-28',
      '2027-05-30',
      '2027-08-30',
    ]);
  });
  it('stop rather than loop when the repeat can’t be read', () => {
    expect(followingDue({ ...quarterly, recurrence: '{}' })).toBeNull();
    expect(duesUntil({ ...quarterly, recurrence: 'x' }, '2028-01-01')).toEqual(['2026-11-30']);
  });
});

describe('savings', () => {
  it('never says 100% before it’s true', () => {
    expect([percentOf(999, 1000), percentOf(1000, 1000), percentOf(-5, 10)]).toEqual([99, 100, 0]);
  });
  it('says what to set aside, always enough', () => {
    const need = monthlyNeed(1_000_000, 0, '2027-12-24', TODAY)!;
    expect(need % 100).toBe(0);
    expect(need * 12.01).toBeGreaterThanOrEqual(1_000_000);
    expect(monthlyNeed(100, 0, TODAY, TODAY)).toBeNull();
    expect(monthlyNeed(100, 100, '2027-12-24', TODAY)).toBeNull();
  });
});

it('a year report adds up and stops at this month', () => {
  const lines = [
    line('2026-01-31', 400),
    line('2026-02-01', 1000, { type: 'income', category: 'salary' }),
    line('2025-12-31', 9999),
  ];
  const worth = { opening: 50, changes: lines.map((l) => ({ day: l.day, amount: 1 })) };
  const report = yearReport(2026, 'ad', lines, worth, own, '2026-03-05');
  expect(report.months.map((m) => [m.income, m.spending, m.netWorth])).toEqual([
    [0, 400, 52],
    [1000, 0, 53],
    [0, 0, 53],
  ]);
  expect(report.total).toMatchObject({ income: 1000, spending: 400, left: 600 });
  expect(report.savingsRate).toBe(60);
});
