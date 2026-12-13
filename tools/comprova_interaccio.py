"""Proves de navegació amb Chromium i Playwright sobre una publicació completa.

Executa python3 tools/comprova_interaccio.py [http://127.0.0.1:8788].
No s'envia cap formulari ni es fan peticions a tercers.
"""
import os
import sys
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8788').rstrip('/')


def comprova(browser, ample, idioma):
    pagina = browser.new_page(viewport={'width': ample, 'height': 850}, reduced_motion='reduce',
                              locale='ca-ES', color_scheme='dark' if ample == 390 else 'light')
    errors = []
    enviaments = []

    def filtra(route):
        req = route.request
        if not req.url.startswith(BASE + '/'):
            route.abort()
        elif req.url == BASE + '/api/subscribe.php' and req.method == 'POST':
            enviaments.append(req.method)
            route.fulfill(json={'ok': True})
        elif req.method != 'GET' or '/api/' in req.url:
            errors.append(req.url)
            route.abort()
        else:
            route.continue_()

    pagina.route('**/*', filtra)
    pagina.on('pageerror', lambda e: errors.append(str(e)))
    pagina.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    pagina.add_init_script("""Object.defineProperty(navigator,'clipboard',
        {value:{writeText:async text=>{window.enllac=text}}})""")
    pagina.set_default_timeout(12000)
    l = pagina.locator
    def comprova_color(rgb):
        expect(l('#temps-seients .ple').first).to_have_css('fill', rgb)
        assert l('#temps-clau').evaluate("e => getComputedStyle(e, '::before').backgroundColor") == rgb

    inici = BASE + idioma
    pagina.goto(inici + '?municipi=badalona&any=1979#historia')
    expect(l('#temps-partit')).to_have_text('PSUC', timeout=12000)
    expect(l('#temps-muni option')).to_have_count(947)
    expect(l('#temps-seients .ple')).to_have_count(12)
    comprova_color('rgb(102, 36, 131)')
    l('#temps-cursor').press('End')
    expect(l('#temps-seients .ple')).to_have_count(18)
    expect(l('#temps-any')).to_have_text('2023')
    comprova_color('rgb(35, 75, 144)')
    l('#temps-detall summary').click()
    expect(l('#temps-grups li')).to_have_count(5)
    assert sum(map(int, l('#temps-grups b').all_text_contents())) == 27
    expect(l('#temps-seients circle[fill="#ffffff"]')).to_have_count(0)
    l('#temps-copia').click()
    assert pagina.evaluate('window.enllac') == inici + '?municipi=badalona&any=2023&ple=1#historia'
    l('#temps-compara').click()
    l('#temps-segon').select_option('barcelona')
    expect(l('#temps-partit-segon')).to_have_text('TriasxBCN-CM')
    expect(l('#temps-regidors-segon')).to_contain_text('11 de 41')
    expect(l('#temps-segon option[value="badalona"]')).to_be_disabled()
    l('#temps-menys').click()
    expect(l('#temps-partit-segon')).to_contain_text('ERC')
    l('#temps-copia').click()
    assert pagina.evaluate('window.enllac') == inici + '?municipi=badalona&amb=barcelona&any=2019&ple=1#historia'
    l('#temps-mes').click()
    l('#temps-compara').click()
    expect(l('#temps-parella')).not_to_be_visible()
    l('#temps-detall summary').click()
    expect(l('#temps-seients circle[fill="#ffffff"]')).to_have_count(9)
    l('#temps-play').click()
    expect(l('#temps-any')).to_have_text('1979')
    expect(l('#temps-any')).to_have_text('1983')
    l('#temps-copia').click()
    expect(l('#temps-play')).to_have_attribute('aria-pressed', 'false')
    assert pagina.evaluate('window.enllac') == inici + '?municipi=badalona&any=1983#historia'
    comprova_color('rgb(208, 12, 60)')
    l('#temps-muni').select_option('girona')
    expect(l('#temps-nom')).to_have_text('Girona')
    expect(l('#temps-dades')).to_have_attribute('href', '/observatori/m/girona/#tema-tot')
    l('#temps-menys').click()
    expect(l('#temps-menys')).to_be_disabled()
    l('#temps-mes').click()
    expect(l('#temps-any')).to_have_text('1983')
    primera = l('#prova-text').inner_text()
    l('.cara-boto').first.click()
    expect(l('#prova-text')).not_to_have_text(primera)
    l('#prova-enrere').click()
    expect(l('#prova-text')).to_have_text(primera)
    for i in range(5):
        l('.cara-boto').nth(i).click()
    expect(l('#prova-fet')).to_be_visible()
    expect(l('.prova-detall li')).to_have_count(5)
    assert l('.prova-bar i').evaluate_all('(barres)=>barres.length>0 && barres.every(b=>b.style.width.endsWith("%"))')
    l('#prova-torna').click()
    expect(l('#prova-text')).to_have_text(primera)
    form = l('form[data-idioma]')
    form.locator('button[type=submit]').click()
    assert not enviaments and not form.evaluate('f=>f.checkValidity()')
    form.locator('[type=email]').fill('prova@example.invalid')
    form.locator('[name=consent]').check()
    form.locator('button[type=submit]').click()
    expect(l('.resposta.ok')).to_be_visible()
    assert len(enviaments) == 1
    assert pagina.evaluate('document.documentElement.scrollWidth <= innerWidth')
    l('#cerca-hero-camp').click()
    l('#cerca-camp').fill('PSC Badalona')
    expect(l('.cerca-fila').first).to_contain_text('Badalona',timeout=12000)
    pagina.keyboard.press('Escape')
    # Un input de tipus search pot consumir el primer Escape per buidar el camp.
    if l('dialog.cercador').is_visible():
        expect(l('#cerca-camp')).to_have_value('')
        pagina.keyboard.press('Escape')
    expect(l('dialog.cercador')).not_to_be_visible()
    l('#cerca-hero-camp').click()
    l('#cerca-camp').fill('Badalona')
    expect(l('.cerca-fila').first).to_have_attribute('href','/observatori/m/badalona/')
    l('#cerca-camp').press('Enter')
    pagina.wait_for_url(BASE + '/observatori/m/badalona/')
    def comprova_lectura():
        blocs = l('main > .bloc, main > .fx-cap, main > #joc')
        assert blocs.count() > 20
        assert blocs.evaluate_all('(bs) => bs.every(b => b.getClientRects().length)')
        assert pagina.evaluate('document.documentElement.scrollWidth <= innerWidth')

    expect(l('main')).to_have_class('per-temes')
    expect(l('.fx-govern .nom-alcaldia')).to_be_visible()
    expect(l('.fx-mini-ple circle')).to_have_count(l('#ple .hemicicle circle.seient').count())
    expect(l('.ullada .fx-serie')).to_have_count(4)
    expect(l('.ples-any tbody tr').first).to_contain_text('2023')
    assert l('.fx-balanc tbody tr').count() > 0
    l('.fx-lloc summary').click()
    expect(l('.fx-lloc .entrada')).to_be_visible()
    l('.fx-lloc summary').click()
    comprova_lectura()
    expect(l('main details:not([open]) table')).to_have_count(0)
    expect(l('.fx-veins tbody tr').first.locator('td')).to_have_count(3)
    expect(l('#alcaldies')).to_be_visible()
    if ample < 1180:
        l('.temes-salts a[href$="#ple"]').click()
        expect(l('#ple')).to_be_in_viewport()
        comprova_lectura()
        pagina.go_back()
        l('.temes-index').click()

    for id in ('joc', 'fonts'):
        expect(l('nav.index a[href="#' + id + '"]')).to_be_visible()
    expect(l('.temes-baixades a')).to_have_count(2)
    for text, id in [('deute', 'comptes'), ('sous', 'sous'), ('poblacio', 'qui-hi-viu'),
                     ('alcaldessa', 'ple'), ('habitatge', 'urbanisme'), ('brúixola', 'joc')]:
        l('.temes-eines input').fill(text)
        expect(l('nav.index a[href="#' + id + '"]')).to_be_visible()
        comprova_lectura()
    l('.temes-eines input').fill('')
    l('.temes-eines button').click()
    expect(l('main details:not([open])')).to_have_count(0)
    l('.temes-eines button').click()
    expect(l('main details[open]')).to_have_count(0)
    l('.temes-eines input').fill('sous')
    l('.temes-eines input').press('Enter')
    expect(l('#sous')).to_be_in_viewport()
    comprova_lectura()
    pagina.goto(BASE + '/observatori/m/esplugues-de-llobregat/#tema-poble')
    pagina.reload()
    assert l('#diners .partides .partida-grafic').count() > 0
    expect(l('#qui-hi-viu')).to_be_in_viewport()
    comprova_lectura()
    pagina.goto(BASE + '/observatori/m/badalona/#historia')
    expect(l('#historia')).to_be_in_viewport()
    if ample < 1180:
        expect(l('#temes-rapid')).to_be_visible()
        l('#temes-rapid').select_option('comptes')
    else:
        l('nav.index a[href="#comptes"]').click()
    expect(l('#comptes')).to_be_in_viewport()
    comprova_lectura()
    pagina.go_back()
    expect(l('#historia')).to_be_in_viewport()
    pagina.go_forward()
    expect(l('#comptes')).to_be_in_viewport()
    comprova_lectura()
    if ample < 1180:
        l('.fx-ets-boto').click()
        cerca = l('.temes-cerca-mobil input')
        cerca.fill('habitatge')
        expect(l('.fx-ets-llista a[href="#urbanisme"]')).to_be_visible()
        expect(l('.fx-ets-llista a[href="#ple"]')).not_to_be_visible()
        cerca.fill('sous')
        cerca.press('Enter')
        expect(l('#sous')).to_be_in_viewport()
        expect(cerca).not_to_be_visible()
        l('#temes-rapid').select_option('veins')
    else:
        l('nav.index a[href="#veins"]').click()
    expect(l('#veins')).to_be_in_viewport()
    columna = l('#fx-veins-deute')
    for sentit in ['descending', 'ascending']:
        columna.locator('button').click()
        expect(columna).to_have_attribute('aria-sort', sentit)
        expect(l('#veins tbody tr').first).to_have_class('fx-veins-propi')
        valors = l('#veins tbody tr:not(.fx-veins-propi)').evaluate_all(
            """rows => rows.map(r => r.dataset.valors.split(';')[0]).filter(v => v !== '').map(Number)""")
        assert len(valors) > 1 and valors == sorted(valors, reverse=sentit == 'descending')
    comprova_lectura()
    assert not errors, errors[:5]
    print(ample, idioma, 'Cronologia, brúixola, alta simulada, cerca, temes, historial i enllaços correctes.')
    pagina.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('QUIVOTO_CHROME'))
        for ample, idioma in [(1366, '/'), (390, '/es/')]:
            comprova(browser, ample, idioma)
        simple = browser.new_page(java_script_enabled=False)
        simple.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE + '/') else r.abort())
        simple.goto(BASE + '/observatori/m/barcelona/')
        for seccio in ('#historia', '#qui-hi-viu', '#fonts', '#alcaldies', '#comptes', '#veins',
                       '.fx-mini-ple', '.ples-any table', '#diners .partides ul'):
            expect(simple.locator(seccio).first).to_be_visible()
        expect(simple.locator('#veins thead button')).to_have_count(0)
        print('Fitxa completa sense JavaScript.')
        browser.close()
