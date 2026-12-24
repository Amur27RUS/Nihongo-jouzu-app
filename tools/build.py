#!/usr/bin/env python3
"""Build a self-contained page from the course, ES modules, CSS and artwork."""
import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
DATA = ('data.js', 'words-en.js', 'examples.js', 'i18n.js', 'backup.js',
        'kanji-strokes.js', 'kanji.js')
IMAGES = {'AVATAR': 'avatar.png', 'TOSYA': 'tosya.png', 'HAPPY': 'tosya-happy.png'}


def read(name):
    return (SRC / name).read_text(encoding='utf-8')


def compact_json(name):
    return json.dumps(json.loads(read(name)), ensure_ascii=False, separators=(',', ':'))


def bundle(entry, *options):
    binary = ROOT / 'node_modules/.bin/esbuild'
    if not binary.exists():
        raise SystemExit('Install the locked build tools first with npm ci')
    return subprocess.check_output([
        str(binary), entry, '--bundle', '--target=es2021', '--charset=utf8',
        '--legal-comments=inline', '--minify-whitespace', *options,
    ], cwd=ROOT, encoding='utf-8').rstrip()


def license_text(package):
    return (ROOT / 'node_modules' / package / 'LICENSE').read_text(encoding='utf-8')


def scripts():
    data = '\n'.join(read(name).rstrip() for name in DATA)
    legacy = compact_json('legacy-v1.json')
    app = bundle('src/app.js', '--format=iife', '--platform=browser', '--minify',
                 '--define:process.env.NODE_ENV="production"')
    return f"""<script>
{data}
// Original topic:index order, used only to migrate v1 progress.
window.TANGO_LEGACY_V1 = {legacy};
</script>

<script type="application/json" id="successSticker">{compact_json('tosya-success.json')}</script>
<script>/* lottie-web 5.13.0
{read('vendor/lottie-web.LICENSE.md')}*/
{read('vendor/lottie_light.min.js')}
</script>
<script>/* @moerat/liquid-glass
{license_text('@moerat/liquid-glass')}
{license_text('react')}
{license_text('react-dom')}
{license_text('scheduler')}*/
{app}</script>"""


def build():
    page = read('template.html')
    replacements = {
        '/* BUILD:INTERFACE */': bundle('src/styles/main.css'),
        '<!-- BUILD:SCRIPTS -->': scripts(),
    }
    for key, name in IMAGES.items():
        data = base64.b64encode((SRC / name).read_bytes()).decode('ascii')
        replacements[f'BUILD:{key}'] = 'data:image/png;base64,' + data
    for marker, value in replacements.items():
        if page.count(marker) != 1:
            raise ValueError(f'Expected one {marker} in src/template.html')
        page = page.replace(marker, value)
    size = (ROOT / 'index.html').write_bytes(page.encode('utf-8'))
    print(f'index.html built: {size // 1024} KB')


if __name__ == '__main__':
    build()
