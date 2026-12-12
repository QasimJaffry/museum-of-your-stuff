/* global jest */
// Reanimated 4.7's own mock fails to load under the jest-expo native preset
// (it mixes the web and native modules). This stand-in keeps the same shapes:
// shared values hold plain values, animations jump to their target, and
// Animated views are plain views.
const { View, ScrollView, FlatList, Text, Image } = jest.requireActual('react-native');

const identity = (value) => value;
const chain = () => {
  const builder = new Proxy({}, { get: () => () => builder });
  return builder;
};
const Animated = {
  View,
  ScrollView,
  FlatList,
  Text,
  Image,
  createAnimatedComponent: identity,
};

module.exports = {
  __esModule: true,
  default: Animated,
  ...Animated,
  useSharedValue: (value) => ({ value, get: () => value, set: () => undefined }),
  useDerivedValue: (fn) => ({ value: fn() }),
  useAnimatedStyle: (fn) => fn(),
  useAnimatedProps: (fn) => fn(),
  useAnimatedScrollHandler: () => () => undefined,
  useEvent: () => () => undefined,
  useHandler: () => ({ context: {}, doDependenciesDiffer: false, useWeb: false }),
  useComposedEventHandler: () => () => undefined,
  useAnimatedRef: () => ({ current: null }),
  useReducedMotion: () => false,
  withTiming: identity,
  withSpring: identity,
  withDelay: (_delay, value) => value,
  withSequence: (...values) => values.at(-1),
  withRepeat: identity,
  cancelAnimation: () => undefined,
  runOnJS: identity,
  runOnUI: identity,
  scheduleOnRN: (fn, ...args) => fn(...args),
  interpolate: (_value, _input, output) => output[0],
  Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
  Easing: new Proxy({}, { get: () => () => identity }),
  FadeIn: chain(),
  FadeOut: chain(),
  ZoomIn: chain(),
  Keyframe: class {
    duration() {
      return this;
    }
  },
  SlideInRight: chain(),
  // CSS animations are style; the stand-in keeps the rule and plays nothing.
  css: { keyframes: identity, create: identity },
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
};
