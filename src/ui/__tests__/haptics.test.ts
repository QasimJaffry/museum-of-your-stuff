import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { feel } from '../haptics';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  performAndroidHapticsAsync: jest.fn(),
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

const engine = jest.mocked(Haptics.performAndroidHapticsAsync);
const motor = jest.mocked(Haptics.selectionAsync);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('feel on Android', () => {
  const os = Platform.OS;
  beforeAll(() => void Object.defineProperty(Platform, 'OS', { value: 'android' }));
  afterAll(() => void Object.defineProperty(Platform, 'OS', { value: os }));
  beforeEach(() => jest.clearAllMocks());

  it('uses the haptics engine when the phone has the effect', async () => {
    engine.mockResolvedValueOnce();
    feel.tick();
    await settle();
    expect(engine).toHaveBeenCalledWith(Haptics.AndroidHaptics.Segment_Tick);
    expect(motor).not.toHaveBeenCalled();
  });

  it('falls back to the motor, and never throws, when the phone is too old for it', async () => {
    engine.mockRejectedValueOnce(new Error('This device does not support segment-tick'));
    motor.mockRejectedValueOnce(new Error('no motor either'));
    expect(() => feel.tick()).not.toThrow();
    await settle();
    expect(motor).toHaveBeenCalledTimes(1);
  });
});
