// Coding standards 9 (KI-36): the DOM's own replaceChildren, append and prepend write null as a word, unlike h().
// No call in src/ passes them a block that is written as possibly empty: `x ? block : null` or `x && block`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'acorn';
import { simple } from 'acorn-walk';

const SRC = new URL('../src/', import.meta.url);
const empty = (n) => (n.type === 'Literal' && n.value === null) || (n.type === 'Literal' && n.value === false) || (n.type === 'Identifier' && n.name === 'undefined');
const mayBeEmpty = (n) => (n.type === 'ConditionalExpression' && [n.consequent, n.alternate].some((x) => empty(x) || mayBeEmpty(x)))
  || (n.type === 'LogicalExpression' && n.operator === '&&');
// the arguments, with the elements of a spread array looked into; a filtered array is clean
const given = (n) => (n.type === 'SpreadElement' && n.argument.type === 'ArrayExpression' ? n.argument.elements.flatMap(given) : [n]);

const offences = (code, name) => {
  const out = [];
  simple(parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true }), {
    CallExpression(node) {
      if (!['replaceChildren', 'append', 'prepend'].includes(node.callee.property?.name)) return;
      node.arguments.flatMap(given).filter(mayBeEmpty).forEach((a) => out.push(`${name}:${a.loc.start.line}`));
    },
  });
  return out;
};

test('the check sees an empty block, and not a filtered one', () => {
  assert.equal(offences('a.replaceChildren(x, f ? y : null);', 't').length, 1);
  assert.equal(offences('a.append(...[x, f && y]);', 't').length, 1);
  assert.equal(offences('a.replaceChildren(...[x, f ? y : null].filter(Boolean)); h("div", {}, f ? y : null);', 't').length, 0);
});

test('no DOM call is given a block that may be empty', () => {
  const files = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 100);
  assert.deepEqual(files.flatMap((f) => offences(readFileSync(new URL(f.replaceAll('\\', '/'), SRC), 'utf8'), f)), []);
});
