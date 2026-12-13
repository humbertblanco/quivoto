# quivoto.cat · Auditoria del 12 de desembre de 2026

## Què trobava el lector

Una persona que arriba a través d'un cercador pot aterrar directament en una fitxa d'electe o d'ajuntament. Allà ha de poder reconèixer on és, entendre qui governa i trobar les fonts sense haver de passar per la portada.

| Problema observat | Canvi aplicat | Com comprovar-lo |
|---|---|---|
| Portada llarga, amb crides repetides i un recompte antic de proves | Una pregunta d'entrada, cerca i tres accessos directes. Una sola alta. La cobertura de la prova surt de les dades generades. | Cercar un municipi, un nom i un partit amb municipi. Comprovar el recompte a l'Observatori. |
| Costava trobar les dades de cada municipi | Resum, fitxa sencera a continuació i índex amb cercador i dreceres. | Obrir [Badalona](https://quivoto.cat/observatori/m/badalona/), saltar a Diners, tornar enrere i imprimir. |
| Es podia confondre guanyar les eleccions amb tenir l'alcaldia | La [cronologia](https://quivoto.cat/?municipi=badalona&any=1979#historia) representa la llista més votada i les regidories. L'historial d'alcaldies és independent. | El 1979 mostra 12 de 27 regidories per al PSUC. El 2023 en mostra 18 per al PP. |
| El mapa i les llistes requerien molta lectura abans de poder-los fer servir | El mapa permet triar l'indicador. La llista dels 947 agrupa els filtres i plega els totals. | Comprovar noms llargs, sigles, filtres i enllaços des del mòbil. |
| Una consulta amb dos conceptes perdia resultats | La cerca admet nom o candidatura amb municipi i distingeix errors de càrrega de l'absència de coincidències. | Cercar «PSC Badalona» i «Martí Girona». Navegar amb fletxes i Retorn. |
| La portada castellana assenyalava un altre domini | URL canònica de cada idioma al domini propi, variants recíproques i imatges de xarxes diferenciades. | Revisar [la portada castellana](https://quivoto.cat/es/) i [el sitemap principal](https://quivoto.cat/sitemap.xml). |
| Els mateixos estils es repetien en milers de fitxes | 17.548 documents comparteixen 21 fulls CSS amb nom derivat del contingut. | Verificar l'existència dels fulls abans de publicar els HTML i la resposta HTTP després. |

## Què s'ha mesurat

Comparació de l'anterior web públic amb la versió preparada. Mateix Chromium, tipografies carregades i moviment reduït. Alçada del document inicial en píxels CSS, amb la fitxa en la vista per defecte.

| Pàgina i amplada | Abans | Després |
|---|---:|---:|
| Portada, 1.366 px | 5.985 | 2.783 |
| Badalona, 1.380 px | 37.940 | 3.726 |
| Badalona, 390 px | 55.957 | 5.663 |

La portada en català passa de 60.899 a 39.955 bytes HTML. La fitxa de Badalona passa de 606.805 a 497.832 bytes HTML i carrega un full compartit a la primera visita. L'extracció estalvia 1.588.779.051 bytes en el conjunt estàtic de l'Observatori abans de la compressió HTTP. La millora de temps de càrrega dels visitants s'ha de mesurar amb dades de camp.

## Controls i límits

- La generació cobreix 947 municipis, 9.094 regidors, 2.626 candidatures i 30 conjunts de preguntes de prova. La brúixola encara és una demostració. Cal conservar l'avís de revisió i els enllaços a les actes.
- La cronologia ofereix dotze eleccions del 1979 al 2023. Si falta un resultat, indica que no hi ha dades. Cada any compartit apunta a la mateixa canònica, sense multiplicar les pàgines indexables.
- El contingut es genera en HTML. La fitxa completa i els enllaços a les seccions funcionen sense JavaScript.
- 7 XML de sitemap, 18.812 HTML, 17.545 URL indexables, 1.267 exclusions i 48.295 blocs JSON-LD amb sintaxi vàlida. Quatre títols superen el llindar editorial de 60 caràcters. Conservem el nom de les candidatures per identificar-les bé.
- La comprovació de formularis simula la resposta de l'API. No prova el lliurament de correus. La revisió de navegació cobreix una mostra de pàgines i amplades en Chromium. Queda pendent contrastar-la amb lectors de pantalla reals i Safari a iOS.

## Revisió del 13 de desembre

Les mides de la taula corresponen a la primera publicació. La segona incorpora la [comparació electoral de dos municipis](https://quivoto.cat/?municipi=badalona&amb=barcelona&any=2023#historia). Cada segment representa una regidoria i cada fila té el seu propi total. Amb el control d’any es poden comparar plens de mides diferents. L’enllaç compartit conserva tots dos municipis, l’any i l’estat del detall del primer ple.

La capçalera municipal reuneix l’alcaldia i les dades del seu grup. Quan es coneix la composició del ple, el recompte enllaça amb les candidatures. Al mòbil es pot canviar de tema des de la barra superior. La [fitxa completa](https://quivoto.cat/observatori/m/badalona/#tema-tot) inclou cerca per apartats, descàrregues i una opció per desplegar tots els detalls.

La comparació amb la còpia anterior al redisseny manté els 232.655 indicadors dels 947 municipis, amb els mateixos valors, anys i fonts. Hi ha 26.940 apartats a l’índex i 11.307 plens amb repartiment. La font permet identificar totes les candidatures en 2.517 casos. En els altres 8.790, les regidories de la resta del ple s’agrupen per família política. La paleta és compartida amb l’Observatori. Les llistes locals sense color conegut es representen en gris.

### Lectura contínua als 947 municipis

En la primera revisió calia triar un tema per veure la majoria d’apartats. Ara, sota el resum, es poden llegir seguits. La cerca redueix la llista de l’índex i manté intacta la pàgina. Les dreceres per a mòbil i els enllaços antics com `#tema-diners` porten a la secció corresponent. Les notes metodològiques es poden desplegar quan calgui.

La [comparació amb els veïns de Barcelona](https://quivoto.cat/observatori/m/barcelona/#veins) reuneix el deute per habitant, l’IBI mitjà i la participació a les municipals del 2023. El deute correspon a l’últim exercici liquidat. L’IBI mostra l’any quan la font el facilita. Hi ha 946 comparacions de veïns. Llívia no comparteix límit amb cap altre municipi dels 947. La comparació amb municipis de mida similar té un apartat propi.

`tools/verifica_fitxes.py` comprova els 27.886 apartats, els 232.655 indicadors i els 11.307 plens. També comprova que cap de les 26.006 taules quedi dins un desplegable tancat. Abans d’aquest canvi n’hi havia 13.077 de plegades.

### Gràfics i comparacions a les fitxes

La capçalera permet veure la composició del ple i el llindar de majoria abans de consultar el detall de cada partit. Hi ha 931 hemicicles de capçalera i 3.785 gràfics d’evolució. El resum mostra el primer valor i l’any al costat de la sèrie. Cada traç té la seva escala. Un exercici sense dades deixa un buit. Quan la font no permet interpretar l’evolució, es manté la xifra.

- A [Elecció a elecció](https://quivoto.cat/observatori/m/barcelona/#historia) cada barra representa el ple complet d’aquell any. S’hi llegeixen la llista més votada, les seves regidories i el repartiment. Les dades de cada candidatura es mantenen a sota.
- A [Els comptes](https://quivoto.cat/observatori/m/barcelona/#comptes) les dues barres de cada indicador tenen un origen comú. La diferència entre dos percentatges s’expressa en punts. A [Ingressos i despeses](https://quivoto.cat/observatori/m/barcelona/#diners) el pes d’una partida es calcula sobre les partides de la mateixa font i exercici. Es conserva a part la sèrie de despesa de l’AOC.
- A [Municipis veïns](https://quivoto.cat/observatori/m/barcelona/#veins) una ratlla marca la xifra del municipi consultat. Els botons de capçalera ordenen els veïns i deixen els valors absents al final. Al mòbil es pot cercar un apartat en qualsevol moment des del menú superior.

`tools/verifica_fitxes.py` contrasta les 11.307 barres electorals amb les regidories de la primera llista i el total de cada ple al JSON. Les 26.953 taules, incloses les 947 noves taules històriques, es publiquen obertes. Es conserven els 232.655 indicadors originals.

**Diferències entre fonts.** A Cabanes, Esterri de Cardós, Sant Esteve de la Sarga, Sudanell i Tiurana falta el repartiment del 2023 a la sèrie històrica. La fila enllaça amb el ple detallat. A [la Floresta](https://quivoto.cat/observatori/m/floresta/#ple), el desglossament per candidatures només suma quatre regidories. L’històric, el [repartiment electoral publicat per 3Cat](https://www.3cat.cat/3catinfo/eleccions-municipals-28m-2023/la-floresta/09251809200/) i els cinc membres de la [corporació municipal](https://www.floresta.cat/ajuntament/organs-de-govern) permeten contrastar el total. La fitxa mostra cinc escons, separa el recompte parcial de paritat i evita deduir el partit de l’alcaldia a partir d’una llista incompleta. Els valors originals de les descàrregues no s’han modificat. Queda pendent conciliar les fonts en la ingesta.

## Fins a les municipals

1. **Mesurar l'entrada des dels cercadors.** Quan hi hagi accés a Search Console, comparar clics, impressions i CTR durant 28 dies amb els 28 anteriors. Separar marca, noms d'electes, «alcalde de + municipi», «resultats municipals + municipi» i «eleccions municipals 2027». Revisar per separat la portada, les fitxes i la guia. Una URL indexable no garanteix que Google l'hagi indexada.
2. **Revisar el calendari i les dades.** Quan es publiqui el decret, actualitzar la [guia](https://quivoto.cat/observatori/municipals/) a partir de la font oficial. Mantenir separades la data de generació i la data efectiva de cada dada. Incorporar les candidatures i programes de 2027 quan se'n pugui acreditar la procedència.
3. **Provar la comprensió.** Demanar a persones que no coneguin el projecte que trobin qui governa, quina llista va obtenir més vots i quin és el deute per habitant. Anotar en quins passos s'encallen i si identifiquen l'any de cada xifra.

Les ordres de regeneració, proves, publicació i recuperació són a [DESPLEGAMENT.md](DESPLEGAMENT.md).
