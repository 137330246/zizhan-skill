'use strict';
const { draw, calendar } = require('./calendar.cjs');
const { chart, names } = require('./chart.cjs');

function parse(argv, allowed) {
  const o = new Map();
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!allowed.includes(k) || o.has(k)) throw Error('参数未知或重复。请核对命令。');
    if (k === '--confirmed') {
      o.set(k, true);
    } else {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw Error('缺少参数值。');
      o.set(k, v);
    }
  }
  return Object.fromEntries(o);
}

function run([action, ...argv]) {
  if (action === 'calendar') {
    const o = parse(argv, ['--from', '--to']);
    return calendar(o['--from'], o['--to']);
  }
  if (action !== 'cast') throw Error('用法见 SKILL.md。支持 cast 起盘或 calendar 查询现实干支。');
  const o = parse(argv, ['--confirmed', '--number', '--person', '--matter']);
  if (!o['--confirmed']) throw Error('请先复述占题并等使用者确认。');
  const person = o['--person'] ?? '命';
  const matter = o['--matter'];
  if (!names.includes(person) || !names.includes(matter)) throw Error('人物宫或事项宫不明确。合法宫位为' + names.join('、'));
  const text = o['--number'];
  if (text !== undefined && !/^[1-9][0-9]{0,2}$/.test(text)) throw Error('请重新报一个 1 至 999 的整数。');
  return chart(draw(text === undefined ? undefined : Number(text)), person, matter);
}

try {
  process.stdout.write(JSON.stringify(run(process.argv.slice(2))) + '\n');
} catch (err) {
  process.stderr.write((err.message || '起盘未完成，请先核对运行环境。') + '\n');
  process.exitCode = 1;
}
