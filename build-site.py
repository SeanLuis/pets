#!/usr/bin/env python3
"""Builds the website into _site/ in every language, ready to publish or to open on your computer.

  python3 build-site.py                                      downloads come from the downloads/ folder
  REPO=user/repo BASE=https://… python3 build-site.py        downloads come from the latest release

The sources in site/ are in English. site/i18n/<page>.<lang>.json maps each English text to its
translation; the build stops if a text on a page has no translation.

The "buy me a coffee" links use the first account in .github/FUNDING.yml, the same file that gives
the repo its Sponsor button. Without that file the pages have no donation links.
"""
import json, os, re, shutil

root = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(root, '_site')
repo = os.environ.get('REPO', '')
base = os.environ.get('BASE', '').rstrip('/')
version = open(os.path.join(root, 'VERSION')).read().strip()
apps = {k: f'pet-cursor-{k}.zip' for k in ('mac', 'windows', 'linux')}
LANGS = {'en': 'en', 'pt': 'pt-BR', 'es': 'es'}  # folder → html lang; English lives at the root
OG_LOCALE = {'en': 'en_US', 'pt': 'pt_BR', 'es': 'es_ES'}
PAGES = {'index': 'index.html', 'play': 'play.html'}
ATTRS = ('aria-label', 'placeholder', 'title', 'alt')
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
has_words = re.compile(r'[^\W\d_]{2}').search


def donate_url():
    """The first donation account in .github/FUNDING.yml, as a link; empty if there is none."""
    path = os.path.join(root, '.github', 'FUNDING.yml')
    if not os.path.exists(path): return ''
    sites = {'buy_me_a_coffee': 'https://buymeacoffee.com/', 'ko_fi': 'https://ko-fi.com/', 'github': 'https://github.com/sponsors/', 'custom': ''}
    for line in open(path, encoding='utf-8'):
        m = re.match(r"""(\w+):\s*\[?\s*["']?([^\s"',\]#]+)""", line)
        if m and m[1] in sites: return sites[m[1]] + m[2]
    return ''


def size(f):
    b = os.path.getsize(os.path.join(root, 'downloads', f)) if os.path.exists(os.path.join(root, 'downloads', f)) else 0
    return '' if not b else f'{b / 1e6:.1f} MB' if b > 995000 else f'{round(b / 1000)} KB'


def replace(text, pairs, where):
    for a, b in pairs:
        assert text.count(a) == 1, f'{where}: expected exactly one «{a[:60]}», found {text.count(a)}'
        text = text.replace(a, b)
    return text


def translate(html, words, missing):
    """Translates the text nodes and readable attributes of the static markup; skips scripts, styles and translate="no"."""
    def tr(s):
        key = ' '.join(s.split())
        if not has_words(re.sub(r'&\w+;', '', key)): return s
        if key not in words: missing.add(key); return s
        lead, tail = s[:len(s) - len(s.lstrip())], s[len(s.rstrip()):]
        return lead + words[key] + tail

    def attr(m):
        return f'{m[1]}="{tr(m[2]).replace(chr(34), "&quot;")}"'

    done, stack = [], []
    for part in re.split(r'(<script\b[\s\S]*?</script>|<style\b[\s\S]*?</style>|<!--[\s\S]*?-->|<[^>]+>)', html):
        off = any(skip for _, skip in stack)
        if not part.startswith('<'):
            done.append(part if off else tr(part)); continue
        m = re.match(r'<(/?)([a-zA-Z][\w-]*)', part)
        if not m or m[2].lower() in ('script', 'style'):
            done.append(part); continue
        name = m[2].lower()
        if m[1]:
            while stack and stack.pop()[0] != name: pass
        else:
            skip = 'translate="no"' in part
            if not (off or skip):
                part = re.sub(r'\b(' + '|'.join(ATTRS) + r')="([^"]*)"', attr, part)
                if name == 'meta' and 'name="description"' in part: part = re.sub(r'\b(content)="([^"]*)"', attr, part)
            if name not in VOID and not part.endswith('/>'): stack.append((name, skip))
        done.append(part)
    return ''.join(done)


donate = donate_url()
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(os.path.join(root, 'site'), out, ignore=shutil.ignore_patterns('i18n', '*.html', '.DS_Store'))
shutil.copy(os.path.join(root, 'pet-cursor.js'), out)
open(os.path.join(out, '.nojekyll'), 'w').close()
open(os.path.join(out, 'version.txt'), 'w').write(version + '\n')  # the apps read this once a week to know if there is a new version
if not repo and os.path.isdir(os.path.join(root, 'downloads')):
    shutil.copytree(os.path.join(root, 'downloads'), os.path.join(out, 'downloads'))

for lang, html_lang in LANGS.items():
    up = '' if lang == 'en' else '../'
    links = {k: f'https://github.com/{repo}/releases/latest/download/{f}' if repo else f'{up}downloads/{f}' for k, f in apps.items()}
    os.makedirs(os.path.join(out, '' if lang == 'en' else lang), exist_ok=True)
    for page, file in PAGES.items():
        text = open(os.path.join(root, 'site', file), encoding='utf-8').read()
        words = {}
        if lang != 'en':
            for part in ('engine', page):
                words.update(json.load(open(os.path.join(root, 'site', 'i18n', f'{part}.{lang}.json'), encoding='utf-8')))
        text = text.replace('href="#donate"', f'href="{donate}" target="_blank" rel="noopener"') if donate else re.sub(r'<!--donate-->.*?<!--/donate-->', '', text)
        url = lambda l, f=file: (base + '/' if base else '') + ('' if l == 'en' else l + '/') + ('' if f == 'index.html' else f)
        if page == 'index':
            text = replace(text, [
                ("const DOWNLOADS = { mac: '', windows: '', linux: '' };", f'const DOWNLOADS = {json.dumps(links)};'),
                ("const VERSION = '', WEIGHT = {}, REPO = '';", f"const VERSION = '{version}', WEIGHT = {json.dumps({k: size(f).replace('.', '.' if lang == 'en' else ',') for k, f in apps.items()})}, REPO = '{'https://github.com/' + repo if repo else ''}';"),
                ('const PLAY = false;', 'const PLAY = true;')], file)
        else:
            text = replace(text, [
                ("const DOWNLOADS={mac:'',windows:'',linux:''};", f'const DOWNLOADS={json.dumps(links)};'),
                ('<nav aria-label="Sections">', '<nav aria-label="Sections"><a href="./">Home</a>')], file)
        text = replace(text, [('/*I18N*/{}', json.dumps(words, ensure_ascii=False).replace('</', '<\\/')), ('<html lang="en">', f'<html lang="{html_lang}">')], file)
        if lang != 'en':
            missing = set()
            text = translate(text, words, missing)
            assert not missing, f'{file} [{lang}] has no translation for:\n  ' + '\n  '.join(sorted(missing))
            text = re.sub(r'((?:src|href)=")(pet-cursor\.js|share\.png)"', r'\1../\2"', text).replace('url(fonts/', 'url(../fonts/')
        # language switcher: every link is relative, so the site also works from a folder
        for l in LANGS:
            to = up + ('' if l == 'en' else l + '/') + ('' if page == 'index' else file) or './'
            text, n = re.subn(rf'(<a data-lang="{l}"[^>]*?) href="[^"]*"', rf'\1 href="{to}"' + (' aria-current="true"' if l == lang else ''), text)
            assert n == 1, f'{file}: language link {l} found {n} times'
        description = re.search(r'<meta name="description" content="([^"]*)"', text)
        head = [f'<link rel="alternate" hreflang="{h}" href="{url(l)}">' for l, h in LANGS.items()] + [f'<link rel="alternate" hreflang="x-default" href="{url("en")}">', f'<link rel="canonical" href="{url(lang)}">'] if base else []
        head += ['<meta property="og:type" content="website">', '<meta property="og:title" content="Pet Cursor">', f'<meta property="og:locale" content="{OG_LOCALE[lang]}">',
                 f'<meta property="og:image" content="{base + "/" if base else up}share.png">', '<meta name="twitter:card" content="summary_large_image">']
        if description: head.append(f'<meta property="og:description" content="{description[1]}">')
        if base: head.append(f'<meta property="og:url" content="{url(lang)}">')
        text = text.replace('<!--PUBLISH-->', '') .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + '\n'.join(head), 1)
        open(os.path.join(out, '' if lang == 'en' else lang, file), 'w', encoding='utf-8').write(text)
print('Done:', out)
