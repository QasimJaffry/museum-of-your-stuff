import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

import {
  fixtureSchema,
  screen,
  scoreFixture,
  summarise,
  type FixtureScore,
  type RecordedRun,
} from '@/core/evals';
import { ValidationError } from '@/core/errors';
import type { Label } from '@/core/label/schema';
import { writeCheckedLabel, type WriterReply } from '@/core/pipeline';

import { nodeProxy } from './proxy-node';

/**
 * The eval runner (phase 7).
 *   npx tsx scripts/eval.ts          replays evals/recorded, needs no key (CI)
 *   npx tsx scripts/eval.ts --live   calls the deployed proxy and records each run
 * Fixtures: evals/fixtures/<name>.json beside its photo. See evals/README.md.
 */
const ROOT = 'evals';
const live = process.argv.includes('--live');

async function run(name: string, imagePath: string): Promise<RecordedRun> {
  const recordedPath = join(ROOT, 'recorded', `${name}.json`);
  if (!live) {
    if (!existsSync(recordedPath))
      throw new Error(`No recording for ${name}. Run with --live first.`);
    return JSON.parse(await readFile(recordedPath, 'utf8')) as RecordedRun;
  }
  // One install id per photograph: the proxy allows 10 observations a day to each install.
  const { provider } = nodeProxy(`eval-runner-${name}-fixture`);
  // An unreadable reply after the proxy's retry is a result, not a crash: it scores as incorrect.
  const observed = await provider.observe(imagePath).catch((error: unknown) => {
    if (error instanceof ValidationError) return null;
    throw error;
  });
  const recorded: RecordedRun = { observation: observed, replies: [] };
  const { observation } = screen(recorded.observation);
  if (observation && screen(recorded.observation).refusal === null) {
    await writeCheckedLabel(observation, 'critic', '2026.0', async (o, v, f) => {
      const reply = await provider.write(o, v, f);
      recorded.replies.push(reply);
      return reply;
    });
  }
  await writeFile(recordedPath, `${JSON.stringify(recorded, null, 2)}\n`);
  return recorded;
}

async function main() {
  const dir = join(ROOT, 'fixtures');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) {
    console.log('No fixtures in evals/fixtures. Nothing measured.');
    return;
  }

  const scores: FixtureScore[] = [];
  const labels: { name: string; label: Label }[] = [];
  let lastReply: WriterReply | null = null;
  for (const file of files) {
    const name = basename(file, '.json');
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(join(dir, file), 'utf8')));
    const recorded = await run(name, join(dir, fixture.image));
    const { observation, refusal } = screen(recorded.observation);
    let written = null;
    if (observation && refusal === null) {
      // Replay the recorded writer replies in order; the checks run again here.
      let i = 0;
      written = await writeCheckedLabel(observation, 'critic', '2026.0', async () => {
        const reply = recorded.replies[i++];
        if (!reply) throw new Error(`${name}: the recording has too few writer replies.`);
        return reply;
      });
      labels.push({ name, label: written.label });
      lastReply = recorded.replies.at(-1) ?? lastReply;
    }
    scores.push(scoreFixture(name, fixture, recorded.observation, written));
  }

  const date = new Date().toISOString().slice(0, 10);
  const result = {
    date,
    mode: live ? 'live' : 'replay',
    provider: lastReply?.provider ?? 'unknown',
    model: lastReply?.model ?? 'unknown',
    summary: summarise(scores),
    scores,
  };
  await mkdir(join(ROOT, 'results'), { recursive: true });
  const out = join(ROOT, 'results', `${date}-${result.mode}.json`);
  await writeFile(out, `${JSON.stringify(result, null, 2)}\n`);

  // Voice is judged by a person: a sample of up to 20 labels to read and mark.
  const sample = labels
    .slice(0, 20)
    .map(
      ({ name, label }) =>
        `## ${name}\n\n${label.maker}\n*${label.title}*, ${label.dateText}\n${label.medium}\n${label.size}\n${label.credit}\n\n${label.wallText}\n\nVoice (1 to 5): \n`,
    );
  await writeFile(join(ROOT, 'results', `${date}-voice-sample.md`), sample.join('\n'));

  console.log(JSON.stringify(result.summary, null, 2));
  console.log(`Written to ${out}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
