// Worklets run on the UI thread natively; in tests they run in place.
module.exports = {
  scheduleOnRN: (fn, ...args) => fn(...args),
  scheduleOnUI: (fn, ...args) => fn(...args),
  runOnJS: (fn) => fn,
  runOnUI: (fn) => fn,
  runOnUISync: (fn) => fn(),
  isWorkletFunction: () => false,
};
