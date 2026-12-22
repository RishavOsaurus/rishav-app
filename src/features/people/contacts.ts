import { Contact, ContactField, requestPermissionsAsync } from 'expo-contacts';

import { contactToForm, type ContactFormValues } from './domain/contact-map';

/** The owner said no to Contacts (or the phone has it turned off for this app). */
export class ContactsPermissionError extends Error {
  constructor() {
    super('To pick from contacts, allow Contacts for this app in Settings.');
  }
}

const FIELDS = [
  ContactField.FULL_NAME,
  ContactField.GIVEN_NAME,
  ContactField.FAMILY_NAME,
  ContactField.PHONES,
  ContactField.EMAILS,
  ContactField.BIRTHDAY,
] as const;

/**
 * Opens the phone's own contact chooser and returns the chosen person as
 * form values, or null if the owner cancels. Reading the chosen contact needs
 * Contacts permission, asked for the first time here; on iOS 18 the owner can
 * share only selected contacts. Nothing else in the address book is read, and
 * nothing stays linked to it.
 */
export async function pickContact(): Promise<ContactFormValues | null> {
  const permission = await requestPermissionsAsync();
  if (!permission.granted && permission.accessPrivileges !== 'limited') {
    throw new ContactsPermissionError();
  }
  const contact = await Contact.presentPicker();
  if (!contact) return null;
  return contactToForm(await contact.getDetails(FIELDS));
}
