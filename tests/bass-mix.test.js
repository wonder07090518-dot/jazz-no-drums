import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BASS, migrateMixSettings, setMixGains } from '../src/audio/mix.js';

test('旧混音设置升级，新设置保留用户选择', () => {
  const input = { old: { bass: .4, piano: .6 }, current: { bass: .3, mixVersion: 2 } };
  const result = migrateMixSettings(input);
  assert.equal(result.old.bass, .4);
  assert.equal(result.old.mixVersion, 3);
  assert.equal(result.old.piano, .6);
  assert.equal(result.current.bass, .3);
  assert.equal(input.old.bass, .4);
});
test('总线音量限制在滑块范围内', () => {
  const values = {};
  const bus = Object.fromEntries(['master', 'piano', 'bass'].map(name => [name, { gain: { setTargetAtTime(value) { values[name] = value; } } }]));
  setMixGains(bus, { master: 2, piano: -1, bass: 3 });
  assert.deepEqual(values, { master: 1, piano: 0, bass: 2 });
});
