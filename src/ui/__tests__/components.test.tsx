import { render, screen } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';

import { SAMPLE_LABEL } from '@/core/label/sample';
import { strings } from '@/strings';

import { Button } from '../Button';
import { Sticker } from '../Sticker';
import { LabelCard, typedLength } from '../LabelCard';
import { ThemeProvider } from '../theme';
import { fontFamily, palettes, type WallName } from '../tokens';

interface Node {
  type: string;
  props: Record<string, unknown>;
  children: (Node | string)[] | null;
}

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && 'type' in value;

function walk(node: Node | string | null, visit: (node: Node) => void): void {
  if (!isNode(node)) return;
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

function textOf(node: Node | string | null): string {
  if (typeof node === 'string') return node;
  if (!isNode(node)) return '';
  return (node.children ?? []).map(textOf).join('');
}

const tree = (): Node => {
  const json = screen.toJSON();
  if (!isNode(json)) throw new Error('Expected a single root node.');
  return json;
};

const SCALES = [1, 2] as const;
const WALLS: WallName[] = ['day', 'night'];
const cases = WALLS.flatMap((wall) => SCALES.map((scale) => ({ wall, scale })));

/**
 * Jest has no layout engine, so these tests cannot see clipping. They hold the
 * components to the rules that prevent it: nothing limits lines, nothing turns
 * off font scaling, nothing has a fixed height. Clipping at 200% is confirmed
 * on a device (see README, "Not yet verified").
 */
function expectNothingCanClip(root: Node): void {
  walk(root, (node) => {
    expect(node.props.numberOfLines).toBeUndefined();
    expect(node.props.allowFontScaling).not.toBe(false);
    expect(node.props.maxFontSizeMultiplier ?? 0).not.toBeGreaterThan(0);
    const style = StyleSheet.flatten(node.props.style as never) as
      Record<string, unknown> | undefined;
    expect(style?.height).toBeUndefined();
    expect(style?.maxHeight).toBeUndefined();
  });
}

describe.each(cases)('$wall gallery at font scale $scale', ({ wall, scale }) => {
  beforeEach(() => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(scale);
  });
  afterEach(() => jest.restoreAllMocks());

  it('LabelCard shows every field of the sample label, in field order', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <LabelCard label={SAMPLE_LABEL} />
      </ThemeProvider>,
    );
    const root = tree();
    const text = textOf(root);
    const order = [
      // The accession number heads the index card.
      '2026.14',
      'Unknown maker (domestic, early 21st century)',
      'Air Fryer, c. 2020s',
      'Moulded plastic, steel, non-stick coating',
      'Tabletop',
      'Gift of the Kitchen Counter',
      'A squat black vessel',
      'for an entire evening.',
    ].map((part) => text.indexOf(part));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).not.toContain(strings.label.revised);
    expectNothingCanClip(root);
  });

  it('LabelCard lays out untyped text, invisible, so the card keeps its shape', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <LabelCard label={SAMPLE_LABEL} typed={7} />
      </ThemeProvider>,
    );
    const root = tree();
    // Every word is laid out from the first keystroke.
    expect(textOf(root)).toContain('for an entire evening.');
    const unwritten: string[] = [];
    const visit = (node: Node | string | null) => {
      if (!isNode(node)) return;
      const style = StyleSheet.flatten(node.props.style as never) as
        Record<string, unknown> | undefined;
      if (style?.color === 'transparent') unwritten.push(textOf(node));
      (node.children ?? []).forEach(visit);
    };
    visit(root);
    // Seven characters of the maker are typed; the rest of it, and every later field, wait.
    expect(unwritten[0]).toBe(SAMPLE_LABEL.maker.slice(7));
    expect(unwritten.join('')).toContain('for an entire evening.');
    expect(typedLength(SAMPLE_LABEL)).toBeGreaterThan(SAMPLE_LABEL.wallText.length);
  });

  it('LabelCard stamps the label only when given a date', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <LabelCard label={SAMPLE_LABEL} stamp="12/01/2026" />
      </ThemeProvider>,
    );
    expect(textOf(tree())).toContain(`${strings.label.stamp}12/01/2026`);
  });

  it('LabelCard uses the palette for this wall', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <LabelCard label={SAMPLE_LABEL} />
      </ThemeProvider>,
    );
    const root = tree();
    // A paper label on the wall: paper ground, ink text.
    expect(StyleSheet.flatten(root.props.style as never)).toMatchObject({
      backgroundColor: palettes[wall].card,
    });
    expect(StyleSheet.flatten(screen.getByText(SAMPLE_LABEL.wallText).props.style)).toMatchObject({
      color: palettes[wall].paperInk,
      fontFamily: fontFamily.sans,
      fontSize: 17,
      lineHeight: 26,
    });
  });

  it('Sticker is described for the screen reader, empty, photographed or cut out', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <Sticker />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText(strings.frame.emptyDescription)).toBeTruthy();
    expectNothingCanClip(tree());

    await screen.rerender(
      <ThemeProvider wall={wall}>
        <Sticker source="file:///objects/1.jpg" description={SAMPLE_LABEL.title} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Air Fryer')).toBeTruthy();

    await screen.rerender(
      <ThemeProvider wall={wall}>
        <Sticker
          sticker="file:///stickers/1.png"
          source="file:///objects/1.jpg"
          description={SAMPLE_LABEL.title}
        />
      </ThemeProvider>,
    );
    // The cut-out replaces the photograph: one image, not two.
    expect(screen.getAllByLabelText('Air Fryer')).toHaveLength(1);
  });

  it('Button meets the touch target and announces its state', async () => {
    await render(
      <ThemeProvider wall={wall}>
        <Button label={strings.vocabulary.acquire} disabled />
      </ThemeProvider>,
    );
    const button = screen.getByRole('button', { name: 'Acquire' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({
      minHeight: 48,
      backgroundColor: palettes[wall].rope,
    });
  });
});

describe('LabelCard notes', () => {
  it('marks a revised label', async () => {
    await render(<LabelCard label={SAMPLE_LABEL} revised />);
    expect(screen.getByText('Revised by the Director')).toBeTruthy();
  });

  it('labels each field for the screen reader', async () => {
    await render(<LabelCard label={SAMPLE_LABEL} />);
    expect(
      screen.getByLabelText('Maker: Unknown maker (domestic, early 21st century)'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Title: Air Fryer. Date: c. 2020s')).toBeTruthy();
    expect(screen.getByLabelText('Credit line: Gift of the Kitchen Counter, 2026.14')).toBeTruthy();
  });

  it('shows a credit line with no accession number as written', async () => {
    await render(<LabelCard label={{ ...SAMPLE_LABEL, credit: 'Found in the Drawer' }} />);
    expect(screen.getByText('Found in the Drawer')).toBeTruthy();
  });
});
