import { Canvas, Fill, LinearGradient, vec } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { finishes, type FrameFinish } from './tokens';

const STOPS = [0, 0.42, 0.68, 1];

/** A moulding drawn by Skia: a diagonal sweep of light across it. Fills its parent. */
export function Gilt({ finish = 'gilt' }: { finish?: FrameFinish }) {
  const size = useSharedValue({ width: 0, height: 0 });
  const end = useDerivedValue(() => vec(size.value.width, size.value.height));
  return (
    <Canvas style={StyleSheet.absoluteFill} onSize={size} pointerEvents="none">
      <Fill>
        <LinearGradient
          start={vec(0, 0)}
          end={end}
          colors={[...finishes[finish]]}
          positions={STOPS}
        />
      </Fill>
    </Canvas>
  );
}
