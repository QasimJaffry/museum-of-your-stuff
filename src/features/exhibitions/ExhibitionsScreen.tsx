import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EXHIBITION_MIN_OBJECTS } from '@/core/limits';
import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, Choice, Screen, spacing, Text } from '@/ui';

import { useMuseumData } from '../museum';

const load = async (d: MuseumDeps) => ({
  exhibitions: await repo.listExhibitions(d.db),
  labelled: (await repo.listObjects(d.db)).filter((object) => object.label).length,
});

export function ExhibitionsScreen() {
  const data = useMuseumData(load);
  const s = strings.exhibitions;
  if (!data) return null;
  const canMount = data.labelled >= EXHIBITION_MIN_OBJECTS;

  return (
    <Screen title={s.heading}>
      {data.exhibitions.length === 0 ? (
        <Text color="inkSoft" style={styles.empty}>
          {s.empty}
        </Text>
      ) : (
        data.exhibitions.map((exhibition) => (
          <Choice
            key={exhibition.id}
            title={exhibition.title}
            detail={strings.wings.objects(exhibition.objectIds.length)}
            selected={false}
            onPress={() =>
              router.push({ pathname: '/exhibitions/[id]', params: { id: exhibition.id } })
            }
          />
        ))
      )}
      <View style={styles.new}>
        {/* Short of objects, the way forward is to acquire them, not a greyed-out button. */}
        {canMount ? (
          <Button label={s.new} onPress={() => router.push('/exhibitions/new')} />
        ) : (
          <>
            <Text color="ink" style={styles.note}>
              {s.toGo(EXHIBITION_MIN_OBJECTS - data.labelled)}
            </Text>
            <Button label={strings.vocabulary.acquire} onPress={() => router.push('/acquire')} />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { marginBottom: spacing.lg },
  new: { marginTop: spacing.lg },
  note: { marginBottom: spacing.md },
});
