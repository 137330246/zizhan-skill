"""Create a reproducible, installable archive from a tested build (Python 3.9+)."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
FILES = (
    'SKILL.md', 'agents/openai.yaml', 'references/domains.md',
    'references/reading.md', 'scripts/zizhan.cjs', 'LICENSE',
    'LICENSE.zh-CN.md', 'THIRD_PARTY_NOTICES.md',
)

def package():
    version = json.loads((ROOT / 'package.json').read_text('utf-8'))['version']
    skill = (ROOT / 'SKILL.md').read_text('utf-8')
    if f'version: "{version}"' not in skill:
        raise ValueError('Version mismatch')
    dest = ROOT / 'dist' / f'zizhan-skill-{version}.zip'
    dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest, 'w') as archive:
        for name in FILES:
            source = ROOT / name
            if not source.is_file() or source.resolve() != source:
                raise ValueError(name)
            # SkillHub requires filename extensions even for license text.
            target = 'LICENSE.md' if name == 'LICENSE' else name
            content = source.read_bytes()
            if name in ('LICENSE.zh-CN.md', 'SKILL.md'):
                content = content.replace(b'(./LICENSE)', b'(./LICENSE.md)')
            entry = ZipInfo('zizhan-skill/' + target)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as archive:
        if archive.testzip() is not None:
            raise ValueError('ZIP integrity check failed')
    print(f'{dest.name} ({len(FILES)} files, {dest.stat().st_size} bytes)')

if __name__ == '__main__':
    package()
