import { weekdayShort } from '../format';
import { holidayNote, holidaysOn, isDayOff, noticeDays } from '../holidays';

const names = (date: string) => holidaysOn(date).map((h) => h.name);

describe('holidaysOn', () => {
  // The AD date and weekday printed next to each day in published copies of the 2083 notice.
  it.each([
    ['Tue', '2026-04-14', 'Nepali New Year'],
    ['Fri', '2026-05-01', 'Buddha Jayanti'],
    ['Fri', '2026-05-29', 'Republic Day'],
    ['Fri', '2026-08-28', 'Janai Purnima / Raksha Bandhan'],
    ['Sat', '2026-08-29', 'Gai Jatra'],
    ['Fri', '2026-09-04', 'Krishna Janmashtami'],
    ['Mon', '2026-09-14', 'Haritalika Teej'],
    ['Sat', '2026-09-19', 'Constitution Day'],
    ['Fri', '2026-09-25', 'Indra Jatra'],
    ['Sun', '2026-10-04', 'Jitiya'],
    ['Sun', '2026-10-11', 'Ghatasthapana'],
    ['Sat', '2026-10-17', 'Dashain'],
    ['Fri', '2026-10-23', 'Dashain'],
    ['Sun', '2026-11-08', 'Tihar'],
    ['Wed', '2026-11-11', 'Falgunanda Jayanti'],
    ['Thu', '2026-11-12', 'Tihar'],
    ['Sun', '2026-11-15', 'Chhath'],
    ['Thu', '2026-12-03', 'Day of Persons with Disabilities'],
    ['Thu', '2026-12-24', 'Udhauli / Yomari Punhi'],
    ['Fri', '2026-12-25', 'Christmas Day'],
    ['Wed', '2026-12-30', 'Tamu Lhosar'],
    ['Mon', '2027-01-11', 'Prithvi Jayanti'],
    ['Fri', '2027-01-15', 'Maghe Sankranti'],
    ['Sat', '2027-01-30', 'Martyrs’ Day'],
    ['Sun', '2027-02-07', 'Sonam Lhosar'],
    ['Thu', '2027-02-11', 'Basanta Panchami'],
    ['Fri', '2027-02-19', 'Democracy Day'],
    ['Sat', '2027-03-06', 'Maha Shivaratri'],
    ['Mon', '2027-03-08', 'International Women’s Day'],
    ['Tue', '2027-03-09', 'Gyalpo Lhosar'],
    ['Sun', '2027-03-21', 'Fagu Purnima (Holi)'],
    ['Mon', '2027-03-22', 'Fagu Purnima (Holi)'],
    ['Tue', '2027-04-06', 'Ghode Jatra'],
  ])('%s %s is %s', (day, date, name) => {
    expect(weekdayShort(date)).toBe(day);
    expect(names(date)).toContain(name);
  });

  it('lists only days that exist, all within 2083', () => {
    for (const { date } of noticeDays()) {
      expect(date).not.toBeNull();
      expect(date! >= '2026-04-14' && date! <= '2027-04-13').toBe(true);
    }
  });

  it('has nothing on an ordinary day or before 2083', () => {
    expect(names('2026-12-23')).toEqual([]);
    expect(names('2025-12-25')).toEqual([]);
  });

  it('knows a day off for everyone from one for some', () => {
    expect(isDayOff(holidaysOn('2026-12-25'))).toBe(true);
    expect(isDayOff(holidaysOn('2027-02-11'))).toBe(false);
    expect(isDayOff([])).toBe(false);
  });

  it('shows only fixed days for a year whose notice is not added', () => {
    expect(names('2027-04-14')).toEqual(['Nepali New Year']);
    expect(names('2027-05-01')).toEqual(['Labour Day']);
    expect(names('2027-12-25')).toEqual(['Christmas Day']);
    expect(names('2027-10-20')).toEqual([]); // Dashain 2084 is not guessed
  });
});

describe('holidayNote', () => {
  it('says so when a month’s festivals are not known', () => {
    expect(holidayNote({ cal: 'bs', year: 2083, month: 9 })).toBeNull();
    expect(holidayNote({ cal: 'bs', year: 2084, month: 6 })).toContain('2084');
    expect(holidayNote({ cal: 'ad', year: 2027, month: 4 })).toContain('2084');
    expect(holidayNote({ cal: 'ad', year: 2026, month: 3 })).toBe(
      'Holidays show from Baisakh 2083.',
    );
  });
});
