/**
 * An in-memory stand-in for react-native-alarm-scheduler under Jest, with our
 * native Snooze patch. Tests steer it through `__fake`: permission, and the
 * buttons on a ringing alarm.
 */
function createAlarmsFake() {
  const state = { status: 'authorized', alarms: new Map(), actions: [], listeners: new Set() };
  let next = 1;
  const press = (alarmId, action, extra = {}, timestamp = Date.now()) => {
    const event = { id: `press-${next++}`, alarmId, action, timestamp, ...extra };
    state.actions.push(event);
    state.listeners.forEach((l) => l(event));
  };
  const alarms = {
    getPermissionsAsync: async () => ({ status: state.status }),
    requestPermissionsAsync: jest.fn(async () => {
      if (state.status === 'notDetermined') state.status = 'authorized';
      return { status: state.status };
    }),
    scheduleAlarmAsync: jest.fn(async (alarm) => {
      if (!/^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/.test(alarm.id)) {
        throw new Error('Alarm id must be a UUID string on iOS.');
      }
      const { metadata } = alarm.ios;
      const stored = {
        ...alarm,
        metadata: { ...metadata, alarmId: alarm.id, title: alarm.title },
      };
      state.alarms.set(alarm.id, stored);
      return stored;
    }),
    // Like the phone: cancelling also forgets unhandled button presses.
    cancelAlarmAsync: jest.fn(async (id) => {
      state.actions = state.actions.filter((a) => a.alarmId !== id);
      return state.alarms.delete(id);
    }),
    getScheduledAlarmsAsync: async () => [...state.alarms.values()],
    getPendingAlarmActionsAsync: async () => [...state.actions],
    clearPendingAlarmActionsAsync: async (ids) => {
      state.actions = ids ? state.actions.filter((a) => !ids.includes(a.id)) : [];
    },
    addListener: (_event, listener) => {
      state.listeners.add(listener);
      return { remove: () => state.listeners.delete(listener) };
    },
  };
  return {
    __esModule: true,
    default: alarms,
    __fake: {
      state,
      reset() {
        state.status = 'authorized';
        state.alarms.clear();
        state.actions = [];
        state.listeners.clear();
        jest.clearAllMocks();
      },
      done: (id, at) => press(id, 'nativeStop', {}, at),
      /** Snooze as the patched phone code does it: the next ring is already set. */
      snooze(id, at = Date.now()) {
        const until = at + state.alarms.get(id).ios.metadata.snoozeMinutes * 60_000;
        state.alarms.set(id, { ...state.alarms.get(id), snoozedUntil: until, timestamp: until });
        press(id, 'secondaryOpen', { snoozedUntil: until }, at);
      },
      /** Snooze when the phone refused to set the next ring. */
      failedSnooze: (id, at) => press(id, 'secondaryOpen', {}, at),
    },
  };
}

module.exports = { createAlarmsFake };
