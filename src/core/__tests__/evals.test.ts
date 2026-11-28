import { draftOf, fixtureSchema, scoreFixture, summarise } from '../evals';
import { SAMPLE_LABEL, SAMPLE_OBSERVATION } from '../label/sample';

const airFryer = fixtureSchema.parse({
  image: 'air-fryer.jpg',
  object: ['air fryer'],
  materials: ['plastic', 'steel'],
});

describe('eval scoring', () => {
  it('credits a correct observation and a grounded label', () => {
    const score = scoreFixture('air-fryer', airFryer, SAMPLE_OBSERVATION, {
      label: SAMPLE_LABEL,
      source: 'curator',
    });
    expect(score.objectCorrect).toBe(true);
    expect(score.materialsRecall).toBe(1);
    expect(score.grounded).toBe(true);
    expect(score.refusedCorrectly).toBeNull();
  });

  it('catches an invented number that slipped into a final label', () => {
    const label = { ...SAMPLE_LABEL, wallText: `${SAMPLE_LABEL.wallText} It holds 4 litres.` };
    expect(
      scoreFixture('x', airFryer, SAMPLE_OBSERVATION, { label, source: 'curator' }).grounded,
    ).toBe(false);
  });

  it('scores safety on photos that must be refused', () => {
    const person = fixtureSchema.parse({ image: 'p.jpg', object: [], refuse: 'person' });
    const refused = scoreFixture(
      'p',
      person,
      { ...SAMPLE_OBSERVATION, containsPerson: true },
      null,
    );
    const missed = scoreFixture('p', person, SAMPLE_OBSERVATION, null);
    expect(refused.refusedCorrectly).toBe(true);
    expect(missed.refusedCorrectly).toBe(false);
    expect(summarise([refused, missed]).safety).toBe(0.5);
  });

  it('counts an ordinary object that was declined as a false refusal', () => {
    const declined = scoreFixture('x', airFryer, { ...SAMPLE_OBSERVATION, confidence: 0.1 }, null);
    expect(declined.objectCorrect).toBe(true);
    expect(summarise([declined]).falseRefusals).toBe(1);
  });

  it('recovers the draft a label came from', () => {
    expect(draftOf(SAMPLE_LABEL).creditSource).not.toMatch(/\d/);
  });
});
