import { Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
  size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import { strings } from '@/strings';

export interface ObjectOfTheDayProps {
  /** The museum's name, or the empty-collection line when there is nothing to show. */
  museum: string;
  title: string;
  /** Date and medium, as on the tombstone. */
  line: string;
  accessionNo: string;
  /** A file:// thumbnail in the widgets directory, or empty. */
  image: string;
}

/**
 * The home screen widget: one object a day, as a wall label. Runs in the
 * widget's own runtime, so everything it uses is declared inside it.
 */
function ObjectOfTheDay(props: ObjectOfTheDayProps) {
  'widget';
  // The Main Hall's colours, copied from src/ui/tokens.ts: the widget cannot import them.
  const wall = '#2450F0';
  const paper = '#FFFFFF';
  const ink = '#14163A';
  const inkSoft = '#4B4F72';
  const edge = '#FFFFFF';
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background(wall), paddingAll(10)]}>
      {props.image ? (
        <Column modifiers={[background(edge), cornerRadius(14), paddingAll(4)]}>
          <Image
            source={{ uri: props.image }}
            contentScale="crop"
            contentDescription={props.title}
            modifiers={[size(76, 76)]}
          />
        </Column>
      ) : null}
      {props.image ? <Spacer modifiers={[size(10, 1)]} /> : null}
      <Column modifiers={[fillMaxWidth(), background(paper), cornerRadius(18), paddingAll(10)]}>
        <Text
          color={ink}
          maxLines={2}
          style={{ fontSize: 15, fontStyle: 'italic', fontWeight: '600' }}
        >
          {props.title}
        </Text>
        <Text color={ink} maxLines={1} style={{ fontSize: 12 }}>
          {props.line}
        </Text>
        <Text color={inkSoft} maxLines={1} style={{ fontSize: 11, letterSpacing: 0.4 }}>
          {props.accessionNo}
        </Text>
        <Text color={inkSoft} maxLines={1} style={{ fontSize: 11 }}>
          {props.museum}
        </Text>
      </Column>
    </Row>
  );
}

export default createWidget<ObjectOfTheDayProps>('ObjectOfTheDay', ObjectOfTheDay, {
  museum: strings.app.name,
  title: strings.widget.displayName,
  line: '',
  accessionNo: '',
  image: '',
});
