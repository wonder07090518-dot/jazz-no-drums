import puppeteer from 'puppeteer-core';
import { startServer } from './server.mjs';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const server = await startServer(0);
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage();
await page.setViewport({width:1440, height:900, deviceScaleFactor:1});
const issues = [];
const allowed = /\b(?:BPM|WAV|MIDI|MusicXML|Shift)\b/g;
function check(state, location, value) {
  const cleaned = value.replace(/段落\s*[A-Z]\b/g, '').replace(allowed, '').replace(/字母\s*[MLF]\b/g, '').replace(/(?:升|降)?[A-G](?:大|小)调/g, '');
  if (/[a-z]/i.test(cleaned)) issues.push({state, location, value});
}
async function audit(state) {
  const entries = await page.evaluate(() => {
    const visible = el => {
      if (!el || el.closest('[hidden], dialog:not([open])')) return false;
      const style = getComputedStyle(el), rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    };
    const result = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode, el = node.parentElement;
      if (!visible(el) || el.closest('script, style, .song-row .name, .song-row .english, #title, #originalTitle, #subtitle, #score .bar strong, #score .bar > small:first-child, #currentChord, #nextChord')) continue;
      if (node.textContent.trim()) result.push([el.id || el.tagName, node.textContent.trim()]);
    }
    for (const el of document.querySelectorAll('[title], [aria-label], [placeholder], select option')) {
      const parent = el.tagName === 'OPTION' ? el.parentElement : el;
      if (!visible(parent)) continue;
      for (const attr of ['title','aria-label','placeholder']) if (el.hasAttribute(attr)) result.push([`${el.id || el.tagName}[${attr}]`, el.getAttribute(attr)]);
      if (el.tagName === 'OPTION') result.push([`${parent.id} option`, el.textContent]);
    }
    return result;
  });
  for (const [location, value] of entries) check(state, location, value);
}
try {
  page.on('dialog', async dialog => { check('导入旋律对话', dialog.type(), dialog.message().replace(/audit-import-\d+\.musicxml/g, '')); await dialog.accept(dialog.type() === 'prompt' ? '0' : undefined); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil:'networkidle0'});
  await page.waitForSelector('#songView:not([hidden])');
  await audit('首次引导');
  await page.click('#closeGuide');
  await mkdir('docs/screenshots', {recursive:true});
  await audit('首页');
  await page.screenshot({path:'docs/screenshots/zh-home.png'});
  await page.click('#filterToggle'); await audit('筛选面板'); await page.click('#filterToggle');
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('#play').textContent.includes('暂停'), {timeout:30000});
  await page.waitForFunction(() => document.querySelector('#barCounter').textContent.includes('段落'), {timeout:30000});
  await audit('播放中'); await page.screenshot({path:'docs/screenshots/zh-playing.png'});
  await page.click('#settingsToggle'); await audit('练习设置'); await page.screenshot({path:'docs/screenshots/zh-settings.png'}); await page.$eval('#settings', el => el.scrollTop = el.scrollHeight); await audit('练习设置下部'); await page.$eval('#settings', el => el.scrollTop = 0); await page.click('#settingsClose');
  await page.click('#help'); await audit('帮助面板'); await page.screenshot({path:'docs/screenshots/zh-help.png'}); await page.click('#closeHelp');
  const noMelody = await page.evaluate(async () => {
    const songs = await (await fetch('/data/library.json')).json();
    const melodies = await (await fetch('/data/melodies.json')).json();
    const normalize = s => s.toLowerCase().replace(/&/g,' and ').replace(/\([^)]*\)/g,' ').replace(/\b(the|a|an)\b/g,' ').replace(/[^a-z0-9]/g,'');
    return songs.find(s => !melodies[normalize(s.title)])?.title;
  });
  if (!noMelody) throw Error('未找到无主旋律曲目');
  await page.$eval('#search', (el, value) => { el.value = value; el.dispatchEvent(new Event('input', {bubbles:true})); }, noMelody);
  await page.click('.song-row'); await audit('无主旋律曲目');
  const tmp = join(tmpdir(), `audit-import-${process.pid}.musicxml`);
  await writeFile(tmp, '<score-partwise><part><measure><attributes><divisions>1</divisions></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>');
  await (await page.$('#melodyFile')).uploadFile(tmp);
  await new Promise(resolve => setTimeout(resolve, 500));
  await rm(tmp, {force:true});
  await audit('导入旋律之后');
  for (const issue of issues) console.log(`${issue.state} | ${issue.location} | ${issue.value}`);
  console.log(`残留 ${issues.length} 条`);
  if (issues.length) process.exitCode = 1;
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
