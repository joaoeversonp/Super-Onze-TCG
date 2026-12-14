import re, html, sys, pathlib, unicodedata
src = pathlib.Path(sys.argv[1]).read_text()
tpl = pathlib.Path(sys.argv[2]).read_text()
out = pathlib.Path(sys.argv[3])

body = src.split('## 2. Livro de Regras v0.6 (texto completo)', 1)[1].split('\n---\n', 1)[0]
lines = body.strip('\n').split('\n')

ELEM = {'Vermelho': '#D64545', 'Azul': '#3B7DD8', 'Verde': '#3FAE5A', 'Roxo': '#8A56C9', 'Dourado (Super)': '#E2AC24'}

def slug(t):
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')

def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<em>\1</em>', t)
    return t

parts, toc = [], []
i = 0
open_sec = False
def close():
    global open_sec
    if open_sec: parts.append('</section>')
    open_sec = False

while i < len(lines):
    l = lines[i]
    if not l.strip(): i += 1; continue
    m = re.match(r'### (\d+\.\d+) (.+)', l)
    if m:
        close(); num, title = m.groups(); sid = slug(title)
        toc.append((sid, num.split('.')[1], title, []))
        parts.append(f'<section class="sec" id="{sid}"><h2><b>{num.split(".")[1]}</b>{inline(title)}</h2>')
        open_sec = True; i += 1; continue
    m = re.match(r'#### (.+)', l)
    if m:
        title = m.group(1); sid = slug(title); toc[-1][3].append((sid, title))
        parts.append(f'<h3 id="{sid}">{inline(title)}</h3>'); i += 1; continue
    if l.startswith('|'):
        rows = []
        while i < len(lines) and lines[i].startswith('|'):
            rows.append([c.strip() for c in lines[i].strip('|').split('|')]); i += 1
        head, rows = rows[0], rows[2:]
        h = '<div class="scroll"><table class="elem"><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in head) + '</tr></thead><tbody>'
        for r in rows:
            sw = ELEM.get(r[0])
            first = f'<span class="sw" style="--c:{sw}"></span>{inline(r[0])}' if sw else inline(r[0])
            cells = [first] + [(f'<span class="chip" style="--c:{c.strip("`")}"></span>' + inline(c)) if c.startswith('`#') else inline(c) for c in r[1:]]
            h += '<tr>' + ''.join(f'<td>{c}</td>' for c in cells) + '</tr>'
        parts.append(h + '</tbody></table></div>'); continue
    if l.startswith('> '):
        parts.append(f'<aside class="note">{inline(l[2:])}</aside>'); i += 1; continue
    if re.match(r'(\d+\.|-) ', l):
        ordered = l[0].isdigit()
        tag = 'ol' if ordered else 'ul'
        items = []
        while i < len(lines) and lines[i].strip():
            x = lines[i]
            if re.match(r'(\d+\.|-) ', x):
                items.append([re.sub(r'^(\d+\.|-) ', '', x), []])
            elif re.match(r'\s+(\d+\.|-) ', x):
                items[-1][1].append(x.strip())
            else: break
            i += 1
        h = f'<{tag}>'
        for t, sub in items:
            h += '<li>' + inline(t)
            if sub:
                st = 'ol' if sub[0][0].isdigit() else 'ul'
                h += f'<{st}>' + ''.join('<li>' + inline(re.sub(r'^(\d+\.|-) ', '', s)) + '</li>' for s in sub) + f'</{st}>'
            h += '</li>'
        parts.append(h + f'</{tag}>'); continue
    parts.append(f'<p>{inline(l)}</p>'); i += 1
close()

nav = ''
for sid, n, t, subs in toc:
    nav += f'<li><a href="#{sid}" data-s="{sid}"><b>{n}</b>{inline(t)}</a>'
    if subs: nav += '<ul>' + ''.join(f'<li><a href="#{s}" data-s="{sid}">{inline(st)}</a></li>' for s, st in subs) + '</ul>'
    nav += '</li>'
chips = ''.join(f'<a href="#{sid}"><b>{n}</b>{inline(t)}</a>' for sid, n, t, _ in toc)
res = tpl.replace('<!--NAV-->', nav).replace('<!--CHIPS-->', chips).replace('<!--BODY-->', '\n'.join(parts))
out.write_text(res)
print(len(res), len(toc))
