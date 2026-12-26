'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { astro } = require('iztro'); // Unmodified upstream, separate from the test bundle.
const { chart, selectFocus, threeLayers } = require('../.tmp-test/chart.cjs');

function cast(date, time = '09:18', gender = '女', person = '命', matter = '官禄') {
  return chart({ number: 1, source: 'user', date, time, gender }, person, matter);
}

function locate(palaces, star) {
  const hits = palaces.filter(p => [...p.major, ...p.minor, ...p.other].some(s => s.name === star));
  assert.equal(hits.length, 1, star);
  return hits[0];
}

test('非闰月及闰月后半段与独立的原版 iztro 逐宫比对', () => {
  astro.config({ yearDivide: 'normal', dayDivide: 'current' });
  for (const [date, hour, index, gender] of [
    ['1984-02-02', '00:00', 0, '男'],
    ['2024-02-09', '23:59', 12, '女'],
    ['2025-08-09', '09:18', 5, '女'],
    ['2025-08-22', '20:01', 10, '男'],
  ]) {
    const original = astro.bySolar(date, index, gender, true, 'zh-CN');
    const { palaces } = cast(date, hour, gender);
    assert.equal(palaces.length, 12);
    assert.equal(palaces.filter(p => p.body).length, 1);
    assert.equal(new Set(palaces.flatMap(p => p.major.map(s => s.name))).size, 14);
    for (const p of original.palaces) {
      const q = palaces.find(x => x.branch === p.earthlyBranch);
      assert.equal(q.name, ({ 命宫: '命', 仆役: '交友' })[p.name] || p.name);
      assert.equal(q.stem, p.heavenlyStem);
      assert.equal(q.body, p.isBodyPalace);
      assert.deepEqual(q.cycles, [p.changsheng12, p.boshi12, p.jiangqian12, p.suiqian12]);
      const pairs = list => list.map(s => [s.name, s.brightness || null]);
      assert.deepEqual(pairs(q.major), pairs(p.majorStars));
      assert.deepEqual(pairs(q.minor), pairs(p.minorStars));
      assert.deepEqual(pairs(q.other), pairs(p.adjectiveStars));
    }
  }
});

test('闰六月初一、十五、十六、廿九按七月安星，派生星按原日序推移', () => {
  for (const [date, day, santai, bazuo] of [
    ['2025-07-25', 1, '戌', '辰'], ['2025-08-08', 15, '子', '寅'],
    ['2025-08-09', 16, '丑', '丑'], ['2025-08-22', 29, '寅', '子'],
  ]) {
    const { draw, palaces } = cast(date);
    assert.equal(draw.date, date);
    assert.deepEqual(draw.lunar, { year: 2025, month: 6, day, isLeap: true });
    assert.equal(draw.placementMonth, 7);
    assert.equal(palaces.find(p => p.name === '命').branch, '卯');
    assert.equal(palaces.find(p => p.body).branch, '丑');
    const expected = {
      左辅: '戌', 右弼: '辰', 解神: '寅', 天巫: '寅', 阴煞: '寅',
      天刑: '卯', 天姚: '未', 三台: santai, 八座: bazuo,
    };
    for (const [star, branch] of Object.entries(expected)) {
      assert.equal(locate(palaces, star).branch, branch, date + ' ' + star);
    }
  }
  assert.deepEqual(cast('2025-08-23').draw.lunar, { year: 2025, month: 7, day: 1, isLeap: false });
});

test('除夕晚子时与正月初一早子时同属子时，日期年干在零点变化', () => {
  const late = cast('2024-02-09', '23:59');
  const early = cast('2024-02-10', '00:00');
  assert.deepEqual(late.palaces, cast('2024-02-09', '00:00').palaces);
  assert.deepEqual(late.draw.lunar, { year: 2023, month: 12, day: 30, isLeap: false });
  assert.deepEqual(early.draw.lunar, { year: 2024, month: 1, day: 1, isLeap: false });
  assert.deepEqual([late.draw.yearStem, early.draw.yearStem], ['癸', '甲']);
  assert.deepEqual([late.draw.hourBranch, early.draw.hourBranch], ['子', '子']);
  assert.deepEqual([late.layers.minutes, early.layers.minutes], [59, 60]);
});

test('相对取宫只换观察起点，三方四正沿原盘取', () => {
  const { palaces } = cast('2021-06-15');
  for (const [person, target, related] of [
    ['命', '官禄', ['官禄', '命', '财帛', '夫妻']],
    ['交友', '子女', ['子女', '交友', '父母', '田宅']],
    ['夫妻', '福德', ['福德', '夫妻', '迁移', '财帛']],
  ]) {
    const c = cast('2021-06-15', '09:18', '女', person);
    assert.equal(c.focus.palace, target);
    assert.deepEqual(new Set(c.focus.related), new Set(related));
    assert.deepEqual(c.palaces, palaces);
    assert.equal(c.flights.sources.用神, palaces.find(p => p.name === target).stem);
  }
  assert.throws(() => selectFocus(palaces, '朋友', '官禄'));
});

test('辛取卯参丑，壬取寅参子，阴阳与盘别共同定顺逆', () => {
  for (const [date, gender, stem, direction, positions, ref] of [
    ['2021-06-15', '女', '辛', 1, '卯辰酉', '丑'],
    ['2021-06-15', '男', '辛', -1, '卯寅酉', '丑'],
    ['2022-06-15', '男', '壬', 1, '寅卯申', '子'],
    ['2022-06-15', '女', '壬', -1, '寅丑申', '子'],
  ]) {
    const { draw, layers, flights } = cast(date, '09:18', gender);
    assert.equal(draw.yearStem, stem);
    assert.equal(layers.direction, direction);
    assert.equal(layers.minutes, 18);
    assert.equal(layers.positions.map(p => p.branch).join(''), positions);
    assert.equal(layers.secondary.branch, ref);
    assert.equal(layers.secondary.stem, stem);
    assert.deepEqual([flights.sources.来因, flights.sources.十分钟层, flights.sources.分钟层],
      layers.positions.map(p => p.stem));
  }
});

test('分钟层在奇数整点归零，第二、三层分别从来因起算，逆行可跨子', () => {
  const { palaces } = cast('2022-06-15');
  for (const [h, m, elapsed, branches] of [
    [23, 0, 0, '寅寅寅'], [23, 9, 9, '寅寅巳'], [23, 10, 10, '寅丑辰'],
    [23, 59, 59, '寅酉卯'], [0, 0, 60, '寅申寅'], [0, 59, 119, '寅卯卯'],
    [1, 0, 0, '寅寅寅'],
  ]) {
    const layers = threeLayers(palaces, '壬', '女', h, m);
    assert.equal(layers.minutes, elapsed);
    assert.equal(layers.positions.map(p => p.branch).join(''), branches);
  }
});

test('十干四化顺序及每个落宫均可回查，重叠来源归入同一星化', () => {
  const { palaces, flights } = cast('2021-06-15', '09:00');
  const table = {
    甲: '廉贞 破军 武曲 太阳', 乙: '天机 天梁 紫微 太阴',
    丙: '天同 天机 文昌 廉贞', 丁: '太阴 天同 天机 巨门',
    戊: '贪狼 太阴 右弼 天机', 己: '武曲 贪狼 天梁 文曲',
    庚: '太阳 武曲 太阴 天同', 辛: '巨门 太阳 文曲 文昌',
    壬: '天梁 紫微 左辅 武曲', 癸: '破军 巨门 太阴 贪狼',
  };
  assert.equal(Object.keys(flights.table).length, 10);
  for (const [stem, row] of Object.entries(table)) {
    row.split(' ').forEach((star, i) => {
      const change = '禄权科忌'[i];
      const palace = locate(palaces, star).name;
      assert.deepEqual(flights.table[stem][change], { star, palace });
      if (stem === '辛') {
        const sources = flights.repeated[star + '化' + change + '入' + palace];
        assert.equal(sources.length, new Set(sources).size);
        for (const s of ['年干', '来因', '十分钟层', '分钟层']) assert.ok(sources.includes(s));
      }
    });
  }
});
