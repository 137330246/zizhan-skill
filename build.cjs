'use strict';
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const root = __dirname;
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

async function build(entry, output) {
  let patched = 0;
  const result = await esbuild.build({
    absWorkingDir: root, bundle: true, platform: 'node', target: 'node22',
    format: 'cjs', charset: 'utf8', legalComments: 'inline', metafile: true,
    minifyWhitespace: true, write: false, entryPoints: [entry], outfile: output,
    banner: { js: '/* Zi Zhan 0.1.0 | LicenseRef-ZiZhan-NoClaude-1.0 | See LICENSE and THIRD_PARTY_NOTICES.md. */' },
    plugins: [{
      name: 'leap-month',
      setup(b) {
        b.onLoad({filter: /[\\/]iztro[\\/]lib[\\/]utils[\\/]index\.js$/}, ({path: filename}) => {
          const source = fs.readFileSync(filename, 'utf8');
          const rule = 'isLeap && fixLeap && lunarDay > 15';
          if (source.split(rule).length !== 2) throw Error('Unknown iztro leap rule');
          patched++;
          return { contents: source.replace(rule, 'isLeap && fixLeap'), loader: 'js' };
        });
      }
    }]
  });
  if (patched !== 1) throw Error('Leap rule must be patched exactly once');
  const bundled = new Set(Object.keys(result.metafile.inputs).filter(p => p.includes('node_modules/'))
    .map(p => p.split('node_modules/').at(-1).split('/')[0]));
  return {output, data: result.outputFiles[0].contents, bundled};
}

async function main() {
  const pkg = name => JSON.parse(read('node_modules/' + name + '/package.json'));
  if (pkg('iztro').version !== '2.7.1') throw Error('Unexpected iztro version');
  const prod = await build('src/cli.cjs', 'scripts/zizhan.cjs');
  const test = await build('src/chart.cjs', '.tmp-test/chart.cjs');
  const notices = [
    '# 随包第三方组件',
    '下列组件保留各自许可。构建时只调整 iztro 2.7.1 的安星月份索引，将闰月全月按次月安命身与月系星，原日期与日序不变。此调整仅用于紫占项目。'
  ];
  for (const name of [...prod.bundled].sort()) {
    const license = read('node_modules/' + name + '/LICENSE').trim();
    if (!license) throw Error('Empty license for ' + name);
    notices.push('## ' + name + ' ' + pkg(name).version, license);
  }
  fs.writeFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), notices.join('\n\n') + '\n');
  for (const {output, data} of [prod, test]) {
    fs.mkdirSync(path.dirname(path.join(root, output)), {recursive:true});
    fs.writeFileSync(path.join(root, output), data);
  }
  console.log('Built ' + prod.output + ' (' + prod.data.length + ' bytes), with ' + [...prod.bundled].join(', '));
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
