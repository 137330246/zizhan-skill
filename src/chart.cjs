'use strict';
const { astro, util, version } = require('iztro');
const names = ['命', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];
const stems = '甲乙丙丁戊己庚辛壬癸';
const branches = '子丑寅卯辰巳午未申酉戌亥';
const cycle = n => ((n % 12) + 12) % 12;
const canonical = n => ({ 命宫: '命', 仆役: '交友' })[n] || n;
const compact = ({ name, stem, branch }) => ({ name, stem, branch });
const stars = list => list.map(({ name, brightness }) => brightness ? { name, brightness } : { name });

function selectFocus(palaces, person, matter) {
  if (![person, matter].every(x => names.includes(x))) throw Error('人物宫或事项宫无效。');
  const palace = names[(names.indexOf(person) + names.indexOf(matter)) % 12];
  const branch = palaces.find(p => p.name === palace).branch;
  const related = [0,4,8,6].map(step => palaces.find(
    p => p.branch === branches[cycle(branches.indexOf(branch) + step)]
  ).name);
  return { person, matter, palace, related };
}

function threeLayers(palaces, yearStem, gender, hour, minute) {
  const sameStem = palaces.filter(p => p.stem === yearStem);
  const origin = sameStem.find(p => p.branch !== '子' && p.branch !== '丑');
  if (!origin) throw Error('来因宫无法定位。');
  const secondary = sameStem.find(p => p !== origin);
  const minutes = (hour % 2 === 0 ? 60 : 0) + minute;
  const direction = (stems.indexOf(yearStem) % 2 === 0) === (gender === '男') ? 1 : -1;
  const start = branches.indexOf(origin.branch);
  const positions = [0, Math.floor(minutes / 10), minutes % 12].map(
    step => compact(palaces.find(p => p.branch === branches[cycle(start + direction * step)]))
  );
  return { minutes, direction, positions, secondary: secondary ? compact(secondary) : null };
}

// Keep all source labels. A star transformed in the same way at the same
// destination is one fact, even when different stems produce it.
function flightsFor(palaces, focus, layers, yearStem) {
  const location = new Map();
  for (const p of palaces) {
    for (const s of [...p.major, ...p.minor]) location.set(s.name, p.name);
  }
  const table = {};
  for (const stem of stems) {
    table[stem] = {};
    const list = util.getMutagensByHeavenlyStem(stem);
    if (list.length !== 4) throw Error('十干四化表缺项。');
    list.forEach((star, i) => {
      if (!location.has(star)) throw Error('未找到四化星曜。');
      table[stem]['禄权科忌'[i]] = { star, palace: location.get(star) };
    });
  }
  const sources = { 用神: palaces.find(p => p.name === focus.palace).stem, 年干: yearStem };
  layers.positions.forEach((p, i) => { sources[['来因','十分钟层','分钟层'][i]] = p.stem; });
  const grouped = new Map();
  for (const [label, stem] of Object.entries(sources)) {
    for (const [change, {star, palace}] of Object.entries(table[stem])) {
      const key = star + '化' + change + '入' + palace;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(label);
    }
  }
  const repeated = Object.fromEntries([...grouped].filter(([, labels]) => labels.length > 1));
  return { table, sources, repeated };
}

function chart(sample, person, matter) {
  const { date, time, gender } = sample;
  const [hour, minute] = time.split(':').map(Number);
  const timeIndex = Math.floor((hour + 1) / 2);
  astro.config({ yearDivide: 'normal', dayDivide: 'current', algorithm: 'default' });
  const a = astro.bySolar(date, timeIndex, gender, true, 'zh-CN');
  const { lunarYear: year, lunarMonth: month, lunarDay: day, isLeap } = a.rawDates.lunarDate;
  const yearStem = a.rawDates.chineseDate.yearly[0];
  const placementMonth = isLeap ? month % 12 + 1 : month;
  if (util.fixLunarMonthIndex(date, timeIndex, true) !== placementMonth - 1)
    throw Error('安星月份不符，请用 npm run build 重新构建。');
  const draw = {
    ...sample, zone: 'UTC+08:00', lunar: { year, month, day, isLeap }, placementMonth,
    yearStem, yearGanzhi: a.rawDates.chineseDate.yearly.join(''), hourBranch: branches[timeIndex % 12],
    element: a.fiveElementsClass, engine: 'iztro@' + version
  };
  const palaces = a.palaces.map(p => ({
    name: canonical(p.name), stem: p.heavenlyStem, branch: p.earthlyBranch,
    body: p.isBodyPalace, major: stars(p.majorStars), minor: stars(p.minorStars),
    other: stars(p.adjectiveStars), cycles: [p.changsheng12, p.boshi12, p.jiangqian12, p.suiqian12]
  }));
  if (palaces.length !== 12 || !names.every(n => palaces.some(p => p.name === n)) ||
      new Set(palaces.map(p => p.branch)).size !== 12 ||
      palaces.flatMap(p => p.major).length !== 14 || palaces.some(p => p.cycles.some(s => !s))) {
    throw Error('排盘不完整，未生成判断。');
  }
  const focus = selectFocus(palaces, person, matter);
  const layers = threeLayers(palaces, yearStem, gender, hour, minute);
  const flights = flightsFor(palaces, focus, layers, yearStem);
  return { version: 1, type: 'cast', draw, palaces, focus, layers, flights };
}

module.exports = { chart, names, threeLayers, selectFocus };
