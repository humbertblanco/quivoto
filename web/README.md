# quivoto · web

[quivoto.cat](https://quivoto.cat/) publica l’Observatori municipal de Catalunya,
amb dades dels 947 municipis, i una prova de la brúixola electoral. La portada
permet cercar municipis i persones, recórrer els resultats des del 1979 i
demanar un avís per correu.

La [portada en castellà](https://quivoto.cat/es/) és al mateix domini. També
tenen versió en castellà la premsa, la privadesa, l’avís legal i les pàgines
de confirmació i error. Les dues portades enllacen al mateix
[Observatori en català](https://quivoto.cat/observatori/).

## On fer els canvis

| Fitxer o directori | Què genera o controla |
|---|---|
| `tools/build_landing.py` | Portades, pàgines auxiliars en tots dos idiomes i `web/public/sitemap.xml` |
| `tools/vila.svg` i `tools/icons_lib.py` | Il·lustració de la plaça, icones i mascota |
| `tools/portada_social.py` | Imatges de xarxes `assets/portada-ca.png` i `assets/portada-es.png` |
| `packages/pipeline/src/publish/` | Plantilles i dades de l’Observatori, cerca compartida, sitemaps i fitxers `llms*.txt` |
| `web/public/assets/styles.css` i `fonts.css` | Disseny de les portades i pàgines auxiliars, Gabarito i Nunito Sans locals |
| `web/public/assets/historia.js` | Evolució del ple per municipi i any, amb enllaç compartible |
| `web/public/assets/temes.js` i `temes.css` | Navegació per temes a les fitxes municipals |
| `web/public/assets/app.js` i `web/public/api/` | Formularis d’avís, altes i baixes |

L’arrel pública és `web/public/`. Els HTML de les portades es versionen.
L’Observatori es genera a `web/public/observatori/` i queda fora de Git.
Els fitxers `assets/cercador.html`, `cercador.js` i `cercador.css` els escriu
el pipeline a partir de `cercador.ts` i `estil.ts`.

## Regenerar i provar

Executa les ordres des de l’arrel del repositori. Si només has modificat
la portada i ja tens les dades locals, n’hi ha prou amb el primer pas.

```bash
python3 tools/build_landing.py
php -S 127.0.0.1:8788 -t web/public
```

Obre [la portada catalana](http://127.0.0.1:8788/) i
[la castellana](http://127.0.0.1:8788/es/). Si canvia la il·lustració, el
titular o l’estil de la capçalera, regenera també les captures de 1200 × 630
amb `python3 tools/portada_social.py`. Cal Playwright amb Chromium. La variable
`QUIVOTO_CHROME` permet indicar el camí de l’executable.

Per provar el web complet cal haver generat l’Observatori amb la base
municipal carregada. Les portades consumeixen `observatori/xifres.json`,
els índexs de cerca i `observatori/dades/m/<municipi>.json`. Executa primer
el pipeline i després el generador de les portades perquè les xifres i el
cercador coincideixin.

```bash
corepack pnpm --filter @quivoto/pipeline start publica tots
python3 tools/build_landing.py
python3 tools/verifica_seo.py web/public
```

La comprovació SEO llegeix tota l’arrel publicada en disc. Per preparar
una còpia amb fulls CSS compartits, consulta el
[procediment de desplegament](../docs/DESPLEGAMENT.md#4-preparar-els-estils-compartits).
La sortida d’`optimitza_estils.py` només conté els HTML de l’Observatori i
els fulls extrets.

## Formularis i privadesa

- `api/subscribe.php` tramita l’alta amb consentiment, idioma i municipi opcional.
  Amb JavaScript torna JSON. Sense JavaScript redirigeix a `/gracies.html`
  o a `/es/gracies.html` quan l’alta és correcta.
- `api/baixa.php?t=…` marca la baixa i substitueix el correu de la fila.
  El límit d’altes utilitza un hash diari de l’adreça IP.
- La configuració de cada entorn és a `api/config.php`. La base SQLite queda
  fora de l’arrel pública, per defecte a `web/private/data/quivoto.sqlite`.
  La configuració, la base i les exportacions amb correus han de romandre privades.
- `php tools/exporta_subscriptors.php [ruta/base.sqlite]` escriu les altes
  actives en CSV a la sortida estàndard.
- La política de privadesa i l’avís legal identifiquen Damos en el Blanco,
  S.L. La política descriu l’ús de Google Analytics i l’allotjament.
  Els textos de les dues llengües es mantenen a `tools/build_landing.py`.
