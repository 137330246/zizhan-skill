'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { draw, calendar, POOL_MINUTES } = require('../src/calendar.cjs');

// Check every requested random range, including the separate chart gender draw.
function fixedDraw(number, start, gender, autoNumber) {
  const sequence = [[0, POOL_MINUTES, start], [0, 2, gender]];
  if (number === undefined) sequence.unshift([1, 1000, autoNumber]);
  const result = draw(number, (min, max) => {
    const [a, b, value] = sequence.shift();
    assert.deepEqual([min, max], [a, b]);
    assert.ok(value >= min && value < max);
    return value;
  });
  assert.equal(sequence.length, 0);
  return result;
}

test('invalid explicit numbers never consume randomness', () => {
  for (const n of [0, -1, 1000, 1.5, NaN, Infinity, null, true, '1', '', [], {}]) {
    assert.throws(() => draw(n, () => assert.fail('unexpected draw')), RangeError);
  }
});

test('first minute, exclusive end, midnight and circular wrap', () => {
  const first = { number: 1, source: 'user', date: '1984-02-02', time: '00:00', gender: '男' };
  assert.deepEqual(fixedDraw(1, 0, 0), first);
  assert.deepEqual(fixedDraw(1, POOL_MINUTES - 1, 1), {
    number: 1, source: 'user', date: '2044-01-29', time: '23:59', gender: '女',
  });
  assert.deepEqual(fixedDraw(999, POOL_MINUTES - 998, 0), { ...first, number: 999 });
  assert.deepEqual(fixedDraw(1, 1380, 0), { ...first, time: '23:00' });
  assert.deepEqual(fixedDraw(1, 1440, 0), { ...first, date: '1984-02-03' });
});

test('automatic number and gender use separate draws, same number can repeat or differ', () => {
  for (const n of [1, 999]) {
    const original = fixedDraw(n, 0, 1);
    assert.deepEqual(fixedDraw(undefined, 0, 1, n), { ...original, source: 'auto' });
    assert.deepEqual(fixedDraw(n, 0, 0), { ...original, gender: '男' });
    assert.deepEqual(fixedDraw(n, 0, 1), original);
    assert.notEqual(fixedDraw(n, 1, 1).time, original.time);
  }
});

test('all 999 offsets select distinct minutes for a fixed start across the year boundary', () => {
  const labels = new Set();
  for (let i = 1; i <= 999; i++) {
    const { date, time } = draw(i, (a, b) => b === 2 ? 0 : POOL_MINUTES - 500);
    labels.add(date + ' ' + time);
  }
  assert.equal(labels.size, 999);
});

test('lunar year and month boundaries follow New Year, not Start of Spring', () => {
  assert.deepEqual(calendar('2026-02-16', '2026-02-18'), {
    version: 1, type: 'calendar', days: [
      { date: '2026-02-16', year: '乙巳', month: '己丑', day: '辛酉' },
      { date: '2026-02-17', year: '丙午', month: '庚寅', day: '壬戌' },
      { date: '2026-02-18', year: '丙午', month: '庚寅', day: '癸亥' },
    ],
  });
});

test('real leap sixth month keeps its stem and branch through its final day', () => {
  const { days } = calendar('2025-07-24', '2025-08-23');
  assert.ok(days.slice(0, -1).every(d => d.month === '癸未'));
  assert.deepEqual(days.at(-1), { date: '2025-08-23', year: '乙巳', month: '甲申', day: '甲子' });
});

test('date inputs require canonical, valid dates within the supported interval', () => {
  for (const bad of [null, 1, '2026-1-1', '2026-02-29', '2025-13-01', '2025-11-31',
    '2025-00-10', '2025-12-00', '2026-01-01Z', '1899-12-31', '2101-01-01']) {
    assert.throws(() => calendar(bad, '2026-01-01'), /日期|公历/);
    assert.throws(() => calendar('2026-01-01', bad), /日期|公历/);
  }
  for (const edge of ['1900-01-01', '2100-12-31']) {
    assert.equal(calendar(edge, edge).days[0].date, edge);
  }
  assert.throws(() => calendar('2026-02-01', '2026-01-31'), /早于/);
});

test('366 inclusive days are allowed, 367 rejected', () => {
  const { days } = calendar('2024-01-01', '2024-12-31');
  assert.equal(days.length, 366);
  assert.equal(days[59].date, '2024-02-29');
  assert.equal(days.at(-1).date, '2024-12-31');
  assert.throws(() => calendar('2024-01-01', '2025-01-01'), /366/);
});
