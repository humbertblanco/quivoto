"""Captures 1200 × 630 de les dues portades. Cal Playwright amb Chromium.

Executa python3 tools/portada_social.py després de build_landing.py.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parents[1] / 'web/public'
ESTIL = """
body::before,body>:not(main),main>:not(.hero),.hero-links,.cerca-hero,.entrada,.data-vot svg{display:none!important}
.hero{height:630px;width:1200px;max-width:none;grid-template-columns:1fr 1.08fr;padding:44px 58px;border-bottom:18px solid var(--coral)}
.hero h1{font-size:88px;margin-bottom:58px}
:lang(es) .hero h1{font-size:77px}
.hero .data-vot{display:block;font:800 30px var(--display);margin-bottom:0}
.hero .marca{font-size:48px;margin-bottom:50px}
"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('QUIVOTO_CHROME'))
    for lang in ('ca', 'es'):
        pag = browser.new_page(viewport={'width': 1200, 'height': 630}, reduced_motion='reduce')
        # Mateix origen per a l'HTML i els woff2. Totes les respostes són locals.
        def local(route):
            from urllib.parse import urlparse
            u = urlparse(route.request.url)
            path = (PUBLIC / u.path.lstrip('/')).resolve()
            if u.netloc == 'quivoto.cat' and path.is_relative_to(PUBLIC) and path.is_file():
                route.fulfill(path=path)
            else:
                route.abort()

        pag.route('**/*', local)
        pag.goto('https://quivoto.cat/' + ('es/' if lang == 'es' else '') + 'index.html')
        pag.add_style_tag(content=ESTIL)
        pag.evaluate("""() => {
          const text = document.querySelector('.hero-text');
          text.prepend(document.querySelector('.marca'));
          text.append(document.querySelector('.data-vot'));
        }""")
        pag.evaluate('document.fonts.ready')
        if not pag.evaluate('document.fonts.check("900 88px Gabarito")'):
            raise RuntimeError("No s’ha carregat Gabarito")
        pag.screenshot(path=str(PUBLIC / 'assets' / f'portada-{lang}.png'))
        pag.close()
    browser.close()
