# Desplegament de quivoto.cat

## 1. Lloc públic

| Recurs | URL |
|---|---|
| Portada en català | [quivoto.cat](https://quivoto.cat/) |
| Portada en castellà | [quivoto.cat/es/](https://quivoto.cat/es/) |
| Observatori municipal en català | [quivoto.cat/observatori/](https://quivoto.cat/observatori/) |
| Premsa | [Català](https://quivoto.cat/premsa.html) · [Castellà](https://quivoto.cat/es/prensa.html) |
| Dades i fonts | [quivoto.cat/observatori/dades/](https://quivoto.cat/observatori/dades/) |

El domini canònic és `https://quivoto.cat`. Tots dos idiomes comparteixen
arrel web, recursos i API. Les portades es referencien amb `hreflang="ca"`
i `hreflang="es"`. La variant `x-default` apunta a la catalana. Els enllaços
de la portada castellana a l’Observatori indiquen que el contingut és en català.

## 2. Entorn de producció

La instal·lació documentada el 26 d’agost de 2026 es va fer a Plesk, amb
Apache i PHP 8.3 FPM. Aquestes són les rutes de referència per a aquest entorn.

| Element | Valor |
|---|---|
| Servidor | `server.estic.online` |
| Subscripció | `quivoto.cat` |
| Arrel web | `/var/www/vhosts/quivoto.cat/httpdocs` |
| Base de subscripcions | `/var/www/vhosts/quivoto.cat/private/data/quivoto.sqlite` |
| Titular i contacte | Damos en el Blanco, S.L. · `hola@quivoto.cat` |

El web serveix HTML estàtic. Les altes i baixes necessiten PHP amb
`pdo_sqlite` i permisos d’escriptura al directori privat. El procés de
generació s’executa a la màquina de treball.

Per a una instal·lació nova, parteix de `web/public/api/config.example.php`
i configura al servidor el fitxer `api/config.php` amb la ruta privada de la
base, una sal pròpia de l’entorn, els orígens autoritzats i, si escau, el
correu d’avís. Les dues portades comparteixen l’origen `https://quivoto.cat`.
Conserva el fitxer de configuració de producció durant els desplegaments.

## 3. Generar el web

Des de l’arrel del projecte, amb les dependències instal·lades i les dades
municipals carregades, executa les ordres següents en aquest ordre.

```bash
corepack pnpm test
corepack pnpm typecheck
corepack pnpm --filter @quivoto/pipeline start publica tots
python3 tools/build_landing.py
python3 tools/verifica_fitxes.py web/public
python3 tools/verifica_seo.py web/public
```

`publica tots` regenera el directori `web/public/observatori/`, els índexs
de cerca, els fitxers compartits del cercador, `llms.txt` i `llms-full.txt`.
Espera que el procés acabi abans de llegir el resultat. Les portades es
generen després perquè incorporen el cercador i els recomptes de la publicació.

Quan canviï la capçalera de la portada, executa també
`python3 tools/portada_social.py` després de `build_landing.py`. Aquest pas
utilitza Playwright i Chromium per generar les imatges de xarxes dels dos idiomes.

## 4. Preparar els estils compartits

`tools/optimitza_estils.py` recorre els HTML de l’Observatori i crea una
còpia separada. Fes servir un directori nou fora de `web/public/`. La primera
passada amb `--dry-run` calcula les mides sense escriure pàgines.

```bash
STAGING="$(mktemp -d)"
python3 tools/optimitza_estils.py web/public/observatori "$STAGING" --dry-run
python3 tools/optimitza_estils.py web/public/observatori "$STAGING"
```

El programa conserva les rutes dels HTML dins de `$STAGING/observatori/`.
Si el `head` conté un únic bloc `<style>` sense atributs d’almenys 10.000
bytes i es pot moure, el substitueix per un enllaç a
`/observatori/estils/<sha256>.css`. Les pàgines amb estils idèntics comparteixen
el mateix fitxer. Els blocs amb referències com `url(...)`, inclosos els
patrons SVG `url(#…)`, queden incrustats. Els atributs `style`, els scripts
i la resta del document es conserven.

**La còpia és parcial.** Només inclou HTML de l’Observatori i els CSS que
s’han extret. Els sitemaps, els JSON, els CSV, les imatges i els altres
recursos es publiquen des de `web/public/`.

## 5. Validar la publicació local

Amb `python3 tools/verifica_fitxes.py web/public` es revisen els 947 municipis,
els apartats de l’índex, les descàrregues, els colors i la suma de regidories
de cada ple. Afegint `--anterior /ruta/a/la/copia/web` també es detecten apartats
absents i reduccions del nombre de files per indicador. Aquest darrer control
permet actualitzar valors i anys. Per a canvis de disseny amb les mateixes
fonts, compara també el contingut dels indicadors amb la còpia prèvia.

`python3 tools/verifica_seo.py web/public` utilitza Python estàndard i
treballa sense xarxa. Necessita l’arrel completa, amb `robots.txt`, les dues
portades, els sitemaps i les pàgines de l’Observatori. Si es preparen tots
els recursos en una altra arrel, també es pot passar aquella ruta. L’staging
parcial del pas 4 no conté prou fitxers per a aquesta comprovació.

El resum indica quants HTML i URL ha llegit, les pàgines indexables,
les exclusions i els blocs JSON-LD vàlids. Comprova les canòniques, els
títols, les descripcions, les variants de les portades, el rastreig permès
i la correspondència entre sitemaps i fitxers. Retorna codi 1 si troba
errors. Els avisos, com els títols massa llargs o les pàgines indexables
que falten al sitemap, es poden revisar per separat.

La verificació comprova la sintaxi JSON dels blocs de dades estructurades.
La validació dels tipus de schema.org, la càrrega dels estils i el comportament
real del servidor es revisen per separat.

Amb el servidor local en marxa, executa `python3 tools/comprova_interaccio.py`.
Requereix Playwright i Chromium. Per comprovar producció, passa
`https://quivoto.cat` com a argument. La prova simula la resposta d’alta al
navegador i bloqueja les peticions a tercers. No desa cap correu.

## 6. Publicar els fitxers

Si has fet l’optimització del pas 4, combina les dues fonts en aquest ordre.

1. Publica els recursos de `web/public/` que necessiten les pàgines noves,
   inclosos `assets/`, els índexs de cerca, els JSON i les imatges. Exclou
   `api/config.php` i reserva els HTML de `observatori/` per al pas 3.
2. Puja `$STAGING/observatori/estils/` a `httpdocs/observatori/estils/`.
   Conserva els CSS anteriors mentre hi pugui haver HTML antic en memòria cau.
3. Puja els HTML de `$STAGING/observatori/` a `httpdocs/observatori/`,
   mantenint els subdirectoris. Publica les portades i pàgines auxiliars
   de `web/public/`, inclosa la carpeta `es/`.
4. Publica els XML de l’Observatori abans de l’índex que els referencia.
   Inclou també `sitemap.xml`, `robots.txt`, `llms.txt` i `llms-full.txt` de l’arrel.

Sense optimització, els HTML de l’Observatori provenen directament de
`web/public/observatori/`. Evita `rsync --delete` sobre una còpia parcial,
ja que esborraria recursos que pertanyen a l’altra font. Una sincronització
posterior de tot `web/public/` sobreescriuria les pàgines optimitzades.
Mantén fora de l’arrel web les bases de dades, les còpies de seguretat i
les exportacions de subscriptors.

## 7. Comprovacions després de publicar

```bash
curl -fsSI https://quivoto.cat/
curl -fsSI https://quivoto.cat/es/
curl -sSI http://quivoto.cat/ | grep -i '^location:'
curl -sSI https://www.quivoto.cat/ | grep -i '^location:'
curl -fsSI https://quivoto.cat/assets/fonts.css
curl -fsSI https://quivoto.cat/observatori/cerca.json
curl -fsSI https://quivoto.cat/observatori/dades/m/badalona.json
curl -fsS https://quivoto.cat/observatori/m/sabadell/ | grep -o '<meta name="robots"[^>]*>'
```

- Comprova que HTTP i `www` redirigeixen al domini canònic i que les dues
  portades obren l’idioma corresponent.
- Prova la cerca, el canvi de municipi i any, l’enllaç compartit i les
  pestanyes temàtiques d’una fitxa. Verifica una pantalla estreta i una d’escriptori.
- En una pàgina optimitzada, comprova que l’enllaç a `observatori/estils/`
  respon amb HTTP 200 i tipus `text/css`. Revisa també els colors i els patrons
  del mapa i la consola del navegador per detectar bloquejos de la política
  de seguretat de continguts.
- Per provar altes i baixes, utilitza una adreça de prova pròpia. La resposta
  a una alta correcta és JSON amb JavaScript i una redirecció a
  `/gracies.html` o `/es/gracies.html` amb l’enviament HTML directe.

## 8. Còpies i recuperació

La instal·lació original documenta una còpia diària de SQLite amb
`/usr/local/bin/quivoto-copia.sh` i retenció de 30 dies. Comprova l’última
còpia disponible abans d’intervenir en la base. Les adreces dels subscriptors
i la configuració privada es mantenen al servidor.

En una reversió del web, restaura els HTML i els recursos de la mateixa
versió, inclosos els fulls CSS identificats pel hash. Mantén les dades de
subscripció independents de la reversió.

## 9. Sitemaps

`web/public/robots.txt` anuncia dos punts d’entrada.

- [Sitemap principal](https://quivoto.cat/sitemap.xml). El genera
  `tools/build_landing.py` amb vuit URL, corresponents a portada, privadesa,
  avís legal i premsa en cada idioma. Les parelles porten les variants
  `ca`, `es` i `x-default`.
- [Índex de l’Observatori](https://quivoto.cat/observatori/sitemap.xml).
  El genera `packages/pipeline/src/publish/publish.ts`. Agrupa els fitxers
  de seccions, ens, municipis, candidatures i persones. Un grup buit s’omet
  i un grup amb més de 45.000 adreces es divideix en diversos XML.

El generador de l’Observatori desa les empremtes de contingut a
`web/private/data/sitemap-empremtes.json`. En una publicació posterior les
utilitza per calcular `lastmod`. Conserva aquest fitxer privat quan canviïs
la màquina de generació. El sitemap principal utilitza la data de generació.

```bash
curl -fsS https://quivoto.cat/robots.txt | grep '^Sitemap:'
curl -fsS https://quivoto.cat/sitemap.xml | grep -c '<loc>'
curl -fsS https://quivoto.cat/observatori/sitemap.xml | grep -o '<loc>[^<]*'
curl -fsS https://quivoto.cat/observatori/sitemap-seccions.xml | grep -c '/prova/'
```

La darrera ordre ha de donar zero coincidències. En aquest cas `grep`
retorna codi 1. A Search Console i Bing Webmaster Tools, utilitza el sitemap
principal i l’índex de l’Observatori.

## 10. Fitxers per a la consulta automatitzada

`publish.ts` i `llms.ts` generen [llms.txt](https://quivoto.cat/llms.txt)
i [llms-full.txt](https://quivoto.cat/llms-full.txt) a l’arrel. El primer
resumeix el projecte i les fonts. El segon afegeix el directori de municipis,
comarques, ens i partits. El `.htaccess` configura UTF-8 per als fitxers de
text i Markdown.

## 11. L’Observatori als cercadors

`packages/pipeline/src/publish/config.ts` activa la indexació per defecte.
`QUIVOTO_NOINDEX=1` genera una versió de proves amb `noindex,nofollow`.
Per tornar a generar la versió pública, treu la variable de l’entorn i
executa de nou la publicació completa. Revisa les etiquetes resultants.

Les proves de la brúixola i els conjunts de preguntes en revisió tenen
`noindex` propi. Les redireccions d’alcaldia de persones amb fitxa de regidor
apunten a la fitxa canònica. Les pàgines de gràcies i les d’error queden
fora del sitemap principal. `robots.txt` exclou aquestes pàgines i `/api/`
del rastreig, i permet llegir l’Observatori.

`seo.ts` i `seo-ld.ts` construeixen les metadades i les dades estructurades.
La publicació utilitza identificadors estables per relacionar municipis,
ajuntaments, persones, partits i organitzacions. Per revisar canvis de
plantilla, comprova una fitxa municipal, una de persona, una d’ens i la
pàgina de dades al [validador de schema.org](https://validator.schema.org/)
i a la [prova de resultats enriquits](https://search.google.com/test/rich-results).
