import {test} from 'node:test';
import assert from 'node:assert/strict';
import {treebankSong} from '../tools/lib/treebank.mjs';
test('Treebank 小节、拍位和特殊和弦转为可播放谱面',()=>{
 const s=treebankSong({title:'Example',meter:{numerator:4,denominator:4},key:'b-',chords:['D%7','G^7'],measures:[1,1],beats:[1,3]});
 assert.equal(s.key,'Bbm');assert.equal(s.chartQuality,'corpus');
 assert.deepEqual(s.sections[0].main[0].map(c=>[c.symbol,c.start,c.duration]),[['Dm7b5',0,.5],['Gmaj7',.5,.5]]);
 assert.throws(()=>treebankSong({title:'Bad',meter:{numerator:4,denominator:4},chords:['C7'],measures:[1],beats:[2]}));
});
