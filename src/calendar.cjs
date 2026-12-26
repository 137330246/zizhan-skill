'use strict';

const { randomInt } = require('node:crypto');
const { Lunar, Solar } = require('lunar-typescript');

// All date and clock labels are civil time at UTC+8, with no historical DST.
// Store labels on a uniform UTC grid so host time zone changes cannot shift them.
const DAY_MS = 86_400_000;
const midnight = label => Date.parse(label + 'T00:00:00Z');
const newYear = year => midnight(Lunar.fromYmd(year, 1, 1).getSolar().toYmd());
const START = newYear(1984);
const POOL_MINUTES = (newYear(2044) - START) / 60_000;

function draw(number = undefined, rng = randomInt) {
  if (number !== undefined && (!Number.isInteger(number) || number < 1 || number > 999)) {
    throw new RangeError('请重新报一个 1 至 999 的整数。');
  }
  const n = number ?? rng(1, 1000);
  // For every fixed n, this rotation is a bijection of the entire minute pool.
  const index = (rng(0, POOL_MINUTES) + n - 1) % POOL_MINUTES;
  const stamp = new Date(START + index * 60_000).toISOString();
  return {
    number: n,
    source: number === undefined ? 'auto' : 'user',
    date: stamp.slice(0, 10),
    time: stamp.slice(11, 16),
    gender: rng(0, 2) === 0 ? '男' : '女',
  };
}

function parseDate(label) {
  if (typeof label !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(label)) {
    throw new TypeError('日期格式应为 YYYY-MM-DD。');
  }
  const ms = midnight(label);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== label) {
    throw new RangeError('请使用真实存在的公历日期。');
  }
  if (label < '1900-01-01' || label > '2100-12-31') {
    throw new RangeError('候选日期超出支持范围（公历 1900 至 2100 年）。');
  }
  return ms;
}

// The library's getMonthInGanZhi() uses solar terms. For real candidate
// dates we use lunar months and 五虎遁, starting at 寅. A leap month retains
// its namesake's stem and branch. The next-month adjustment is for stars only.
function monthPillar(lunar) {
  const index = Math.abs(lunar.getMonth()) - 1;
  const stem = (lunar.getYearGanIndex() * 2 + 2 + index) % 10;
  return '甲乙丙丁戊己庚辛壬癸'[stem] + '寅卯辰巳午未申酉戌亥子丑'[index];
}

function calendar(from, to) {
  const first = parseDate(from);
  const last = parseDate(to);
  if (last < first) throw new RangeError('结束日期不能早于开始日期。');
  if (last - first >= 366 * DAY_MS) {
    throw new RangeError('一次最多查询 366 天（含首尾），请分段查询。');
  }
  const days = [];
  for (let ms = first; ms <= last; ms += DAY_MS) {
    const date = new Date(ms).toISOString().slice(0, 10);
    const lunar = Solar.fromYmd(...date.split('-').map(Number)).getLunar();
    days.push({
      date,
      year: lunar.getYearInGanZhi(),
      month: monthPillar(lunar),
      day: lunar.getDayInGanZhi(),
    });
  }
  return { version: 1, type: 'calendar', days };
}

module.exports = { draw, calendar, POOL_MINUTES };
