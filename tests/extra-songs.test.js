import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseMusicXML} from '../tools/lib/musicxml.mjs';
import {parseMscx} from '../tools/lib/mscx.mjs';
import {fromScore,collectExtra} from '../tools/lib/extra-songs.mjs';
import {normalizeTitle} from '../src/melody/title.js';

const ewld=process.env.OPENEWLD_DIR||'data/upstream/OpenEWLD';
const freed=process.env.FREED_JAZZ_DIR||'data/upstream/FreedJazz';
const mxl=path.join(ewld,'dataset/Al_Dubin-Dave_Franklin/Anniversary_Waltz/Anniversary_Waltz.mxl');
const mscx=path.join(freed,'scores/aint-misbehavin/aint-misbehavin.mscx');
test('real MusicXML and MuseScore scores retain harmony and melody', {skip:!fs.existsSync(mxl)||!fs.existsSync(mscx)},()=>{
 for(const [score,title,source] of [[parseMusicXML(mxl),'Anniversary Waltz','OpenEWLD'],[parseMscx(mscx),"Ain't Misbehavin'",'FreedJazz']]) {
  assert.ok(score.measures.some(m=>m.harmony.length));
  const {song,melody}=fromScore(score,title,'',source);
  assert.equal(song.source,source);assert.equal(song.barCount,song.sections[0].main.length);assert.equal(melody.bars,song.barCount);
  assert.ok(melody.notes.length);assert.ok(song.sections[0].main.every(b=>b.length&&b.every(c=>c.duration>0)));
 }
});
test('extra titles are unique and exclude existing titles', {skip:!fs.existsSync(path.join(ewld,'OpenEWLD.db'))},()=>{
 const entries=collectExtra([{title:'Anniversary Waltz'}]).entries;const keys=entries.map(e=>normalizeTitle(e.song.title));
 assert.equal(new Set(keys).size,keys.length);assert.ok(!keys.includes(normalizeTitle('Anniversary Waltz')));
});
