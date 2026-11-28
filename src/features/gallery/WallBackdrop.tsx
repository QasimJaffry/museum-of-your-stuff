import { Canvas, Group, LinearGradient, Rect, Shadow, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { gilt, useTheme } from '@/ui';

import type { WallMetrics } from './wall';

/** Vertical brush marks in the paint, every 7 points. */
const STRIPE = 7;
/** Floorboards, a board every 17 points. */
const BOARD = 17;

/**
 * The room behind the objects, drawn by Skia: painted wall, brass picture
 * rail, skirting board and oak floor. It does not move; the objects scroll
 * past in front of it.
 */
export function WallBackdrop({
  width,
  height,
  metrics,
}: {
  width: number;
  height: number;
  metrics: WallMetrics;
}) {
  const { colors } = useTheme();
  const stripes = useMemo(
    () => Array.from({ length: Math.ceil(width / STRIPE) }, (_, i) => i * STRIPE),
    [width],
  );
  const boards = useMemo(
    () =>
      Array.from(
        { length: Math.ceil((height - metrics.floorY) / BOARD) },
        (_, i) => metrics.floorY + 12 + i * BOARD,
      ),
    [height, metrics.floorY],
  );

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height} color={colors.wall} />
      <Group opacity={0.05}>
        {stripes.map((x) => (
          <Rect key={x} x={x} y={0} width={2} height={metrics.floorY} color="#000000" />
        ))}
      </Group>

      <Rect x={0} y={metrics.railY} width={width} height={5}>
        <LinearGradient
          start={vec(0, metrics.railY)}
          end={vec(0, metrics.railY + 5)}
          colors={[gilt[0], gilt[3]]}
        />
        <Shadow dx={0} dy={3} blur={3} color="rgba(0,0,0,0.4)" />
      </Rect>

      <Rect
        x={0}
        y={metrics.floorY}
        width={width}
        height={height - metrics.floorY}
        color={colors.floor}
      />
      <Group opacity={0.22}>
        {boards.map((y) => (
          <Rect key={y} x={0} y={y} width={width} height={1} color="#000000" />
        ))}
      </Group>
      <Rect x={0} y={metrics.floorY + 12} width={width} height={60}>
        <LinearGradient
          start={vec(0, metrics.floorY + 12)}
          end={vec(0, metrics.floorY + 72)}
          colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0)']}
        />
      </Rect>
      <Rect x={0} y={metrics.floorY} width={width} height={12} color="#2A100E" />
    </Canvas>
  );
}
