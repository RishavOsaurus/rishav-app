/**
 * Stands in for expo-contacts. A test chooses what the picker returns
 * (`__fake.pick(details)`, or null for cancel) and what permission says.
 * Only made-up people here.
 */
function createContactsFake() {
  const state = {
    permission: { granted: true, status: 'granted', accessPrivileges: 'all' },
    picked: null,
  };
  const ContactField = {
    FULL_NAME: 'fullName',
    GIVEN_NAME: 'givenName',
    FAMILY_NAME: 'familyName',
    PHONES: 'phones',
    EMAILS: 'emails',
    BIRTHDAY: 'birthday',
  };
  const fake = {
    __esModule: true,
    ContactField,
    requestPermissionsAsync: jest.fn(async () => state.permission),
    getPermissionsAsync: jest.fn(async () => state.permission),
    Contact: {
      presentPicker: jest.fn(async () =>
        state.picked === null ? null : { getDetails: async () => state.picked },
      ),
    },
    __fake: {
      reset() {
        state.permission = { granted: true, status: 'granted', accessPrivileges: 'all' };
        state.picked = null;
        fake.requestPermissionsAsync.mockClear();
        fake.getPermissionsAsync.mockClear();
        fake.Contact.presentPicker.mockClear();
      },
      pick(details) {
        state.picked = details;
      },
      deny() {
        state.permission = { granted: false, status: 'denied', accessPrivileges: 'none' };
      },
    },
  };
  return fake;
}

module.exports = { createContactsFake };
