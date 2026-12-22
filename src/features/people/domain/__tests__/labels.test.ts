import { initials, avatarTone } from '../avatar';
import { annualLabel, dateTitle, reminderBody, whenLabel, yearsLabel } from '../labels';

describe('labels', () => {
  it('says when', () => {
    expect(whenLabel('2026-12-16', '2026-12-16')).toBe('Today');
    expect(whenLabel('2026-12-17', '2026-12-16')).toBe('Tomorrow');
    expect(whenLabel('2026-12-20', '2026-12-16')).toBe('Sun 20 Dec · in 4 days');
  });

  it('names dates and years', () => {
    expect(annualLabel(3, 14)).toBe('14 Mar');
    expect(annualLabel(3, 14, 1996)).toBe('14 Mar 1996');
    expect(dateTitle('birthday', null)).toBe('Birthday');
    expect(dateTitle('custom', 'Name day')).toBe('Name day');
    expect(yearsLabel('birthday', 30)).toBe('Turns 30');
    expect(yearsLabel('anniversary', 1)).toBe('1 year');
    expect(yearsLabel('anniversary', null)).toBeNull();
  });

  it('writes the notification line', () => {
    expect(reminderBody('birthday', null, 30, true)).toBe('Birthday tomorrow · turns 30');
    expect(reminderBody('anniversary', null, 25, false)).toBe('Anniversary today · 25 years');
    expect(reminderBody('custom', 'Name day', null, true)).toBe('Name day tomorrow');
  });

  it('makes initials and a stable tone', () => {
    expect(initials('Sita Rai')).toBe('SR');
    expect(initials('  mum ')).toBe('M');
    expect(initials('Ram Bahadur Thapa')).toBe('RT');
    expect(initials('')).toBe('?');
    const t = avatarTone('3f2c1a');
    expect(t).toBeGreaterThanOrEqual(1);
    expect(t).toBeLessThanOrEqual(6);
    expect(avatarTone('3f2c1a')).toBe(t);
  });
});
