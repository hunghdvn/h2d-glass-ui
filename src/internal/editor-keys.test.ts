import { afterEach, describe, expect, it } from 'vitest';
import { escapeIsEditors, savesOnEnter } from './editor-keys';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('savesOnEnter (spec phase 8 §3.7)', () => {
  it.each([
    ['an input', '<div id="root"><input id="t"></div>', true],
    ['the trigger of a Select', '<div id="root"><button id="t" role="combobox"></div>', true],
    ['a textarea', '<div id="root"><textarea id="t"></textarea></div>', false],
    [
      'a control whose popup is open',
      '<div id="root"><button id="t" role="combobox" aria-expanded="true"></div>',
      false,
    ],
    [
      'an input inside an open control',
      '<div id="root"><div aria-expanded="true"><input id="t"></div></div>',
      false,
    ],
    [
      'an input inside an open element around the root (a tree item)',
      '<div aria-expanded="true"><div id="root"><input id="t"></div></div>',
      true,
    ],
    ['a button that is not a trigger', '<div id="root"><button id="t">20</button></div>', false],
  ])('is %s → %s', (_, html, saves) => {
    document.body.innerHTML = html;
    expect(savesOnEnter(document.getElementById('t')!, document.getElementById('root')!)).toBe(
      saves,
    );
  });
});

describe('escapeIsEditors (spec phase 8 §3.7)', () => {
  it.each([
    ['a plain input', '<div id="root"><input id="t"></div>', false],
    [
      'a control whose popup is open',
      '<div id="root"><button id="t" aria-expanded="true"></button></div>',
      true,
    ],
    [
      'inside an open element around the root (a tree item)',
      '<div aria-expanded="true"><div id="root"><input id="t"></div></div>',
      false,
    ],
    [
      'a control whose popup is open, in an open element around the root',
      '<div aria-expanded="true"><div id="root"><button id="t" aria-expanded="true"></button></div></div>',
      true,
    ],
    [
      'in a popover in the root',
      '<div id="root"><div popover><button id="t"></button></div></div>',
      true,
    ],
    [
      'in a dialog in the root',
      '<div id="root"><dialog open><button id="t"></button></dialog></div>',
      true,
    ],
    [
      'in a popover around the root',
      '<div popover><div id="root"><input id="t"></div></div>',
      false,
    ],
  ])('is %s → %s', (_, html, editors) => {
    document.body.innerHTML = html;
    expect(escapeIsEditors(document.getElementById('t')!, document.getElementById('root')!)).toBe(
      editors,
    );
  });
});
