import json, sys, pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
html = (src / 'index.html').read_text()
cards = json.loads((root / 'data' / 'cartas.json').read_text())
cj = json.dumps(cards, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
for k, v in [('PEERJS', (src/'vendor'/'peerjs.min.js').read_text().replace('</', '<\\/')), ('CSS', (src/'style.css').read_text()), ('ENGINE', (src/'engine.js').read_text()), ('APP', (src/'app.js').read_text()), ('CARDS', cj)]:
    html = html.replace('/*__%s__*/' % k, lambda m=None, v=v: v) if False else html.replace('/*__%s__*/' % k, v)
import base64
def uri(f): return 'data:image/webp;base64,' + base64.b64encode((root / 'assets' / f).read_bytes()).decode()
html = html.replace('/*__LOGO_SM__*/', uri('logo-sm.webp')).replace('/*__LOGO__*/', uri('logo.webp'))
rules_dir = root / 'livro-de-regras' if (root / 'livro-de-regras').exists() else root.parent / 'livro-de-regras'
rules = (rules_dir / 'index.html').read_text()
# dentro do jogo o livro roda num iframe (srcdoc): os links #secao precisam rolar a página em vez de navegar
rules = rules.replace('</body>', '<script>document.addEventListener("click",e=>{const a=e.target.closest("a[href^=\\"#\\"]");if(!a)return;e.preventDefault();const t=document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));if(t)t.scrollIntoView({behavior:"smooth",block:"start"})},true)</script></body>', 1)
html = html.replace('"/*__RULES__*/"', json.dumps(rules, ensure_ascii=False).replace('</', '<\\/'), 1)
decks = [json.loads((root / 'data' / 'decks' / (n + '.json')).read_text()) for n in ('Vermelho', 'Azul', 'Verde', 'Roxo')]
html = html.replace('"/*__DECKS__*/"', json.dumps(decks, ensure_ascii=False).replace('</', '<\\/'), 1)
out = root / 'dist' / 'super-onze-tcg.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html.replace('<!--__PWA__-->', '', 1))
print(out, len(html))

# versão para hospedar (celular): mesmo jogo + manifest, ícones e service worker (instalável como app, abre sem internet)
import hashlib
web = root / 'dist' / 'web'
web.mkdir(exist_ok=True)
ver = hashlib.sha1(html.encode()).hexdigest()[:10]
pwa = ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
       '<script>if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}))</script>')
(web / 'index.html').write_text(html.replace('<!--__PWA__-->', pwa, 1))
(web / 'manifest.webmanifest').write_text(json.dumps({
    'name': 'Super Onze TCG', 'short_name': 'Super Onze', 'lang': 'pt-BR', 'start_url': './', 'scope': './', 'display': 'fullscreen',
    'background_color': '#06090e', 'theme_color': '#06090e', 'orientation': 'any',
    'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
              {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, ensure_ascii=False, indent=1))
(web / 'sw.js').write_text((src / 'sw.js').read_text().replace('__VER__', ver))
try:
    from PIL import Image
    logo = Image.open(root / 'assets' / 'logo-transparente.png').convert('RGBA')
    def icon(size, pad, name):
        im = Image.new('RGBA', (size, size), (6, 9, 14, 255)); w = int(size * (1 - 2 * pad)); l = logo.copy(); l.thumbnail((w, w))
        im.alpha_composite(l, ((size - l.width) // 2, (size - l.height) // 2)); im.convert('RGB').save(web / name, optimize=True)
    icon(192, .06, 'icon-192.png'); icon(512, .06, 'icon-512.png'); icon(512, .16, 'icon-maskable-512.png'); icon(180, .06, 'apple-touch-icon.png')
except Exception as e:
    print('ícones não gerados:', e)
print(web, 'versão', ver)
