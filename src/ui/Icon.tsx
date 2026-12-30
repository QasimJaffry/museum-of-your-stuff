import { Canvas, Circle, Group, Path } from '@shopify/react-native-skia';

/** Line icons on a 24 grid, drawn here so they belong to this building rather than an icon set. */
const PATHS = {
  catalogue: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  curators: ['M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5', 'M15.5 14.6c2.9.3 5 2.3 5 5.4'],
  exhibitions: ['M4 4h16v11H4z', 'M9 19h6', 'M12 15v4'],
  office: ['M11 13L20 4', 'M17 7l2 2', 'M14.5 9.5l2 2'],
  share: ['M12 15V3', 'M7.5 7.5L12 3l4.5 4.5', 'M5 12v7.5h14V12'],
  moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  camera: ['M3 8h4l2-3h6l2 3h4v12H3z'],
  wings: ['M3 4h18v16H3z', 'M3 12h7', 'M10 4v4', 'M10 16v4', 'M14 12h7', 'M14 12v8'],
} as const;
const CIRCLES: Partial<Record<IconName, readonly [number, number, number][]>> = {
  curators: [
    [9, 8, 3.5],
    [16, 8.5, 3],
  ],
  office: [[7.5, 16.5, 4]],
  camera: [[12, 13.5, 3.8]],
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group
        transform={[{ scale: size / 24 }]}
        style="stroke"
        strokeWidth={2}
        strokeCap="round"
        strokeJoin="round"
        color={color}
      >
        {PATHS[name].map((d) => (
          <Path key={d} path={d} />
        ))}
        {(CIRCLES[name] ?? []).map(([cx, cy, r]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </Group>
    </Canvas>
  );
}
