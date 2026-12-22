// A small Reanimated stand-in for tests, covering what the app uses.
// Extend it when the app uses more of Reanimated.
const { View } = jest.requireActual('react-native');

const Animated = { View, call: () => {} };

module.exports = {
  __esModule: true,
  default: Animated,
  View,
  cubicBezier: () => 'ease-out',
  useReducedMotion: () => false,
};
