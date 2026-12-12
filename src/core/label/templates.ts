import { findBannedPhrases } from './banned';
import { containsBrand } from './brands';
import { normaliseName } from './checks';
import { sizeForClass, type LabelDraft, type Observation, type VoiceId } from './schema';
import { hasBadLanguage } from './language';

/**
 * Built-in labels, one per curator, filled from the observation. Used when the
 * writer fails the checks twice, so the user always receives a label. Every
 * template must itself pass the checks for any valid observation; a property
 * test holds it to that.
 */

interface Parts {
  object: string;
  materials: string;
  colour: string;
  setting: string;
  hasSetting: boolean;
}

const lastWords = (text: string, count: number): string =>
  text.split(' ').filter(Boolean).slice(-count).join(' ');

/** A cleaned detail, or '' when it would break a rule (a brand or a banned word). */
function detail(text: string, maxWords: number): string {
  const cleaned = lastWords(normaliseName(text), maxWords);
  if (containsBrand(cleaned) || findBannedPhrases(cleaned).length > 0) return '';
  return cleaned;
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const titleCase = (text: string): string =>
  text.replace(
    /(^|[\s-])([a-z])/g,
    (_, lead: string, letter: string) => lead + letter.toUpperCase(),
  );

const sentenceCase = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const stripLead = (text: string): string =>
  text.replace(/^(?:(?:on|in|at|by|near|a|an|the|top|of)\s+)+/, '');

const printable = (text: string): string => (hasBadLanguage(text) ? '' : text);

/** True when an object name, as the template will print it in a sentence, is one the museum will not print. */
export function nameRefused(name: string): boolean {
  const printed = lastWords(normaliseName(name), 4);
  return hasBadLanguage(name) || hasBadLanguage(`This is a ${printed}. The ${printed} is a mug`);
}

function partsFrom(observation: Observation): Parts {
  // Fall back to a synonym when the object name has no letters in it.
  // The template is the last word: whatever the observation held, it prints nothing the museum would not.
  const object =
    [observation.object, ...observation.synonyms]
      .map((name) => (nameRefused(name) ? '' : lastWords(normaliseName(name), 4)))
      .find(Boolean) ?? 'object';
  const materials = observation.materials
    .map((material) => printable(detail(material, 3)))
    .filter(Boolean)
    .slice(0, 3);
  const colour = printable(detail(observation.colours[0] ?? '', 2));
  const setting = printable(stripLead(detail(observation.setting, 5)));
  return {
    object,
    materials: materials.length > 0 ? listOf(materials) : 'mixed materials',
    colour,
    setting: setting ? `the ${setting}` : 'the household',
    hasSetting: setting.length > 0,
  };
}

const WALL_TEXT: Record<VoiceId, (parts: Parts) => string> = {
  critic: ({ object, materials, colour, setting }) =>
    `The ${object} is presented here as found, in ${materials}. ` +
    `The work resists easy reading and offers its ${colour ? `${colour} ` : ''}surfaces to the viewer without apology or explanation. ` +
    `Critics suggest that it interrogates the very idea of usefulness. ` +
    `Its placement in ${setting} is believed to be deliberate, though the maker has left no statement on the matter.`,
  naturalist: ({ object, materials, colour, setting }) =>
    `Here, in ${setting}, the ${object} waits. ` +
    `It is a patient specimen of ${materials}, and it does not move when approached. ` +
    `Observers suggest that it has held this position for some time, quietly, asking nothing of those who pass. ` +
    `Its ${colour ? `${colour} ` : ''}surface shows the marks of a life lived indoors, among its own kind.`,
  archaeologist: ({ object, materials, colour, setting }) =>
    `Believed to be a ceremonial object, this ${object} survives in ${materials}. ` +
    `Scholars suggest that it held a place of honour in ${setting}, where its keepers attended to it daily. ` +
    `Its true purpose is lost, though the ${colour ? `${colour} ` : ''}finish is thought to signal rank. ` +
    `The absence of written records has not discouraged confident interpretation.`,
  plain: ({ object, materials, colour, setting }) =>
    `This is a ${colour ? `${colour} ` : ''}${object}. ` +
    `It is made of ${materials}. ` +
    `It is shown in ${setting}. ` +
    `No maker or date is recorded here, because none could be confirmed from the photograph. ` +
    `This label describes only what can be seen, and it makes no claim about how the object is used.`,
};

function assemble(observation: Observation, voice: VoiceId, parts: Parts): LabelDraft {
  const credit = observation.isAnimal
    ? 'On long-term loan from itself'
    : `Gift of ${titleCase(parts.hasSetting ? parts.setting : 'the household').replace(/^The /, 'the ')}`;

  return {
    maker: 'Unknown maker (domestic, early 21st century)',
    title: titleCase(parts.object),
    date: 'c. 2020s',
    medium: sentenceCase(parts.materials),
    size: sizeForClass(observation.sizeClass),
    creditSource: credit,
    wallText: WALL_TEXT[voice](parts),
  };
}

export function templateLabel(observation: Observation, voice: VoiceId): LabelDraft {
  const parts = partsFrom(observation);
  const draft = assemble(observation, voice, parts);
  if (!hasBadLanguage(Object.values(draft).join(' \n '))) return draft;
  // Words harmless alone can run together into one the museum will not print ("of" + "ck"):
  // everything else is then said plainly.
  return assemble(observation, voice, {
    ...parts,
    materials: 'mixed materials',
    colour: '',
    setting: 'the household',
    hasSetting: false,
  });
}
