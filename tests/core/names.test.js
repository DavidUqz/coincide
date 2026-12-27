import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_NAME_LENGTH,
  checkName,
  comparePeople,
  findNamesake,
  normalizeName,
} from '../../src/js/core/names.js';

describe('checkName', () => {
  it('accepts from 1 to MAX_NAME_LENGTH characters', () => {
    assert.equal(checkName('A'), null);
    assert.equal(checkName('a'.repeat(MAX_NAME_LENGTH)), null);
  });

  it('rejects an empty name and one that is too long', () => {
    const issue = { field: 'name', code: 'length', min: 1, max: MAX_NAME_LENGTH };
    assert.deepEqual(checkName(''), issue);
    assert.deepEqual(checkName('a'.repeat(MAX_NAME_LENGTH + 1)), issue);
  });
});

describe('normalizeName', () => {
  it('ignores capital letters, accents and extra spaces', () => {
    const variants = ['José Pérez', 'jose perez', ' JOSÉ  PÉREZ ', 'Jose\u0301 Pe\u0301rez'];
    for (const name of variants) assert.equal(normalizeName(name), 'jose perez');
  });

  it('keeps different names different', () => {
    assert.notEqual(normalizeName('Ana'), normalizeName('Ana B'));
    assert.notEqual(normalizeName('李'), normalizeName('王'));
  });
});

describe('findNamesake', () => {
  const people = [
    { id: 'a', name: 'Ana' },
    { id: 'b', name: 'Beto' },
  ];

  it('finds who has the same name, however it is written', () => {
    assert.equal(findNamesake(people, ' ana '), people[0]);
    assert.equal(findNamesake(people, 'Cami'), null);
  });

  it('does not compare a person with themselves', () => {
    assert.equal(findNamesake(people, 'Beto', 'b'), null);
    assert.equal(findNamesake(people, 'Ana', 'b'), people[0]);
  });
});

describe('comparePeople', () => {
  it('sorts names as in Spanish, and uses the id for equal names', () => {
    const people = ['Zoe', 'ñandú', 'Óscar', 'Nadia', 'ana', 'Persona 10', 'Persona 9'].map(
      (name) => ({ id: name, name }),
    );
    const names = people.sort(comparePeople).map(({ name }) => name);
    assert.deepEqual(names, ['ana', 'Nadia', 'ñandú', 'Óscar', 'Persona 9', 'Persona 10', 'Zoe']);

    const [one, two] = ['2', '1'].map((id) => ({ id, name: 'Ana' }));
    assert.deepEqual([one, two].sort(comparePeople), [two, one]);
  });
});
