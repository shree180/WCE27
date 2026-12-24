import assert from 'node:assert/strict'
import test from 'node:test'
import {tapDetail} from '../public/tap.js'
import {readFileSync} from 'node:fs'

test('each tap location previews the exact sentence to append and keeps typed text intact', () => {
  const sentences = {
    spout: 'The tap leaks at the spout.',
    handle: 'The tap leaks at the handle.',
    base: 'The tap leaks at the base.',
    unsure: 'I’m not sure where the tap leaks.'
  }
  for (const [key, sentence] of Object.entries(sentences)) {
    const note = '  Beside the sink.\nIt started yesterday'
    assert.deepEqual(tapDetail('', key), {sentence, value: sentence})
    assert.deepEqual(tapDetail(note, key), {sentence, value: note + '\n' + sentence})
    assert.equal(tapDetail(note + '\n', key).value, note + '\n' + sentence)
    assert.equal(tapDetail(note + '  ', key).value, note + '  ' + sentence)
    const added = tapDetail(note, key).value
    assert.equal(tapDetail(added, key).value, added)
    assert.match(tapDetail(added, key).warning, /already/)
  }
})

test('identifies a repeated detail after editing whitespace, punctuation or case', () => {
  const existing = 'Kitchen. THE TAP\nleaks at the  base! More at night.'
  assert.equal(tapDetail(existing, 'base').value, existing)
  assert.ok(tapDetail("I'm not sure where the tap leaks", 'unsure').warning)
  assert.equal(tapDetail('The tap leaks at the basement sink.', 'base').warning, undefined)
  assert.equal(tapDetail(existing, 'handle').warning, undefined)
})

test('500 UTF-16 units including the separator fit, excess never overwrites or truncates', () => {
  const {sentence} = tapDetail('', 'base')
  const edge = '💧' + 'x'.repeat(500 - sentence.length - 3)
  assert.equal(tapDetail(edge, 'base').value.length, 500)
  for (const note of [edge + 'x', 'x'.repeat(500)]) {
    const plan = tapDetail(note, 'base')
    assert.equal(plan.value, note)
    assert.ok(plan.overflow)
    assert.match(plan.warning, /Remove \d+ character/)
  }
})

test('the tap picker keeps text selection available and draws the tap without loading an image', () => {
  const source=readFileSync(new URL('../public/tap.js',import.meta.url),'utf8')
  assert.match(source,/type="radio" name="leak"/)
  assert.match(source,/data-part="spout"[\s\S]*data-part="handle"[\s\S]*data-part="base"/)
  assert.doesNotMatch(source,/tap-model|WebGL|three\.module|<img/)
})
