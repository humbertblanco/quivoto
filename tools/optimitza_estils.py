#!/usr/bin/env python3
"""Copia només els HTML de l'Observatori i comparteix el CSS estàtic a staging.

    python3 tools/optimitza_estils.py web/public/observatori /tmp/staging [--dry-run]

Publica primer staging/observatori/estils/ i després els HTML. La resta de
recursos (fotos, dades, fonts, etc.) es continuen servint al seu lloc habitual.
"""

import argparse
from functools import lru_cache
import hashlib
from html.parser import HTMLParser
from pathlib import Path
import re


MINIM = 10_000
# També deixem incrustats els patrons SVG url(#id), les referències en
# image-set("...") i els escapes CSS que podrien amagar una referència.
REFERENCIES = re.compile(rb"\\|@import|@charset|url\s*\(|src\s*\(|image-set\s*\(", re.I)


class Cap(HTMLParser):
    """Identifica un sol <style> sense atributs dins d'un <head> explícit."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.dins_cap = False
        self.tancat = False
        self.estils = 0
        self.recull = False
        self.css = ""

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.dins_cap = True
        elif tag == "style":
            self.estils += 1
            self.recull = self.dins_cap and not attrs and self.get_starttag_text() == "<style>"

    def handle_data(self, data):
        if self.recull:
            self.css += data

    def handle_endtag(self, tag):
        if tag == "head":
            self.dins_cap = False
            self.tancat = True
        elif tag == "style":
            self.recull = False


@lru_cache(maxsize=64)
def nom_estil(css: bytes):
    """Les milers de fitxes reutilitzen els mateixos pocs fulls."""
    if REFERENCIES.search(css):
        return None
    return hashlib.sha256(css).hexdigest() + ".css"


def extreu(html: bytes):
    """Torna els bytes de l'HTML i, si escau, el nom i els bytes del CSS."""
    final = html.find(b"</head>")
    if final < 0:
        return html, None, None
    cap = html[:final + len(b"</head>")]
    inici = cap.find(b"<style>")
    if inici < 0 or cap.find(b"<style>", inici + 7) >= 0:
        return html, None, None
    parser = Cap()
    # Latin-1 fa correspondre cada byte amb un sol caràcter. No es recodifica
    # l'HTML ni es normalitzen les cometes, els salts de línia o el JavaScript.
    parser.feed(cap.decode("latin-1"))
    parser.close()
    if not parser.tancat or parser.estils != 1 or len(parser.css) < MINIM:
        return html, None, None
    css = parser.css.encode("latin-1")
    nom = nom_estil(css)
    if not nom or not cap.startswith(b"<style>" + css + b"</style>", inici):
        return html, None, None
    enllac = f'<link rel="stylesheet" href="/observatori/estils/{nom}">'.encode("ascii")
    fi = inici + len(b"<style></style>") + len(css)
    return html[:inici] + enllac + html[fi:], nom, css


def genera(origen: Path, desti: Path, prova: bool):
    fulls = set()
    originals = resultat = pagines = canvis = 0
    for pagina in sorted(origen.rglob("*.html")):
        if pagina.is_symlink() or not pagina.is_file():
            continue
        html = pagina.read_bytes()
        nova, nom, css = extreu(html)
        pagines += 1
        originals += len(html)
        resultat += len(nova)
        if nom:
            canvis += 1
            if nom not in fulls:
                fulls.add(nom)
                resultat += len(css)
                if not prova:
                    (desti / "estils").mkdir(parents=True, exist_ok=True)
                    (desti / "estils" / nom).write_bytes(css)
        if not prova:
            sortida = desti / pagina.relative_to(origen)
            sortida.parent.mkdir(parents=True, exist_ok=True)
            sortida.write_bytes(nova)
    if not pagines:
        raise SystemExit("No s'han trobat pàgines HTML a l'origen.")
    print(f"{pagines} HTML · {canvis} amb CSS extern · {len(fulls)} fulls únics")
    print(f"{originals:,} bytes originals · {resultat:,} bytes finals · {originals - resultat:,} bytes estalviats")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("origen", type=Path, help="Directori web/public/observatori")
    parser.add_argument("staging", type=Path, help="Directori on crear observatori/")
    parser.add_argument("--dry-run", action="store_true", help="Calcula les mides sense escriure cap fitxer")
    args = parser.parse_args()
    origen = args.origen.resolve()
    desti = (args.staging / "observatori").resolve()
    if not origen.is_dir():
        parser.error("L'origen ha de ser un directori existent.")
    if desti == origen or origen in desti.parents or desti in origen.parents:
        parser.error("L'origen i la sortida s'han de mantenir separats.")
    genera(origen, desti, args.dry_run)


if __name__ == "__main__":
    main()
