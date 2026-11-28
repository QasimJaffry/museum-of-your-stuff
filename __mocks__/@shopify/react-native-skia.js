/* global jest */
// Skia draws natively; its own Jest environment replaces the React Native one,
// so tests use this stand-in. Canvas is a plain View; every drawing node
// renders nothing; helpers return plain values.
const React = require('react');
const { View } = jest.requireActual('react-native');

const nothing = () => null;
const path = () => {
  const p = new Proxy({}, { get: () => () => p });
  return p;
};
const named = {
  Canvas: ({ children: _children, onSize: _onSize, ...props }) => React.createElement(View, props),
  vec: (x = 0, y = 0) => ({ x, y }),
  rect: (x, y, width, height) => ({ x, y, width, height }),
  Skia: { Path: { Make: path }, Color: (c) => c },
  useCanvasSize: () => ({ ref: { current: null }, size: { width: 0, height: 0 } }),
};
module.exports = new Proxy(named, {
  get: (target, key) => (key in target ? target[key] : key === '__esModule' ? true : nothing),
});
