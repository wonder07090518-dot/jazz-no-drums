import test from 'node:test';
import assert from 'node:assert/strict';
import { menuTemplate, contextMenuTemplate } from '../electron/menu.js';
test('原生菜单使用中文标签', () => {
  const check = items => items.forEach(item => { if (item.label) assert.doesNotMatch(item.label, /[a-z]/i); if (item.submenu) check(item.submenu); });
  check(menuTemplate()); check(contextMenuTemplate());
});
