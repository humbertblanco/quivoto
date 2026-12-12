#!/usr/bin/env python3
"""Comprova la publicació en disc amb Python estàndard i sense xarxa.

Executa python3 tools/verifica_seo.py [web/public] un cop acabada la generació.
Retorna 1 si hi ha errors. Els avisos editorials no impedeixen publicar.
"""

import argparse
from collections import Counter, defaultdict
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import time
from urllib.parse import unquote, urljoin
from urllib.robotparser import RobotFileParser
import xml.etree.ElementTree as ET


DOMINI = "https://quivoto.cat"
PORTADES = {"ca": DOMINI + "/", "es": DOMINI + "/es/"}
MAPES = (DOMINI + "/sitemap.xml", DOMINI + "/observatori/sitemap.xml")


class Pagina(HTMLParser):
    """Llegeix les metadades del document, sense confondre els títols dels SVG."""

    def __init__(self):
        super().__init__()
        self.idioma = ""
        self.cap = self.titol = self.ld = False
        self.titols, self.descripcions, self.canoniques = [], [], []
        self.variants, self.enllacos, self.scripts = [], [], []
        self.noindex = self.redireccio = False

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        if tag == "html":
            self.idioma = a.get("lang", "")
        elif tag == "head":
            self.cap = True
        elif tag == "a" and "href" in a:
            self.enllacos.append(a["href"])
        elif tag == "script" and a.get("type", "").lower().split(";")[0].strip() == "application/ld+json":
            self.ld = True
            self.scripts.append("")
        elif self.cap and tag == "title":
            self.titol = True
            self.titols.append("")
        elif self.cap and tag == "meta":
            nom, valor = a.get("name", "").lower(), a.get("content", "").strip()
            if nom == "description":
                self.descripcions.append(valor)
            if nom in ("robots", "googlebot", "bingbot"):
                self.noindex |= bool({"none", "noindex"}.intersection(re.split(r"[,\s]+", valor.lower())))
            self.redireccio |= a.get("http-equiv", "").lower() == "refresh"
        elif self.cap and tag == "link":
            rel = a.get("rel", "").lower().split()
            if "canonical" in rel:
                self.canoniques.append(a.get("href", ""))
            if "alternate" in rel and "hreflang" in a:
                self.variants.append((a["hreflang"], a.get("href", "")))

    def handle_data(self, data):
        if self.titol:
            self.titols[-1] += data
        if self.ld:
            self.scripts[-1] += data

    def handle_endtag(self, tag):
        if tag == "head":
            self.cap = False
        elif tag == "title":
            self.titol = False
        elif tag == "script":
            self.ld = False


class Auditoria:
    def __init__(self, arrel):
        self.arrel = arrel.resolve()
        self.robots = RobotFileParser()
        self.mapes, self.urls = set(), set()
        self.comptes, self.problemes = Counter(), Counter()
        self.exemples = defaultdict(list)

    def anota(self, motiu, on, avis=False):
        clau = ("Avís" if avis else "Error", motiu)
        self.problemes[clau] += 1
        if len(self.exemples[clau]) < 3:
            self.exemples[clau].append(on)

    def variants(self, enllacos, on):
        for idioma, url in PORTADES.items():
            if [href for lang, href in enllacos if lang == idioma] != [url]:
                self.anota(f"hreflang {idioma} incorrecte o absent", on)
        if any(lang == "x-default" and href != PORTADES["ca"] for lang, href in enllacos):
            self.anota("hreflang x-default incorrecte", on)

    def sitemap(self, url):
        if url in self.mapes:
            self.anota("Sitemap repetit o circular", url)
            return
        self.mapes.add(url)
        try:
            fitxer = (self.arrel / unquote(url[len(DOMINI) + 1:])).resolve()
            if not fitxer.is_relative_to(self.arrel) or fitxer.suffix != ".xml":
                self.anota("Ruta de sitemap no vàlida", url)
                return
            with fitxer.open("rb") as f:
                nodes = ET.iterparse(f, events=("start", "end"))
                _, root = next(nodes)
                tipus = root.tag.split("}")[-1]
                entrada = {"urlset": "url", "sitemapindex": "sitemap"}.get(tipus)
                if not entrada:
                    self.anota("Format de sitemap desconegut", url)
                    return
                quantitat = 0
                for event, node in nodes:
                    if event != "end" or node.tag.split("}")[-1] != entrada:
                        continue
                    quantitat += 1
                    loc = node.findtext("{*}loc", "").strip()
                    if not loc.startswith(DOMINI + "/") or "?" in loc or "#" in loc:
                        self.anota("URL fora del domini o no canònica", f"{url} → {loc}")
                    elif entrada == "sitemap":
                        self.sitemap(loc)
                    elif loc in self.urls:
                        self.anota("URL duplicada als sitemaps", loc, avis=True)
                    else:
                        self.urls.add(loc)
                        if loc in PORTADES.values():
                            self.variants([(n.get("hreflang"), n.get("href"))
                                           for n in node.findall("{*}link") if n.get("rel") == "alternate"],
                                          f"{url} → {loc}")
                    node.clear()
                if not quantitat:
                    self.anota("Sitemap buit", url)
        except (OSError, ET.ParseError, ValueError, StopIteration) as error:
            self.anota("No es pot llegir el sitemap", f"{url} ({error})")

    def pagina(self, fitxer):
        ruta = fitxer.relative_to(self.arrel).as_posix()
        url = DOMINI + "/" + (ruta.removesuffix("index.html") if fitxer.name == "index.html" else ruta)
        al_mapa = url in self.urls
        self.urls.discard(url)
        portada = url in PORTADES.values()
        p = Pagina()
        try:
            # Només una pàgina en memòria. Evitem analitzar els milers de nodes
            # dels mapes i gràfics quan tot el JSON-LD ja és al cap.
            html = fitxer.read_bytes()
            # La regeneració pot haver truncat el fitxer just abans de llegir-lo.
            if not html and time.time() - fitxer.stat().st_mtime < 1:
                time.sleep(0.05)
                html = fitxer.read_bytes()
            if not html:
                raise ValueError("fitxer buit")
            fi = html.find(b"</head>")
            if not portada and fi >= 0 and b"ld+json" not in html[fi:].lower():
                html = html[:fi + len(b"</head>")]
            p.feed(html.decode("utf-8"))
            p.close()
        except (OSError, ValueError) as error:
            self.anota("No es pot llegir l’HTML", f"{url} ({error})")
            return
        self.comptes["HTML"] += 1
        if portada:
            lang = "ca" if url == PORTADES["ca"] else "es"
            altra = PORTADES["es" if lang == "ca" else "ca"]
            if p.idioma != lang:
                self.anota("Idioma del document incorrecte", url)
            self.variants(p.variants, url)
            if not any(urljoin(url, href) == altra for href in p.enllacos):
                self.anota("Falta l’enllaç a l’altra portada", url)
            if b"quienvoto.es" in html.lower():
                self.anota("Referència al domini d’un altre projecte", url)

        for script in p.scripts:
            try:
                if not isinstance(json.loads(script), (dict, list)):
                    raise ValueError("cal un objecte o una llista")
                self.comptes["JSON-LD"] += 1
            except ValueError as error:
                self.anota("JSON-LD no vàlid", f"{url} ({error})")
        if p.noindex or p.redireccio:
            self.comptes["Exclusions"] += 1
            if al_mapa or portada:
                self.anota("URL amb noindex o redirecció al sitemap", url)
            return
        self.comptes["Indexables"] += 1
        if not al_mapa and not portada:
            self.anota("Pàgina indexable fora del sitemap", url, avis=True)
        if self.robots.mtime() and not self.robots.can_fetch("Googlebot", url):
            self.anota("Rastreig bloquejat a robots.txt", url)
        for camp, valors, limit in (("Títol", p.titols, 60), ("Descripció", p.descripcions, 160)):
            if len(valors) != 1 or not valors[0].strip():
                self.anota(f"{camp} absent, sense contingut o amb més d’una etiqueta", url)
            elif len(valors[0].strip()) > limit:
                self.anota(f"{camp} de més de {limit} caràcters", url, avis=True)
        if p.canoniques != [url]:
            self.anota("Canònica absent, duplicada o diferent de la URL", url)
        if not p.scripts and (portada or ruta.startswith("observatori/")):
            self.anota("Falta el JSON-LD", url, avis=not portada)

    def executa(self):
        try:
            self.robots.parse((self.arrel / "robots.txt").read_text(encoding="utf-8").splitlines())
            for url in MAPES:
                if url not in (self.robots.site_maps() or []):
                    self.anota("Sitemap no anunciat a robots.txt", url, avis=True)
        except (OSError, ValueError) as error:
            self.anota("No es pot llegir robots.txt", str(error))
        for url in MAPES:
            self.sitemap(url)
        total_urls = len(self.urls)
        for url in PORTADES.values():
            if url not in self.urls:
                self.anota("Falta una portada al sitemap", url)
        for directori, dirs, noms in os.walk(self.arrel):
            dirs.sort()
            if Path(directori) == self.arrel and "assets" in dirs:
                dirs.remove("assets")  # cercador.html és un fragment, no una pàgina
            for nom in sorted(noms):
                if nom.endswith(".html"):
                    self.pagina(Path(directori) / nom)
        for url in sorted(self.urls):
            self.anota("URL del sitemap sense HTML", url)

        print(f"{len(self.mapes)} sitemaps · {total_urls} URL · {self.comptes['HTML']} HTML · "
              f"{self.comptes['Indexables']} indexables · {self.comptes['Exclusions']} exclusions · "
              f"{self.comptes['JSON-LD']} blocs JSON-LD vàlids")
        errors = sum(n for (nivell, _), n in self.problemes.items() if nivell == "Error")
        for clau, n in sorted(self.problemes.items()):
            print(f"{clau[0]} · {n} × {clau[1]}")
            for exemple in self.exemples[clau]:
                print("  " + exemple)
        print(f"{errors} errors · {sum(self.problemes.values()) - errors} avisos")
        return int(errors > 0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("arrel", nargs="?", type=Path, default=Path(__file__).resolve().parents[1] / "web/public")
    raise SystemExit(Auditoria(parser.parse_args().arrel).executa())
