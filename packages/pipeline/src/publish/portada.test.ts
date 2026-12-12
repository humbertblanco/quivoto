import { describe, expect, it } from "vitest";
import { DESCRIPCIO_MAXIMA, TITOL_MAXIM } from "./seo";
import { anellsDe, camiCompacte, mapaQuiMana, renderPortada, type ComptesPortada } from "./portada";
import type { PortadaMostra } from "./portada-mostra";
import { ensDeProva } from "./ens-prova-enllacos";
import { RADIOGRAFIA_CSS } from "./estil";
import { MASCOTA_CSS } from "./mascota";

/**
 * La portada és la pàgina que més s'ha trencat sense que ningú ho notés: es
 * generava dues vegades i guanyava la que no es mantenia. El que es comprova
 * aquí és que ensenyi dades i no descripcions, que cada bloc porti on diu, i
 * que sense la base de dades quedi una portada d'enllaços i no un forat.
 */

function comptes(canvis: Partial<ComptesPortada> = {}): ComptesPortada {
  return {
    municipis: 947,
    comarques: 43,
    candidatures: 2626,
    fitxersDades: 1897,
    conjuntsPreguntes: 23,
    amb: 36,
    partits: 15,
    trajectoria: 284,
    exemple: { slug: "esplugues-de-llobregat", nom: "Esplugues de Llobregat" },
    provaDestacada: { slug: "esplugues-de-llobregat", nom: "Esplugues de Llobregat" },
    ...canvis,
  };
}

const MARQUES = [
  ["erc", "ERC", "#ffb232", 330, 2909],
  ["junts", "Junts", "#00c3b2", 329, 2701],
  ["psc", "PSC", "#d00c3c", 125, 1512],
  ["cup", "CUP", "#d8d000", 22, 190],
  ["comuns", "Comuns", "#662483", 6, 95],
  ["pp", "PP", "#234b90", 3, 74],
  ["pdecat", "PDeCAT", "#7f9ac9", 9, 88],
  ["fic", "FIC", "#5a9e5a", 4, 30],
  ["te", "Tots per l'Empordà", "#3f8f8f", 3, 20],
  ["idselva", "Independents de la Selva", "#8a7f4a", 2, 14],
  ["aliancacat", "Aliança Catalana", "#1d3f6e", 1, 9],
  ["cda", "CDA", "#a05a2c", 1, 6],
  ["vox", "Vox", "#00c118", 0, 12],
  ["cs", "Ciutadans", "#ff5824", 0, 3],
  ["podem", "Podem", "#6b2b73", 0, 2],
] as const;

/** Slug, nom, habitants, alcaldia, sigles, marca, fitxa i retrat: Barcelona en té, la resta no. */
const CIUTATS = [
  ["barcelona", "Barcelona", 1_702_000, "Jaume Collboni Cuadrado", "PSC-CP", "psc", "regidor/jaume-collboni-cuadrado/", "/observatori/fotos/160/1.webp"],
  ["l-hospitalet-de-llobregat", "L'Hospitalet de Llobregat", 283_000, "David Quirós", "PSC-CP", "psc", null, null],
  ["terrassa", "Terrassa", 226_000, "Jordi Ballart", "TxT", null, "regidor/jordi-ballart/", null],
  ["badalona", "Badalona", 226_000, "Xavier García Albiol", "PP", "pp", "regidor/xavier-garcia-albiol/", null],
  ["sabadell", "Sabadell", 219_000, "Marta Farrés", "PSC-CP", "psc", "regidor/marta-farres/", null],
  ["lleida", "Lleida", 143_000, "Fèlix Larrosa", "PSC-CP", "psc", "regidor/felix-larrosa/", null],
  ["tarragona", "Tarragona", 141_000, "Rubén Viñuales", "PSC-CP", "psc", "regidor/ruben-vinuales/", null],
  ["mataro", "Mataró", 131_000, "David Bote", "PSC-CP", "psc", "regidor/david-bote/", null],
] as const;

const COMARQUES = [
  ["barcelones", "Barcelonès", 5, 2_390_000, "psc", "PSC", 4],
  ["valles-occidental", "Vallès Occidental", 23, 950_000, "psc", "PSC", 9],
  ["baix-llobregat", "Baix Llobregat", 30, 840_000, "psc", "PSC", 15],
  ["maresme", "Maresme", 30, 470_000, "junts", "Junts", 11],
  ["valles-oriental", "Vallès Oriental", 39, 430_000, "erc", "ERC", 14],
  ["tarragones", "Tarragonès", 22, 270_000, "erc", "ERC", 8],
] as const;

function mostra(canvis: Partial<PortadaMostra> = {}): PortadaMostra {
  return {
    partits: MARQUES.map(([id, sigles, color, alcaldies, regidories]) => ({
      id, sigles, nom: `Nom ${sigles}`, color, alcaldies, regidories, habitants: alcaldies * 100_000,
    })),
    municipis: CIUTATS.map(([slug, nom, habitants, alcalde, sigles, brandId, adreca, foto]) => ({
      slug,
      nom,
      habitants,
      alcaldia: { nom: alcalde, sigles, brandId, adreca, foto },
    })),
    quiMana: [
      ...CIUTATS.map(([slug, , , , , brandId]) => ({ slug, brandId: brandId ?? "local" })),
      { slug: "girona", brandId: "local" },
      { slug: "olot", brandId: "junts" },
      { slug: "salt", brandId: "erc" },
      { slug: "poble-que-no-existeix", brandId: null },
    ],
    comarques: COMARQUES.map(([slug, nom, municipis, habitants, brandId, sigles, alcaldies]) => ({
      slug,
      nom,
      municipis,
      habitants,
      forcaMes: { brandId, sigles, alcaldies },
    })),
    preguntes: Array.from({ length: 23 }, (_, i) => ({
      slug: i === 0 ? "esplugues-de-llobregat" : `poble-${i}`,
      nom: i === 0 ? "Esplugues de Llobregat" : `Poble ${i}`,
      jugable: i < 3,
    })),
    comparacions: [
      { titol: "Dos veïns del Baix Llobregat", slugs: ["esplugues-de-llobregat", "sant-just-desvern"], noms: ["Esplugues de Llobregat", "Sant Just Desvern"] },
      { titol: "Tres capitals de província", slugs: ["girona", "lleida", "tarragona"], noms: ["Girona", "Lleida", "Tarragona"] },
      { titol: "Dues ciutats gironines de mida semblant", slugs: ["olot", "salt"], noms: ["Olot", "Salt"] },
    ],
    amb: { municipis: 36, habitants: 3_390_000 },
    comptes: { municipis: 947, comarques: 43, alcaldiesAmbMarca: 835, alcaldiesLocals: 97, senseIdentificar: 15 },
    ...canvis,
  };
}

/** El cos de la pàgina, sense la capçalera, el cercador ni el peu. */
const cos = (html: string): string => html.slice(html.indexOf('<main id="contingut">'), html.indexOf('<footer class="peu">'));

describe("renderPortada amb la mostra", () => {
  const html = renderPortada(comptes(), "30 d'agost del 2026", mostra());
  const main = cos(html);

  it("es diu Observatori municipal i el recompte va a l'entrada, no al titular", () => {
    expect(html).toContain("<h1>Observatori municipal</h1>");
    expect(html).toContain("<b>947 municipis</b>");
  });

  it("ja no té targetes que descriguin pàgines", () => {
    expect(html).not.toContain('class="reixa"');
    expect(html).not.toContain("La fitxa d'un poble");
    expect(html).not.toContain("el ple amb nom i cognoms");
    // Les etiquetes de les targetes («una per municipi», «demostració») ja no hi són;
    // el peu porta la seva pròpia «.marca», que és el nom de la casa.
    expect(main).not.toContain('class="marca');
  });

  it("posa els blocs en l'ordre decidit, i cada títol és l'enllaç a la seva pàgina", () => {
    const titols = [...main.matchAll(/<h2><a href="([^"]+)">([^<]+)<\/a><\/h2>/g)].map((m) => [m[1], m[2]]);
    expect(titols).toEqual([
      ["els947.html", "Alcaldies de les ciutats més poblades"],
      ["comparador/", "Compara municipis"],
      ["preguntes/", "Què hauries votat al ple?"],
      ["partit/", "Els partits als ajuntaments"],
      ["c/", "Les comarques més poblades"],
    ]);
  });

  /**
   * El botó no va dins de cap enllaç —no seria HTML vàlid i el clic canviaria
   * de pàgina— i neix amagat: el guió del cercador és qui l'ensenya i el
   * connecta. Sense JavaScript, al costat hi ha la llista dels 947.
   */
  it("porta el botó que obre el cercador, amagat fins que hi ha guió, i l'enllaç als 947 al costat", () => {
    expect(html).toContain('<button type="button" class="obre-cerca" data-obre-cerca hidden>');
    expect(html).toContain("Cerca municipis i persones");
    const crida = main.slice(main.indexOf('<p class="cerca-poble">'), main.indexOf("</p>", main.indexOf('<p class="cerca-poble">')));
    // El botó va sol, i l'enllaç ve després: cap dels dos no conté l'altre.
    expect(crida.indexOf("<a href")).toBeGreaterThan(crida.indexOf("</button>"));
    expect(crida).toContain('<a href="els947.html">');
    expect(html).toContain('querySelectorAll("[data-obre-cerca]")');
  });

  it("ensenya les vuit ciutats amb la cara de qui hi mana: el poble, la persona i les sigles, enllaçats", () => {
    const llista = main.slice(main.indexOf('<ol class="grans">'), main.indexOf("</ol>"));
    expect(llista.match(/<li>/g)).toHaveLength(8);
    // Barcelona: el poble a la seva fitxa, l'alcalde a la seva pàgina, les sigles a la del partit.
    expect(llista).toContain('<a class="poble" href="m/barcelona/">Barcelona</a>');
    expect(llista).toContain('<a href="m/barcelona/regidor/jaume-collboni-cuadrado/">Jaume Collboni Cuadrado</a>');
    expect(llista).toContain('href="./partit/psc/"');
    expect(llista).toContain("1.702.000 habitants");
    // L'Hospitalet: sense fitxa el nom porta a l'apartat d'alcaldies del municipi.
    expect(llista).toContain('<a href="m/l-hospitalet-de-llobregat/#alcaldies">David Quirós</a>');
    // Terrassa: llista local, la pastilla grisa i sense enllaç enlloc.
    expect(llista).toContain('<b class="sigla" style="--c:#8b8b8b;--t:');
    expect(main).toContain('<a href="els947.html">Consulta els altres 939 municipis</a>');
  });

  /**
   * La cara és la de `cara.ts`, la mateixa de la fitxa: retrat quan n'hi ha i
   * inicials sobre el color de la força quan no, i **sempre de la mateixa
   * mida**, que és el que fa que les vuit capses tornin a ser iguals. És
   * decorativa: `alt=""`, fora de l'enllaç, i el nom és el que hi porta.
   */
  it("posa una cara a cada capsa, de la mateixa mida tingui retrat o no", () => {
    const llista = main.slice(main.indexOf('<ol class="grans">'), main.indexOf("</ol>"));
    // Una cara per capsa: el retrat de Barcelona i set cercles d'inicials.
    expect(llista.match(/class="cara-alcaldia/g)).toHaveLength(8);
    expect(llista.match(/--mida:40px/g)).toHaveLength(8);
    expect(llista).toContain(
      '<img class="cara-alcaldia petita" style="--mida:40px;" src="/observatori/fotos/160/1.webp" alt="" width="40" height="40" loading="lazy">',
    );
    expect(llista.match(/<img /g)).toHaveLength(1);
    // Les inicials del PSC del color del PSC, les del PP del color del PP.
    expect(llista).toMatch(/class="cara-alcaldia inicials petita" style="--mida:40px;--c:#d00c3c;--t:[^"]+" aria-hidden="true">DQ</);
    expect(llista).toMatch(/style="--mida:40px;--c:#234b90;--t:[^"]+" aria-hidden="true">XG</);
    // Terrassa és local: les inicials sobre el mateix gris que la pastilla.
    expect(llista).toMatch(/style="--mida:40px;--c:#8b8b8b;--t:[^"]+" aria-hidden="true">JB</);
    // La cara no enllaça: va abans del nom, fora de l'<a>.
    expect(llista).toMatch(/aria-hidden="true">DQ<\/span><span class="qui"><a href="m\/l-hospitalet-de-llobregat\/#alcaldies">/);
    expect(llista).not.toContain('<a href="m/barcelona/regidor/jaume-collboni-cuadrado/"><img');
  });

  it("una ciutat sense alcaldia identificada té la capsa igual: un interrogant al cercle gris", () => {
    const sense = cos(
      renderPortada(comptes(), "avui", mostra({ municipis: [{ slug: "x", nom: "Poble X", habitants: 10, alcaldia: null }] })),
    );
    const llista = sense.slice(sense.indexOf('<ol class="grans">'), sense.indexOf("</ol>"));
    expect(llista).toMatch(/class="cara-alcaldia inicials petita" style="--mida:40px;--c:#8b8b8b;--t:[^"]+" aria-hidden="true">\?</);
    expect(llista).toContain('<span class="qui">sense alcaldia identificada</span>');
  });

  it("posa la navegació en xifres entre el mapa i les ciutats", () => {
    expect(main.indexOf('<figure id="mana">')).toBeLessThan(main.indexOf('<nav class="xifres"'));
    const nav = main.slice(main.indexOf('<nav class="xifres"'), main.indexOf("</nav>", main.indexOf('<nav class="xifres"')));
    expect(main.indexOf('<nav class="xifres"')).toBeLessThan(main.indexOf('<section class="bloc" id="grans">'));
    expect([...nav.matchAll(/<li><a class="navega" href="([^"]+)"><b>([^<]+)<\/b> ([^<]+)<\/a>/g)].map((m) => [m[1], m[2], m[3]])).toEqual([
      ["els947.html", "947", "municipis"],
      ["c/", "43", "comarques"],
      ["partit/", "15", "partits"],
      ["ranquings/", expect.stringMatching(/^\d+$/), "rànquings"],
      ["preguntes/", "23", "municipis amb preguntes"],
    ]);
    expect(main).toContain('href="ranquings/"');
  });

  it("dibuixa el mapa dels 947 pintat per força, enllaçat al mapa gran i amb el filtre al costat", () => {
    expect(main).toContain('<a class="minimapa-enllac" href="mapa/"');
    const svg = main.slice(main.indexOf('<svg class="minimapa"'), main.indexOf("</svg>", main.indexOf('<svg class="minimapa"')) + 6);
    expect(svg).toContain('viewBox="0 0 800 800"');
    // Un camí per força, no un per municipi.
    expect(svg).toContain('<path fill="#d00c3c" d="M');
    expect(svg).toContain('<path fill="#ffb232" d="M');
    expect(svg).toContain('<path class="local" d="M');
    expect(svg).toContain('<path class="cap" d="M');
    expect(svg).toContain('<path class="contorn" d="M');
    expect(svg).toContain('<pattern id="pm-ratlles"');
    expect(svg.match(/<path /g)!.length).toBeLessThan(12);
  });

  it("cada taca del mapa petit diu la força i quantes alcaldies pinta, amb l'etiqueta comuna i el títol per a qui no té script", () => {
    const svg = main.slice(main.indexOf('<svg class="minimapa"'), main.indexOf("</svg>", main.indexOf('<svg class="minimapa"')) + 6);
    // Cinc del PSC: les sis ciutats de la mostra menys l'Hospitalet, que la geometria no té; el recompte és el de la taca.
    expect(svg).toContain('data-forca="psc" data-valor="PSC · 5 alcaldies" data-extres="Alcaldies vinculades a llistes del 2023¦125‖Regidories del 2023¦1.512‖Població governada¦12.500.000 habitants"');
    expect(svg).toContain('data-forca="erc" data-valor="ERC · 1 alcaldia"');
    expect(svg).toContain('<title>ERC · 1 alcaldia · Alcaldies vinculades a llistes del 2023: 330 · Regidories del 2023: 2.909 · Població governada: 33.000.000 habitants</title>');
    expect(svg).toContain('data-forca="local" data-valor="Llistes locals o sense marca · 2 alcaldies">');
    expect(svg).toMatch(/data-forca="cap" data-valor="Sense identificar · \d+ municipis">/);
    // El contorn no és cap força i no diu res.
    expect(svg).toMatch(/<path class="contorn" d="M[^"]+"\/>/);
    // L'enllaç no porta cap rètol nadiu: seria el segon.
    expect(main).toContain('<a class="minimapa-enllac" href="mapa/"><svg class="minimapa"');
  });

  it("la llegenda accessible per teclat compta les alcaldies del mapa i manté les dades dels partits al focus", () => {
    const bloc = main.slice(main.indexOf('<figure id="mana">'), main.indexOf("</figure>"));
    expect(bloc).toMatch(/<details>\s*<summary>Llegenda · 10 alcaldies identificades<\/summary>/);
    const llegenda = bloc.split('<ul aria-label="Alcaldies del mapa per força política">')[1]!;
    expect(llegenda).toContain('style="--color:#d00c3c"');
    expect(llegenda).toMatch(/<a href="partit\/psc\/" data-valor="PSC · 5 alcaldies" data-extres="[^"]+" title="[^"]+">PSC<\/a><b>5<\/b>/);
    expect(llegenda).toContain('Llistes locals o sense marca<b>2</b>');
    expect(llegenda).toContain('Sense identificar<b>937</b>');
    expect(llegenda).not.toContain('href="partit/local/"');
    expect(llegenda).not.toContain('href="partit/cap/"');
    expect(llegenda).not.toContain('href="partit/vox/"');
  });

  it("porta el script de l'etiqueta una sola vegada, abans de tancar el cos", () => {
    expect(html.split('<script id="grafics-etiqueta">')).toHaveLength(2);
    expect(html.indexOf('<script id="grafics-etiqueta">')).toBeLessThan(html.indexOf("</body>"));
    expect(html).toContain(".etiqueta-grafic{position:fixed");
  });

  it("filtra cada color pel recompte real del mapa, inclosos els locals i els municipis sense dades", () => {
    const filtre = main.slice(main.indexOf('<select id="filtre-alcaldies"'), main.indexOf("</select>"));
    expect(filtre).toContain('hidden>');
    expect(filtre).toContain('<option value="">Totes les alcaldies</option>');
    expect(filtre).toContain('<option value="erc">ERC (1)</option>');
    expect(filtre).toContain('<option value="psc">PSC (5)</option>');
    expect(filtre).not.toContain('value="vox"');
    expect(filtre).toContain('<option value="local">Llistes locals o sense marca (2)</option>');
    expect(filtre).toMatch(/<option value="cap">Sense identificar \(\d+\)<\/option>/);
    for (const [, id] of main.matchAll(/data-forca="([^"]+)"/g)) expect(filtre).toContain(`value="${id}"`);
    expect(main).toContain('href="mapa/">Mapa d’alcaldies</a>');
  });

  it("el mapa petit pesa menys de 60 kB", () => {
    const svg = mapaQuiMana(mostra());
    expect(Buffer.byteLength(svg, "utf8")).toBeLessThan(60_000);
    expect(Buffer.byteLength(svg, "utf8")).toBeGreaterThan(30_000);
  });

  it("enllaça cada partit i mostra les seves alcaldies, regidories i habitants en columnes ordenables", () => {
    const taula = main.slice(main.indexOf('<table class="marques"'), main.indexOf("</table>"));
    expect(taula.match(/<th scope="row">/g)).toHaveLength(15);
    expect(taula.match(/<td data-xifra=/g)).toHaveLength(45);
    expect(taula).toContain('<a href="partit/erc/" title="Nom ERC a tot Catalunya">ERC</a>');
    expect([...taula.matchAll(/data-ordre="([^"]+)"/g)].map((m) => m[1])).toEqual(["Alcaldies", "Regidories", "Habitants"]);
    for (const p of mostra().partits) {
      const fila = taula.split(`href="partit/${p.id}/"`)[1]!.split("</tr>")[0]!;
      expect([...fila.matchAll(/data-xifra="(\d+)"/g)].map((m) => Number(m[1]))).toEqual([p.alcaldies, p.regidories, p.habitants]);
    }
    expect(taula).toContain('data-xifra="33000000">33.000.000');
    expect(taula).toContain('data-xifra="0">0<span aria-hidden="true" class="barra-ob"><i style="--valor:0.000%"');
    expect(main).toContain('El mapa agrupa les alcaldies per sigles.');
  });

  it("manté una escala per columna i cap barra artificial quan tots els valors són zero", () => {
    const partit = { ...mostra().partits[0]!, alcaldies: 0, habitants: 0 };
    const pagina = cos(renderPortada(comptes(), "avui", mostra({ partits: [partit] })));
    expect(pagina).not.toMatch(/--valor:(Infinity|NaN)/);
    expect(pagina.match(/--valor:0.000%/g)).toHaveLength(2);
    expect(pagina.match(/--valor:100.000%/g)).toHaveLength(1);
  });

  it("posa sis comarques amb la força que hi mana més, i l'enllaç a totes", () => {
    const inici = main.indexOf('<table class="comarques-taula">');
    const taula = main.slice(inici, main.indexOf("</table>", inici));
    expect(taula.match(/<tr><th scope="row">/g)).toHaveLength(6);
    expect(taula).toContain('<a href="c/barcelones/">Barcelonès</a>');
    expect(taula).toContain('<span class="quants">5 municipis</span>');
    expect(taula.match(/class="quants"/g)).toHaveLength(6);
    expect(taula).toContain("<td>2.390.000</td>");
    expect(taula).toContain('href="./partit/psc/"');
    expect(taula).toContain('<span class="sec">4 de 5</span>');
    expect(main).toContain('<a href="c/">Totes les 43 comarques</a>');
  });

  it("separa les proves disponibles dels esborranys en dues llistes natives", () => {
    const preguntes = main.slice(main.indexOf('id="preguntes"'), main.indexOf('</section>', main.indexOf('id="preguntes"')));
    const [proves, esborranys] = [...preguntes.matchAll(/<details>([\s\S]*?)<\/details>/g)].map((m) => m[1]!);
    expect(proves).toContain('<summary>Tria un municipi per respondre (3)</summary>');
    expect(proves?.match(/<li>/g)).toHaveLength(3);
    expect(proves).toContain('<a class="xip" href="preguntes/esplugues-de-llobregat/prova/">Esplugues de Llobregat</a>');
    expect(esborranys).toContain('<summary>Consulta els esborranys (20)</summary>');
    expect(esborranys?.match(/<li>/g)).toHaveLength(20);
    expect(esborranys).toContain('<a class="xip" href="preguntes/poble-5/">Poble 5</a>');
    expect(esborranys).not.toContain('/prova/');
  });

  it("si només hi ha esborranys, no convida a respondre", () => {
    const preguntes = [{ slug: "olot", nom: "Olot", jugable: false }];
    const pagina = cos(renderPortada(comptes(), "avui", mostra({ preguntes })));
    expect(pagina).toContain('<summary>Consulta els esborranys (1)</summary>');
    expect(pagina).not.toContain("Tria un municipi per respondre");
    expect(pagina).not.toContain("Compara les teves respostes");
  });

  it("posa les tres comparacions amb què arrenca el comparador", () => {
    expect(main).toContain('<a href="comparador/?m=esplugues-de-llobregat,sant-just-desvern">');
    expect(main).toContain('<a href="comparador/?m=girona,lleida,tarragona"><b>Girona · Lleida · Tarragona</b><span>Tres capitals de província</span></a>');
    expect(main).toContain('<a href="comparador/?m=olot,salt">');
  });

  it("l'AMB i la trajectòria són una línia cadascuna, no una targeta", () => {
    expect(main).toContain('<a href="amb/">Àrea Metropolitana de Barcelona</a> <span>36 municipis · 3,4 M habitants</span>');
    expect(main).toContain('<a href="trajectoria/">Trajectòries polítiques</a> <span>284 persones');
  });

  it("la descàrrega és una sola línia al final, sense xifres", () => {
    expect(main.match(/href="dades\/"/g)).toHaveLength(1);
    expect(main).toContain('<a href="dades/">Descarrega les dades en CSV i JSON</a><a href="dades/#fonts">Consulta les fonts</a>');
    expect(main).not.toContain("1.897");
    expect(main).not.toContain("fitxers");
    expect(main.indexOf('href="dades/"')).toBeGreaterThan(main.indexOf("<h2>Dades obertes</h2>"));
  });

  it("no enllaça el que no s'ha publicat", () => {
    // Els comptes i la mostra surten de la mateixa lectura: sense preguntes, cap dels dos no en té.
    const sense = cos(renderPortada(comptes({ trajectoria: null, conjuntsPreguntes: 0 }), "avui", mostra({ amb: null, preguntes: [] })));
    expect(sense).not.toContain('href="amb/"');
    expect(sense).not.toContain('href="trajectoria/"');
    expect(sense).not.toContain('href="preguntes/"');
    expect(sense).not.toContain('class="bloc linies"');
  });

  it("enllaça les tipografies i la capçalera des de l'arrel de l'Observatori", () => {
    expect(html).toContain('href="../assets/fonts.css"');
    expect(html.indexOf("fonts.css")).toBeLessThan(html.indexOf("<style>"));
    expect(html).toContain('<span class="ara" aria-current="page">Observatori</span>');
    expect(html).toContain('<dialog class="cercador"');
    expect(html).toContain('<footer class="peu">');
  });

  it("escapa el que ve de fora", () => {
    const dolent = renderPortada(
      comptes(),
      "avui",
      mostra({
        municipis: [
          {
            slug: "x",
            nom: 'Un <b>poble</b> "rar"',
            habitants: 1,
            alcaldia: { nom: "A <i>B</i>", sigles: "<X>", brandId: null, adreca: null, foto: '/fotos/"rara".webp' },
          },
        ],
      }),
    );
    expect(dolent).toContain("Un &lt;b&gt;poble&lt;/b&gt; &quot;rar&quot;");
    expect(dolent).toContain("A &lt;i&gt;B&lt;/i&gt;");
    expect(dolent).toContain("&lt;X&gt;");
    expect(dolent).not.toContain("<i>B</i>");
    expect(dolent).toContain('src="/fotos/&quot;rara&quot;.webp"');
  });
});

describe("renderPortada sense la mostra", () => {
  const html = renderPortada(comptes(), "avui");
  const main = cos(html);

  /** La llista d'enllaços a les seccions, sense les xifres de la capçalera. */
  const seccions = (html: string): string => html.slice(html.indexOf('<ul class="seccions">'), html.indexOf("</ul>", html.indexOf('<ul class="seccions">')));

  it("queda una portada d'enllaços: cap targeta, cap bloc de dades", () => {
    expect(main).toContain('<ul class="seccions">');
    expect(main).not.toContain('class="reixa"');
    expect(main).not.toContain('<ol class="grans">');
    expect(main).not.toContain('<svg class="minimapa"');
    expect(main).not.toContain('<table class="marques"');
    expect(main).not.toContain('id="filtre-alcaldies"');
    expect(main).toContain('<svg class="catalunya"');
    expect([...seccions(main).matchAll(/<li><a class="navega" href="([^"]+)">/g)].map((m) => m[1])).toEqual([
      "els947.html",
      "mapa/",
      "ranquings/",
      "partit/",
      "c/",
      "preguntes/",
      "comparador/",
      "amb/",
      "trajectoria/",
    ]);
  });

  it("continua portant el botó del cercador, les xifres de la capçalera i la línia de la descàrrega", () => {
    expect(main).toContain("data-obre-cerca hidden");
    // Les xifres només necessiten els recomptes, i `portada-ara.ts` els té.
    expect(main).toContain('<nav class="xifres"');
    expect(main).toContain('<li><a class="navega" href="partit/"><b>15</b> partits</a></li>');
    expect(main.match(/href="dades\/"/g)).toHaveLength(1);
  });

  it("no enllaça el que no s'ha publicat", () => {
    const sense = cos(renderPortada(comptes({ trajectoria: null, amb: null, conjuntsPreguntes: 0 }), "avui"));
    expect([...seccions(sense).matchAll(/<li><a class="navega" href="([^"]+)">/g)].map((m) => m[1])).toEqual([
      "els947.html",
      "mapa/",
      "ranquings/",
      "partit/",
      "c/",
      "comparador/",
    ]);
    // Sense preguntes, la xifra de preguntes tampoc no surt a la capçalera.
    expect(sense).not.toContain("municipis amb preguntes");
  });
});

describe("la geometria compactada", () => {
  it("llegeix els camins de la geometria: M absoluta, l/h/v relatives i Z", () => {
    expect(anellsDe("M10 20l4 0v6h-4Z")).toEqual([
      [
        [10, 20],
        [14, 20],
        [14, 26],
        [10, 26],
      ],
    ]);
    // Dos anells: un enclavament.
    expect(anellsDe("M0 0h10v10h-10zM2 2h2v2h-2z")).toHaveLength(2);
  });

  it("escala, arrodoneix i treu els punts que cauen l'un sobre l'altre", () => {
    // A la meitat, (10,20)→(5,10), (11,20)→(6,10)? no: 5.5 arrodoneix a 6; (14,20)→(7,10).
    expect(camiCompacte("M10 20l1 0l3 0v6h-4Z", 0.5)).toBe("M5 10h1h1v3h-2z");
    // Un anell que en arrodonir es queda amb menys de tres punts no és res.
    expect(camiCompacte("M0 0h1v1h-1z", 0.25)).toBe("");
    // El punt final repetit del primer no es torna a escriure.
    expect(camiCompacte("M0 0h10v10h-10l0 -10z", 1)).toBe("M0 0h10v10h-10z");
  });
});

describe("el cap SEO de la portada", () => {
  const titolDe = (html: string): string => /<title>([^<]*)<\/title>/.exec(html)![1]!;
  const descripcioDe = (html: string): string => /<meta name="description" content="([^"]*)"/.exec(html)![1]!;
  const jsonLdDe = (html: string): Record<string, unknown>[] =>
    [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));
  const filDe = (html: string): { name: string; item: string }[] =>
    (jsonLdDe(html).find((o) => o["@type"] === "BreadcrumbList")!.itemListElement as { name: string; item: string }[]);

  const html = renderPortada(comptes(), "avui", mostra());

  it("es titula amb els 947 i porta la marca, i la descripció diu les xifres de la pàgina", () => {
    expect(titolDe(html)).toBe("Observatori municipal: 947 municipis de Catalunya · quivoto");
    expect(descripcioDe(html)).toContain("947 municipis de Catalunya");
    expect(descripcioDe(html)).toContain("43 comarques, 15 partits, ");
    expect(html).toContain('<link rel="canonical" href="https://quivoto.cat/observatori/">');
    expect(html).toContain('<meta property="og:title" content="Observatori municipal: 947 municipis de Catalunya · quivoto">');
    expect(html).not.toContain("Observatori de quivoto</title>");
  });

  it("és l'arrel: porta el WebSite, l'Organization i el fil d'Ariadna de dos esglaons", () => {
    const tipus = jsonLdDe(html).map((o) => o["@type"]);
    expect(tipus).toEqual(["WebSite", "Organization", "BreadcrumbList"]);
    expect(filDe(html).map((i) => i.name)).toEqual(["quivoto", "Observatori municipal"]);
    const lloc = jsonLdDe(html)[0]!;
    expect(lloc.url).toBe("https://quivoto.cat/observatori/");
    expect(lloc.publisher).toEqual({ "@id": "https://quivoto.cat/#organitzacio" });
  });

  it("anuncia l'acció de cerca amb ?q=, que és el que el guió del cercador llegeix", () => {
    const lloc = jsonLdDe(html)[0]!;
    expect(lloc.potentialAction).toEqual({
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: "https://quivoto.cat/observatori/?q={cerca}" },
      "query-input": "required name=cerca",
    });
  });

  it("el títol i la descripció caben on el cercador els talla, i la descripció no s'ha hagut de retallar", () => {
    expect(titolDe(html).length).toBeLessThanOrEqual(TITOL_MAXIM);
    expect(descripcioDe(html).length).toBeLessThanOrEqual(DESCRIPCIO_MAXIMA);
    expect(descripcioDe(html).length).toBeGreaterThanOrEqual(70);
    expect(descripcioDe(html)).not.toMatch(/…$/);
  });

  it("té un sol <h1>", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });
});

describe("la portada enllaça les diputacions i els consells", () => {
  const ens = [ensDeProva(), ensDeProva({ slug: "anoia", nom: "Consell Comarcal de l'Anoia" }), ensDeProva({ tipus: "diputacio" })];
  const main = (html: string): string => html.slice(html.indexOf("<main"), html.indexOf("</main>"));

  it("sense ens, la portada queda exactament com era", () => {
    expect(renderPortada(comptes(), "avui", mostra(), undefined)).toBe(renderPortada(comptes(), "avui", mostra()));
    expect(main(renderPortada(comptes(), "avui", mostra(), []))).not.toContain('href="ens/"');
  });

  it("amb ens, una línia al costat de la de l'AMB, amb els recomptes", () => {
    const html = main(renderPortada(comptes(), "avui", mostra(), ens));
    expect(html).toContain('<a href="ens/">Diputacions i consells comarcals</a> <span>1 diputació · 2 consells comarcals</span>');
    expect(html.indexOf('href="ens/"')).toBeGreaterThan(html.indexOf('href="amb/"'));
  });

  it("i a la portada sense base de dades, entre les seccions", () => {
    const html = main(renderPortada(comptes(), "avui", undefined, ens));
    expect(html).toContain('<li><a class="navega" href="ens/">Diputacions i consells comarcals</a></li>');
  });
});

/**
 * La marca de la casa (vegeu «les pastilles» a estil.ts): la navegació és text
 * subratllat, sense vora de pastilla ni fletxa al final, i cap etiqueta va en
 * majúscules espaiades.
 */
describe("la portada segueix la marca", () => {
  const ambMostra = renderPortada(comptes(), "avui", mostra());
  const senseMostra = renderPortada(comptes(), "avui");
  /** El full propi de la portada: el de la pàgina sense el compartit (estil.ts) ni el de la mascota. */
  const estil = (html: string): string => {
    const tot = html.slice(html.lastIndexOf("<style>") + 7, html.indexOf("</style>", html.lastIndexOf("<style>")));
    return tot.replace(RADIOGRAFIA_CSS, "").replace(MASCOTA_CSS, "");
  };
  /** El cos de totes les regles d'aquest full que comencen pel selector donat. */
  const regles = (css: string, sel: string): string =>
    (css.match(new RegExp(`(^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\{[^}]*\\}`, "gm")) ?? []).join("\n");

  it("cap enllaç porta la fletxa «→», ni escrita ni pintada amb CSS", () => {
    for (const html of [ambMostra, senseMostra]) {
      expect(cos(html)).not.toContain("→");
      expect(estil(html)).not.toMatch(/content:"[^"]*→/);
    }
  });

  it("cap etiqueta en majúscules espaiades al full de la portada", () => {
    for (const html of [ambMostra, senseMostra]) expect(estil(html)).not.toContain("text-transform:uppercase");
  });

  it("les xifres i les seccions són «.navega», i el seu CSS ja no hi dibuixa cap pastilla", () => {
    const css = estil(ambMostra);
    for (const sel of [".xifres a", ".seccions a", ".marques a", ".xip"]) expect(regles(css, sel), sel).not.toContain("var(--r-max)");
    expect(senseMostra).toContain('<li><a class="navega" href="mapa/">El mapa</a></li>');
  });

  it("subratlla els títols enllaçats i els noms dels partits, sense capses a cada enllaç", () => {
    const css = estil(ambMostra);
    expect(regles(css, ".bloc h2 a")).toContain("text-decoration:underline");
    expect(css).toMatch(/\.marques a\{[^}]*text-decoration:underline/);
    expect(cos(ambMostra)).not.toContain('class="xip jugable"');
  });
});
