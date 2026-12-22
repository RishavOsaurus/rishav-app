/** The parts of a picked contact this app reads (a subset of expo-contacts' fields). */
export type PickedContact = {
  fullName?: string | null;
  givenName?: string | null;
  familyName?: string | null;
  phones?: readonly { number?: string | null }[] | null;
  emails?: readonly { address?: string | null }[] | null;
  birthday?: {
    day?: number | string | null;
    month?: number | string | null;
    year?: number | string | null;
  } | null;
};

export type ContactFormValues = {
  name: string;
  phone: string;
  email: string;
  birthday: { month: number; day: number; year: number | null } | null;
};

const num = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
};

/**
 * Turns a contact picked from the phone into person-form values: the name,
 * the first phone number and email, and the birthday when it's complete.
 * Anything missing is left empty for the owner to fill in.
 */
export function contactToForm(contact: PickedContact): ContactFormValues {
  const name =
    contact.fullName?.trim() ||
    [contact.givenName, contact.familyName]
      .map((p) => p?.trim())
      .filter(Boolean)
      .join(' ');
  const phone = contact.phones?.find((p) => p.number?.trim())?.number?.trim() ?? '';
  const email = contact.emails?.find((e) => e.address?.trim())?.address?.trim() ?? '';
  const b = contact.birthday;
  const month = num(b?.month);
  const day = num(b?.day);
  const year = num(b?.year);
  const birthday =
    month !== null && day !== null && month >= 1 && month <= 12 && day >= 1 && day <= 31
      ? { month, day, year: year !== null && year >= 1900 ? year : null }
      : null;
  return {
    name: name.slice(0, 100),
    phone: phone.slice(0, 40),
    email: email.slice(0, 254),
    birthday,
  };
}
