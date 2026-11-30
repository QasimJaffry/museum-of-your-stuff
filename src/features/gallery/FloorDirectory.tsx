import { Canvas, Circle, Group, Path } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { strings } from '@/strings';
import { Button, Gilt, minTouchTarget, spacing, Text, useTheme } from '@/ui';

const ICON = 26;
/** How far the Acquire plate stands above the plinth. */
const PLATE_OVERLAP = 24;

/**
 * Each room's sign, drawn in brass line on a 24 grid: a card drawer, an easel,
 * a floor plan, a key. Drawn here rather than taken from an icon set, so they
 * belong to this building.
 */
const SIGNS = {
  catalogue: ['M3 9h18v11H3z', 'M3 9l2.5-4h13L21 9', 'M9 12.5h6v3H9z', 'M11 17.5h2'],
  exhibitions: ['M5 4h14v9H5z', 'M8 7h8', 'M8 10h5', 'M12 2v2', 'M9 13l-3 8', 'M15 13l3 8'],
  wings: ['M3 4h18v16H3z', 'M3 12h7', 'M10 4v4', 'M10 16v4', 'M14 12h7', 'M14 12v8'],
  office: ['M11 13L20 4', 'M17 7l2 2', 'M14.5 9.5l2 2'],
} as const;
type Room = keyof typeof SIGNS;

const DOORS: { room: Room; href: Href }[] = [
  { room: 'catalogue', href: '/catalogue' },
  { room: 'exhibitions', href: '/exhibitions' },
  { room: 'wings', href: '/wings' },
  { room: 'office', href: '/office' },
];

function Sign({ room, colour }: { room: Room; colour: string }) {
  return (
    <Canvas style={styles.icon} pointerEvents="none">
      <Group
        transform={[{ scale: ICON / 24 }]}
        style="stroke"
        strokeWidth={1.5}
        strokeCap="round"
        strokeJoin="round"
        color={colour}
      >
        {SIGNS[room].map((d) => (
          <Path key={d} path={d} />
        ))}
        {/* The key's bow. */}
        {room === 'office' ? <Circle cx={7.5} cy={16.5} r={4} /> : null}
      </Group>
    </Canvas>
  );
}

function Door({ room, href }: { room: Room; href: Href }) {
  const { colors } = useTheme();
  const label = strings.gallery.nav[room];
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        router.push(href);
      }}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.door, pressed && styles.pressed]}
    >
      <Sign room={room} colour={colors.rope} />
      <Text variant="caption" color="rope" style={styles.word}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The floor directory: an ebony plinth along the foot of the wall with a door
 * to each room, and the Acquire plate set on top of it, the one thing in the
 * Gallery that adds to the museum.
 */
export function FloorDirectory({ bottom, onAcquire }: { bottom: number; onAcquire: () => void }) {
  return (
    <View style={[styles.directory, { bottom }]}>
      <View style={styles.plinth}>
        <View style={styles.edge}>
          <Gilt />
        </View>
        <View style={styles.row}>
          {DOORS.map((door) => (
            <Door key={door.room} {...door} />
          ))}
        </View>
      </View>
      <View style={styles.plate}>
        <Button label={strings.vocabulary.acquire} onPress={onAcquire} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  directory: { position: 'absolute', left: spacing.md, right: spacing.md },
  plinth: {
    marginTop: PLATE_OVERLAP,
    backgroundColor: '#17100D',
    borderRadius: 3,
    boxShadow: '0px 8px 16px rgba(0, 0, 0, 0.55)',
  },
  // A gilt moulding along the plinth's top.
  edge: { height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingTop: PLATE_OVERLAP + spacing.md,
    paddingBottom: spacing.sm,
  },
  door: {
    flex: 1,
    minHeight: minTouchTarget + spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  icon: { width: ICON, height: ICON },
  word: { textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 11 },
  pressed: { opacity: 0.6, transform: [{ translateY: 1 }] },
  // The plate stands on the plinth's gilt edge, half above it.
  plate: { position: 'absolute', top: 0, alignSelf: 'center', minWidth: 168 },
});
