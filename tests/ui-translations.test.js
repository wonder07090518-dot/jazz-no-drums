import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeTranslations, filterSongs } from '../src/ui/library.js';

test('按规范化标题合并译名，缺少时保留已有译名或回退原名', () => {
  const songs = mergeTranslations([
    {title:'The Autumn Leaves', composer:'Joseph Kosma', chineseTitle:'旧译名'},
    {title:'Another Song', composer:'Unknown'},
    {title:'Third Song', chineseTitle:'已有译名'},
  ], {autumnleaves:'秋叶'}, {'Joseph Kosma':'科斯马'});
  assert.equal(songs[0].chineseTitle, '秋叶');
  assert.equal(songs[0].chineseComposer, '科斯马');
  assert.equal(songs[1].chineseTitle, '');
  assert.equal(songs[1].chineseComposer, '');
  assert.equal(songs[2].chineseTitle, '已有译名');
  for (const query of ['秋叶', 'Autumn', '科斯马', 'Kosma']) assert.equal(filterSongs(songs, {query})[0], songs[0]);
});
