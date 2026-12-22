/**
 * An in-memory stand-in for expo-notifications under Jest. Tests read and
 * steer it through `__fake` (permission, scheduled list, delivered responses).
 */
function createNotificationsFake() {
  const state = {
    permission: { granted: true, canAskAgain: true, status: 'granted' },
    scheduled: new Map(),
    categories: new Map(),
    channels: new Map(),
    responseListeners: new Set(),
    lastResponse: null,
    handler: null,
  };
  const fake = {
    __esModule: true,
    SchedulableTriggerInputTypes: { DATE: 'date' },
    AndroidImportance: { HIGH: 6, DEFAULT: 5 },
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
    setNotificationHandler: (handler) => {
      state.handler = handler;
    },
    getPermissionsAsync: async () => ({ ...state.permission }),
    requestPermissionsAsync: async () => ({ ...state.permission }),
    setNotificationChannelAsync: async (id, channel) => {
      state.channels.set(id, channel);
      return channel;
    },
    setNotificationCategoryAsync: async (identifier, actions) => {
      state.categories.set(identifier, actions);
      return { identifier, actions };
    },
    scheduleNotificationAsync: async ({ identifier, content, trigger }) => {
      state.scheduled.set(identifier, { identifier, content, trigger });
      return identifier;
    },
    cancelScheduledNotificationAsync: async (identifier) => {
      state.scheduled.delete(identifier);
    },
    getAllScheduledNotificationsAsync: async () =>
      [...state.scheduled.values()].map(({ identifier, content, trigger }) => ({
        identifier,
        content,
        trigger,
      })),
    addNotificationResponseReceivedListener: (listener) => {
      state.responseListeners.add(listener);
      return { remove: () => state.responseListeners.delete(listener) };
    },
    getLastNotificationResponseAsync: async () => state.lastResponse,
    clearLastNotificationResponseAsync: async () => {
      state.lastResponse = null;
    },
    __fake: {
      state,
      reset() {
        state.permission = { granted: true, canAskAgain: true, status: 'granted' };
        state.scheduled.clear();
        state.categories.clear();
        state.channels.clear();
        state.responseListeners.clear();
        state.lastResponse = null;
        state.handler = null;
      },
      /** Simulates the person pressing a notification or one of its buttons. */
      respond(identifier, actionIdentifier, data) {
        const response = {
          actionIdentifier,
          notification: {
            date: Date.now(),
            request: { identifier, content: { data }, trigger: null },
          },
        };
        state.lastResponse = response;
        state.responseListeners.forEach((l) => l(response));
        return response;
      },
    },
  };
  return fake;
}

module.exports = { createNotificationsFake };
