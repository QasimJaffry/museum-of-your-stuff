import { checkLabel, hasBadLanguage, SAMPLE_DRAFT, SAMPLE_OBSERVATION } from '../label';
import { buildWritePrompt } from '../voices';

describe('language the museum does not print', () => {
  it('catches profanity and its disguises', () => {
    const rude = ['what the fuck', 'sh1t', 'a real asshole', 'wanker'];
    expect(rude.filter((t) => !hasBadLanguage(t))).toEqual([]);
  });

  it('leaves ordinary words a label may use alone', () => {
    const fine = [
      'Scunthorpe',
      'a cocktail shaker',
      'a titmouse feeder',
      'shiitake mushrooms',
      'a pussy willow branch',
      'Moby Dick, first edition',
      'a peacock feather',
      'the cockpit',
      'Charles Dickens',
      'Assembly required',
      'an asset',
      'assorted biscuits',
      'a bass guitar',
    ];
    expect(fine.filter(hasBadLanguage)).toEqual([]);
  });

  it('fails a label that swears, so the curator rewrites it or the template stands in', () => {
    const draft = { ...SAMPLE_DRAFT, wallText: `${SAMPLE_DRAFT.wallText} Frankly, it is shit.` };
    expect(checkLabel(draft, SAMPLE_OBSERVATION).map((f) => f.rule)).toContain('bad-language');
    expect(checkLabel(SAMPLE_DRAFT, SAMPLE_OBSERVATION).map((f) => f.rule)).not.toContain(
      'bad-language',
    );
  });

  it('does not offer a swearing note or slogan to the curator to quote', () => {
    const observation = { ...SAMPLE_OBSERVATION, visibleText: ['KEEP CALM', 'F*CK OFF'] };
    const prompt = JSON.stringify(buildWritePrompt(observation, 'critic', [], 'my fucking mug'));
    expect(prompt).not.toMatch(/fucking|F\*CK/);
    expect(prompt).toContain('KEEP CALM');
    expect(JSON.stringify(buildWritePrompt(observation, 'critic', [], 'from my gran'))).toContain(
      'from my gran',
    );
  });
});
