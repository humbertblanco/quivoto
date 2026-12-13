"""Comprova la publicació municipal i, opcionalment, compara-la amb l'anterior."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path


def seccions(html):
    return re.findall(rb'<section class="(?:bloc|joc-banda)[^"]*" id="([^"]+)"', html)


def taules_visibles(html):
    """Comprova el marcatge inicial, també quan un detall en conté un altre."""
    desplegables = []
    total = 0
    for tag in re.findall(rb'<details\b[^>]*>|</details>|<table\b', html):
        if tag == b'</details>':
            if not desplegables:
                raise ValueError('Tancament de desplegable inesperat')
            desplegables.pop()
        elif tag == b'<table':
            if not all(desplegables):
                raise ValueError('Una taula queda amagada dins d’un desplegable')
            total += 1
        else:
            desplegables.append(bool(re.search(rb'\sopen\b', tag)))
    if desplegables:
        raise ValueError('Desplegable sense tancar')
    return total


def verifica_manifest(dades, slugs):
    manifest = json.loads((dades / 'manifest.json').read_bytes())
    fitxers = [dades / 'm' / (slug + ext) for slug in slugs for ext in ('.csv', '.json')]
    if len(fitxers) != manifest['counts']['municipality_files']:
        raise SystemExit('El recompte de fitxers municipals del manifest és incorrecte')
    if sum(f.stat().st_size for f in fitxers) != manifest['aggregates']['municipality_bytes']:
        raise SystemExit('La mida total de les descàrregues municipals no coincideix amb el manifest')
    for entrada in manifest['files']:
        contingut = (dades / entrada['path']).read_bytes()
        if len(contingut) != entrada['bytes'] or hashlib.sha256(contingut).hexdigest() != entrada['sha256']:
            raise SystemExit(f"El manifest no correspon a {entrada['path']}")


def verifica(obs, slug, anterior):
    pagina = Path('m') / slug / 'index.html'
    ruta = Path('dades/m') / (slug + '.json')
    html = (obs / pagina).read_bytes()
    blocs = seccions(html)
    index = html.partition(b'<nav class="index"')[2].partition(b'</nav>')[0]
    enllacos = re.findall(rb'href="#([^"]+)"', index)
    if not blocs or sorted(blocs) != sorted(enllacos) or len(set(blocs)) != len(blocs):
        raise ValueError("L'índex i les seccions no es corresponen")
    for ext in ('.csv', '.json'):
        if f'href="../../{ruta.with_suffix(ext).as_posix()}"'.encode() not in html:
            raise ValueError(f'Falta la descàrrega {ext}')
    dades = json.loads((obs / ruta).read_bytes())
    indicadors = dades['indicadors']
    if dades['municipi']['slug'] != slug or not indicadors:
        raise ValueError('Fitxa buida o d’un altre municipi')
    with (obs / ruta.with_suffix('.csv')).open(encoding='utf-8-sig', newline='') as f:
        if sum(1 for _ in csv.reader(f, delimiter=';')) != len(indicadors) + 1:
            raise ValueError('El CSV i el JSON tenen diferent nombre de files')
    if anterior:
        abans = json.loads((anterior / ruta).read_bytes())
        if Counter(d['clau'] for d in abans['indicadors']) - Counter(d['clau'] for d in indicadors):
            raise ValueError('Han desaparegut indicadors o sèries de dades')
        perduts = set(seccions((anterior / pagina).read_bytes())) - set(blocs)
        if perduts:
            raise ValueError(f'Falten seccions {perduts}')
    anys = defaultdict(dict)
    for d in indicadors:
        anys[str(d['any'])][d['clau']] = d['valor']
    plens = dades['plens']
    esperats = {any_ for any_, d in anys.items() if d.get('guanyador') and d.get('regidories_ple', 0) > 0}
    if esperats != set(plens):
        raise ValueError('Els anys de la cronologia i els plens no coincideixen')
    grafic = html.partition(b'<figure class="grafic ples-any">')[2].partition(b'</figure>')[0]
    files = re.findall(rb'<tr [^>]*data-any="(\d{4})"[^>]*>(.*?)</tr>', grafic, re.S)
    if len(files) != len(plens) or {a.decode() for a, _ in files} != set(plens):
        raise ValueError('Els anys dels gràfics i els de la descàrrega no coincideixen')
    for data, fila_html in files:
        any_ = data.decode()
        trams = [int(n) for n in re.findall(rb'style="--n:(\d+);', fila_html)]
        if not trams or trams[0] != anys[any_]['guanyador_regidories'] or sum(trams) != anys[any_]['regidories_ple']:
            raise ValueError(f'El gràfic del {any_} no correspon al resultat electoral')
    mini = html.partition(b'<svg class="fx-mini-ple"')[2].partition(b'</svg>')[0]
    if mini:
        # La sèrie històrica pot ser incompleta, i algun desglossament
        # pot ometre una candidatura. Quan discrepen, la fitxa ho explica.
        actual = anys['2023'].get('regidories')
        historic = anys['2023'].get('regidories_ple')
        total = historic if historic and historic != actual else actual
        if historic and historic != actual and b'El desglossament per candidatures' not in html:
            raise ValueError('Els dos recomptes del ple discrepen sense cap avís a la fitxa')
        ple_detall = html.partition(b'<figure class="hemicicle">')[2].partition(b'</svg>')[0]
        if mini.count(b'<circle ') != total or ple_detall.count(b'<circle ') != total:
            raise ValueError('El nombre de regidories de la capçalera no correspon al ple')
    for any_, ple in plens.items():
        fila = anys[any_]
        total = fila['guanyador_regidories'] + sum(g['regidories'] for g in ple['altres'])
        if total != fila['regidories_ple'] or any(g['regidories'] <= 0 for g in ple['altres']):
            raise ValueError(f'El repartiment del {any_} no suma')
        if any(not re.fullmatch('#[a-fA-F0-9]{6}', g['color']) for g in [ple, *ple['altres']]):
            raise ValueError(f'Color invàlid el {any_}')
    cos = html.partition(b'<main id="contingut">')[2].partition(b'</main>')[0]
    if not cos:
        raise ValueError('Falta el contingut principal')
    return Counter(fitxes=1, apartats=len(blocs), taules=taules_visibles(cos),
                   indicadors=len(indicadors), plens=len(plens),
                   tendències=cos.count(b'class="fx-serie"'), hemicicles=int(bool(mini)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('arrel', type=Path)
    parser.add_argument('--anterior', type=Path, help='Arrel web de la còpia anterior')
    args = parser.parse_args()
    obs = args.arrel / 'observatori'
    anterior = args.anterior / 'observatori' if args.anterior else None
    municipis = json.loads((obs / 'cerca.json').read_bytes())['mun']
    slugs = {m['s'] for m in municipis}
    if len(municipis) != 947 or len(slugs) != 947:
        raise SystemExit('Calen 947 municipis diferents al cercador')
    verifica_manifest(obs / 'dades', slugs)
    resum = Counter()
    for slug in sorted(slugs):
        try:
            resum.update(verifica(obs, slug, anterior))
        except (ValueError, KeyError, TypeError, OSError) as exc:
            raise SystemExit(f'{slug} · {exc}') from exc
    print(' · '.join(f'{n} {camp}' for camp, n in resum.items()))


if __name__ == '__main__':
    main()
