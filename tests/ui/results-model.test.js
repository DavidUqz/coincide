import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { describeAttendance, explainNoResults } from '../../src/js/ui/results-model.js';

const people = (...names) => names.map((name) => ({ id: name, name }));
const withoutNbsp = (text) => text.replaceAll('\u00a0', ' ');

describe('describeAttendance', () => {
  const team = people('Ana', 'Beto', 'Cami', 'Dani', 'Eli');
  const cases = [
    ['everybody', team, () => true, 'Pueden todos, 5 de 5.'],
    ['nobody', team, () => false, 'No puede nadie.'],
    ['one is missing', team, ({ id }) => id !== 'Cami', 'Pueden 4 de 5. Falta Cami.'],
    [
      'two are missing',
      team,
      ({ id }) => !['Ana', 'Eli'].includes(id),
      'Pueden 3 de 5. Faltan Ana y Eli.',
    ],
    ['only one can', team, ({ id }) => id === 'Ana', 'Puede 1 de 5. Faltan Beto, Cami y 2 más.'],
    ['the only person of the meeting', people('Ana'), () => true, 'Puede Ana, 1 de 1.'],
  ];
  for (const [description, participants, canAttend, expected] of cases) {
    it(`says it when ${description}`, () => {
      assert.equal(withoutNbsp(describeAttendance(participants, canAttend)), expected);
    });
  }
});

describe('explainNoResults', () => {
  const explain = (minSlots, minAttendees, participants, counts, countsWithHolidays = counts) =>
    withoutNbsp(
      explainNoResults({ minSlots, minAttendees }, participants, { counts, countsWithHolidays }),
    );
  const team = people('Ana', 'Beto', 'Cami');

  it('invites to start when nobody has marked anything', () => {
    assert.match(explain(2, 2, people('Ana'), [0, 0, 0]), /^Aquí aparecerán/);
  });

  it('says that the only hours are on holidays', () => {
    assert.match(explain(1, 2, team, [0, 0], [3, 0]), /^Todas las horas marcadas son de días fest/);
  });

  it('asks for more people before anything else', () => {
    assert.equal(
      explain(2, 3, people('Ana', 'Beto'), [2, 2, 1]),
      'Buscan al menos 3 personas y por ahora hay 2. Agrega a quienes faltan o mándales el enlace.',
    );
  });

  it('says how close they are when they never are enough', () => {
    assert.match(explain(2, 3, team, [1, 2, 2]), /al menos 3 personas, y por .* coinciden son 2\./);
    assert.match(explain(2, 3, team, [1, 0, 1]), /y por ahora nadie coincide\./);
  });

  it('says that it is a matter of time when they are enough, but not long enough', () => {
    assert.match(explain(3, 2, team, [2, 3, 0]), /coinciden 2 personas, .* durante 1 h 30 min\./);
    assert.match(explain(2, 1, team, [1, 0, 1]), /^Nadie puede durante 1 h sin interrupción\./);
  });
});
