'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const script = path.resolve(__dirname, '../scripts/zizhan.cjs');
function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
}

test('未确认、错误输入和额外字段不能起盘，错误不回显题面', () => {
  const ok = ['cast', '--confirmed', '--matter', '官禄'];
  const bad = [
    ['cast', '--matter','官禄'], ['cast','--confirmed'], [...ok,'--confirmed'],
    [...ok,'--person','AI'], [...ok,'--matter','财帛'], [...ok,'--question','private-data'],
    [...ok,'--date','2000-01-01'], [...ok,'--number'],
    ...['0', '-1', '1000', '1.1', '3e2', 'private-data'].map(s => [...ok,'--number',s])
  ];
  for (const args of bad) {
    const {status, stdout, stderr} = run(...args);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.ok(stderr.trim());
    assert.doesNotMatch(stderr, /private-data|at Module/);
  }
});

test('成品返回可用的单张盘，手动与自动报数来源可区分', () => {
  for (const n of [undefined,'1','999']) {
    const args = ['cast','--confirmed','--person','交友','--matter','官禄'];
    if (n) args.push('--number',n);
    const {status, stdout, stderr} = run(...args);
    assert.equal(status, 0, stderr);
    const c = JSON.parse(stdout);
    assert.equal(c.type, 'cast');
    assert.equal(c.version, 1);
    assert.equal(c.draw.source, n ? 'user' : 'auto');
    if (n) assert.equal(c.draw.number, Number(n));
    assert.equal(c.focus.palace, '子女');
    assert.equal(c.palaces.length, 12);
    assert.doesNotMatch(stdout, /"seed"|"question"|"history"/);
  }
});

test('日历不访问报数、盘面或现实占题', () => {
  const args = ['calendar','--from','2026-12-21','--to','2026-12-27'];
  const {stdout} = run(...args);
  assert.deepEqual(Object.keys(JSON.parse(stdout)).sort(), ['days','type','version']);
  assert.equal(JSON.parse(stdout).days.length, 7);
  assert.equal(run(...args,'--number','17').status, 1);
});

test('技能入口与许可、第三方声明一致', () => {
  const read = name => readFileSync(path.resolve(__dirname,'..',name),'utf8');
  for (const name of ['SKILL.md','LICENSE','LICENSE.zh-CN.md','README.md'])
    assert.match(read(name), /LicenseRef-ZiZhan-NoClaude-1\.0/);
  for (const part of ['Claude Code','MCP server','fine-tune','third-party components'])
    assert.ok(read('LICENSE').includes(part));
  for (const name of ['iztro','dayjs','lunar-lite','lunar-typescript','i18next'])
    assert.ok(read('THIRD_PARTY_NOTICES.md').includes('## ' + name + ' '));
});
