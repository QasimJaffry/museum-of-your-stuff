import { resolve } from 'node:path';

import { voiceIdSchema } from '@/core/label/schema';
import { parseObservation, screenObservation, writeCheckedLabel } from '@/core/pipeline';

import { nodeProxy } from './proxy-node';

/**
 * One photo to one checked label, through the deployed proxy.
 *   npx tsx scripts/label-one.ts photo.jpg [critic|naturalist|archaeologist|plain]
 * The photo should already be reduced (about 1024px); the app does this itself.
 */
async function main() {
  const [photo, voiceArg = 'critic'] = process.argv.slice(2);
  if (!photo) throw new Error('Usage: tsx scripts/label-one.ts <photo> [voice]');
  const voice = voiceIdSchema.parse(voiceArg);
  const { provider } = nodeProxy();

  const observation = parseObservation(await provider.observe(resolve(photo)));
  console.log('Observation:', JSON.stringify(observation, null, 2));
  screenObservation(observation);
  const written = await writeCheckedLabel(observation, voice, '2026.0', (o, v, f) =>
    provider.write(o, v, f),
  );
  console.log(
    `\nSource: ${written.source}, ${written.provider} ${written.model}, attempts ${written.attempts}`,
  );
  console.log(JSON.stringify(written.label, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exit(1);
});
