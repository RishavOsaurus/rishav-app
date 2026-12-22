import { contactToForm } from '../contact-map';
import { dateInputSchema, lastContactSchema, personInputSchema } from '../schema';

const person = personInputSchema('2026-12-16');

describe('person and date schemas', () => {
  it('fills defaults and empties blank fields', () => {
    expect(person.parse({ name: ' Sita ', phone: '', email: '' })).toEqual({
      name: 'Sita',
      relationship: null,
      category: 'other',
      phone: null,
      email: null,
      notes: null,
      birthday: null,
    });
  });

  it('checks email, phone and birthday', () => {
    expect(person.safeParse({ name: 'A', email: 'nope' }).success).toBe(false);
    expect(person.safeParse({ name: 'A', email: 'a@b.co' }).success).toBe(true);
    expect(person.safeParse({ name: 'A', phone: '+977 980-000 0000' }).success).toBe(true);
    expect(person.safeParse({ name: 'A', phone: 'call me' }).success).toBe(false);
    expect(person.safeParse({ name: 'A', birthday: { month: 4, day: 31 } }).success).toBe(false);
    expect(person.safeParse({ name: 'A', birthday: { month: 2, day: 29 } }).success).toBe(true);
    expect(
      person.safeParse({ name: 'A', birthday: { month: 2, day: 29, year: 2023 } }).success,
    ).toBe(false);
    expect(
      person.safeParse({ name: 'A', birthday: { month: 12, day: 17, year: 2026 } }).success,
    ).toBe(false);
    expect(person.safeParse({ name: '' }).success).toBe(false);
  });

  it('needs a name for a custom date and drops it otherwise', () => {
    const date = { month: 5, day: 1, year: null };
    expect(dateInputSchema.safeParse({ kind: 'custom', date }).success).toBe(false);
    expect(dateInputSchema.parse({ kind: 'anniversary', label: 'x', date }).label).toBeNull();
    expect(dateInputSchema.parse({ kind: 'custom', label: 'Name day', date }).label).toBe(
      'Name day',
    );
  });

  it('keeps last in touch in the past', () => {
    const s = lastContactSchema('2026-12-16');
    expect(s.safeParse('2026-12-16').success).toBe(true);
    expect(s.safeParse('2026-12-17').success).toBe(false);
  });
});

describe('contactToForm', () => {
  it('takes the name, first number and email, and a complete birthday', () => {
    expect(
      contactToForm({
        givenName: 'Sita',
        familyName: 'Rai',
        phones: [{ number: ' ' }, { number: '+977 9800000000' }],
        emails: [{ address: 'sita@example.com' }],
        birthday: { day: 14, month: 3, year: 1996 },
      }),
    ).toEqual({
      name: 'Sita Rai',
      phone: '+977 9800000000',
      email: 'sita@example.com',
      birthday: { month: 3, day: 14, year: 1996 },
    });
  });

  it('leaves missing parts empty', () => {
    expect(contactToForm({ fullName: 'Mum' })).toEqual({
      name: 'Mum',
      phone: '',
      email: '',
      birthday: null,
    });
    expect(contactToForm({ fullName: 'A', birthday: { day: '5', month: '6' } }).birthday).toEqual({
      month: 6,
      day: 5,
      year: null,
    });
    expect(contactToForm({ birthday: { day: 5 } })).toMatchObject({ name: '', birthday: null });
  });
});
