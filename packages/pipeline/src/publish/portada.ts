import { RADIOGRAFIA_CSS } from "./estil";
import { SITE } from "./config";
import { ARREL_OBSERVATORI, capSeo, filAriadna, FITXER_OG, imatgeOg, llocWeb, ORGANITZACIO } from "./seo";
import { accioDeCerca } from "./seo-ld";
import { MASCOTA_CSS, catalunya } from "./mascota";
import { capcalera, tipografia } from "./capcalera";
import { cara } from "./cara";
import { cercador } from "./cercador";
import { geometria } from "./mapa";
import { atributsEtiqueta, GRAFICS_JS, textEtiqueta, type DadaEtiqueta } from "./grafics";
import { peu } from "./peu";
import { METRIQUES } from "./ranquings";
import { sigla } from "./sigla";
import type { MostraMunicipi, PortadaMostra } from "./portada-mostra";
import type { DadesEns } from "./ens-tipus";

/**
 * La publicació completa inclou les dades i el mapa de les alcaldies.
 * Durant una ingesta, portada-ara.ts només té recomptes i enllaços.
 */

const escape = (t: string): string =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const xifra = (n: number): string => n.toLocaleString("ca-ES");
/** «3,4 M» a partir del milió; per sota, la xifra sencera. */
const milions = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(".", ",")} M` : xifra(n));
const plural = (n: number, un: string, molts: string): string => (n === 1 ? un : molts);

export type ComptesPortada = {
  municipis: number;
  comarques: number;
  candidatures: number;
  fitxersDades: number;
  conjuntsPreguntes: number;
  /** Municipis de l'Àrea Metropolitana, o null si encara no s'ha ingerit. */
  amb: number | null;
  /** Marques amb pàgina pròpia a `partit/`. */
  partits: number;
  /**
   * Persones de la pàgina «Trajectòries polítiques», o null si no s'ha
   * pogut generar: llavors no hi ha pàgina i no s'hi enllaça.
   */
  trajectoria: number | null;
  /** El municipi de la fitxa d'exemple: el que té les preguntes més sòlides. */
  exemple: { slug: string; nom: string } | null;
  /** El que té demostració de preguntes, per enllaçar-la des de la portada. */
  provaDestacada: { slug: string; nom: string } | null;
};

// ------------------------------------------------------------------ el mapa

/** Les unitats del llenç del mapa petit: la meitat de les 1.600 de la geometria. */
const FACTOR_MINIMAPA = 0.5;
const LLENC_MINIMAPA = 800;

type Punt = readonly [number, number];

/**
 * Els anells d'un camí de la nostra geometria, en coordenades absolutes.
 *
 * Com `capsaCami()` a `mapa.ts`, només entén el que escriu
 * «geo_repara_icgc.py»: M i L absolutes, m, l, h i v relatives i Z. Cada M
 * obre un anell —els 44 municipis amb enclavaments o illes en tenen més d'un.
 */
export function anellsDe(d: string): Punt[][] {
  const anells: Punt[][] = [];
  let actual: Punt[] = [];
  let x = 0;
  let y = 0;
  const tanca = (): void => {
    if (actual.length > 0) anells.push(actual);
    actual = [];
  };
  for (const tros of d.match(/[MmLlHhVvZz][^MmLlHhVvZz]*/g) ?? []) {
    const ordre = tros[0]!;
    const n = (tros.slice(1).match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (ordre === "M" || ordre === "m") tanca();
    if (ordre === "M" || ordre === "L") {
      for (let i = 0; i + 1 < n.length; i += 2) actual.push([(x = n[i]!), (y = n[i + 1]!)]);
    } else if (ordre === "m" || ordre === "l") {
      for (let i = 0; i + 1 < n.length; i += 2) actual.push([(x += n[i]!), (y += n[i + 1]!)]);
    } else if (ordre === "H") for (const v of n) actual.push([(x = v), y]);
    else if (ordre === "h") for (const v of n) actual.push([(x += v), y]);
    else if (ordre === "V") for (const v of n) actual.push([x, (y = v)]);
    else if (ordre === "v") for (const v of n) actual.push([x, (y += v)]);
    else if (ordre === "Z" || ordre === "z") tanca();
  }
  tanca();
  return anells;
}

/**
 * El mateix camí, escalat i escrit curt: enters, «h» i «v» quan es pot, sense
 * espais sobrers i sense els punts que en arrodonir cauen sobre l'anterior.
 * Un anell que es queda amb menys de tres punts no és res i no s'escriu.
 */
export function camiCompacte(d: string, factor = FACTOR_MINIMAPA): string {
  let sortida = "";
  for (const anell of anellsDe(d)) {
    const punts: Punt[] = [];
    for (const [x, y] of anell) {
      const p: Punt = [Math.round(x * factor), Math.round(y * factor)];
      const u = punts[punts.length - 1];
      if (!u || u[0] !== p[0] || u[1] !== p[1]) punts.push(p);
    }
    const primer = punts[0];
    const ultim = punts[punts.length - 1];
    if (primer && ultim && punts.length > 1 && primer[0] === ultim[0] && primer[1] === ultim[1]) punts.pop();
    if (punts.length < 3) continue;
    let [px, py] = punts[0]!;
    sortida += `M${px} ${py}`;
    for (let i = 1; i < punts.length; i++) {
      const [x, y] = punts[i]!;
      const dx = x - px;
      const dy = y - py;
      sortida += dy === 0 ? `h${dx}` : dx === 0 ? `v${dy}` : `l${dx} ${dy}`;
      px = x;
      py = y;
    }
    sortida += "z";
  }
  return sortida;
}

/** La geometria compactada, un cop per procés: la portada es genera una vegada. */
let compacta: { contorn: string; municipis: ReadonlyMap<string, string> } | null = null;
function geometriaCompacta(): NonNullable<typeof compacta> {
  if (!compacta) {
    compacta = {
      contorn: geometria.contorn ? camiCompacte(geometria.contorn) : "",
      municipis: new Map(Object.entries(geometria.municipis).map(([slug, d]) => [slug, camiCompacte(d)])),
    };
  }
  return compacta;
}

/** El gris de «no sabem de quina marca és», el mateix que fa servir `sigla()`. */
const GRIS_LOCAL = "#8b8b8b";

/**
 * El filtre i les etiquetes compten els mateixos municipis que es pinten.
 * El mapa agrupa les sigles de l'alcaldia actual. La taula de partits, en
 * canvi, només atribueix l'alcaldia quan lliga amb una candidatura del 2023.
 */
function grupsMapa(mostra: PortadaMostra) {
  const partits = new Map(mostra.partits.map((p) => [p.id, p]));
  const marcaDe = new Map(mostra.quiMana.map((q) => [q.slug, q.brandId]));
  const grups = new Map<string, string[]>();
  for (const [slug, cami] of geometriaCompacta().municipis) {
    const marca = marcaDe.get(slug);
    const grup = marca && partits.has(marca) ? marca : marca === "local" ? "local" : "cap";
    if (!grups.has(grup)) grups.set(grup, []);
    grups.get(grup)!.push(cami);
  }
  return [...grups].map(([id, camins]) => {
    const partit = partits.get(id);
    const nom = partit?.sigles ?? (id === "local" ? "Llistes locals o sense marca" : "Sense identificar");
    const n = camins.length;
    const unitat = id === "cap" ? plural(n, "municipi", "municipis") : plural(n, "alcaldia", "alcaldies");
    const dada: DadaEtiqueta = {
      valor: `${nom} · ${xifra(n)} ${unitat}`,
      extres: partit ? [
        { etq: "Alcaldies vinculades a llistes del 2023", valor: xifra(partit.alcaldies) },
        { etq: "Regidories del 2023", valor: xifra(partit.regidories) },
        { etq: "Població governada", valor: `${xifra(partit.habitants)} habitants` },
      ] : null,
    };
    return { id, color: partit?.color, n, nom, dada, d: camins.join("") };
  });
}

export function mapaQuiMana(mostra: PortadaMostra, grups = grupsMapa(mostra)): string {
  const geo = geometriaCompacta();
  const camins = grups
    .map(({ id, color, dada, d }) => {
      const fons = color ? `fill="${escape(color)}"` : `class="${escape(id)}"`;
      return `<path ${fons} d="${d}" data-forca="${escape(id)}"${atributsEtiqueta(dada)}><title>${escape(textEtiqueta(dada))}</title></path>`;
    })
    .join("\n  ");
  return `<svg class="minimapa" viewBox="0 0 ${LLENC_MINIMAPA} ${LLENC_MINIMAPA}" role="img"
  aria-label="Mapa de Catalunya amb cada municipi pintat del color de la força que hi té l'alcaldia">
  <defs><pattern id="pm-ratlles" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6" height="6" fill="var(--nd-fons)"/><rect width="2.8" height="6" fill="var(--nd-ratlla)"/>
  </pattern></defs>
  ${camins}
  ${geo.contorn ? `<path class="contorn" d="${geo.contorn}"/>` : ""}
</svg>`;
}

// ------------------------------------------------------------------ l'estil

const CSS = `
/* El mapa fa de capçalera. Amb la publicació ràpida hi ha la mascota al seu lloc. */
main#contingut{display:block;max-width:var(--ample)}
.ob-entrada{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:center;
  gap:var(--e4);padding:var(--e2) 0 var(--e4)}
.ob-entrada h1{font-size:clamp(3rem,7.3vw,5.75rem);font-weight:850;letter-spacing:-.026em;line-height:.98}
.ob-entrada .entrada{font-size:clamp(1.05rem,2vw,1.3rem);max-width:43ch;margin:var(--e3) 0 0;color:var(--ink)}
.ob-entrada .catalunya{justify-self:center}
.cerca-poble{display:flex;align-items:center;gap:8px var(--e3);flex-wrap:wrap;margin:var(--e3) 0 0}
.cerca-poble .obre-cerca{margin:0;gap:10px;background:var(--presec);color:#1E1B2E;box-shadow:var(--ombra);
  border-radius:var(--r-s);min-height:54px;font-size:1rem;padding:10px 20px}
.cerca-poble .obre-cerca:hover{background:var(--ink);color:var(--paper)}
.cerca-poble .obre-cerca[hidden]{display:none}
.cerca-poble .obre-cerca span{position:static;width:auto;height:auto;overflow:visible;clip:auto}
.cerca-poble a{font-weight:800;font-size:.95rem;display:inline-flex;align-items:center;min-height:44px}
@media (max-width:740px){
  .ob-entrada{grid-template-columns:minmax(0,1fr);gap:var(--e2);padding:var(--e2) 0 var(--e3)}
  .ob-entrada h1{font-size:clamp(2.4rem,12.5vw,4.2rem)}
  .ob-entrada .entrada,.cerca-poble{margin-top:var(--e2)}
  .ob-entrada>.catalunya{display:none}
  .cerca-poble .obre-cerca{font-size:.94rem;min-height:48px;padding-inline:14px}
}

#mana{margin:0;min-width:0;width:100%;max-width:440px;justify-self:center}
.minimapa-enllac{display:block;max-width:390px;margin:auto}
.minimapa{width:100%;height:auto;display:block;--nd-fons:#DDD9E6;--nd-ratlla:#7B7592}
@media (prefers-color-scheme:dark){.minimapa{--nd-fons:#2E2A3A;--nd-ratlla:#8A83A3}}
.minimapa path{stroke:var(--paper);stroke-width:.7;stroke-linejoin:round}
.minimapa .contorn{fill:none;stroke:var(--ink);stroke-width:2.5;pointer-events:none}
.minimapa .local{fill:${GRIS_LOCAL}}
.minimapa .cap{fill:url(#pm-ratlles)}
.minimapa .atenuat{fill:var(--vora);pointer-events:none}
#mana .tria-mapa{display:flex;align-items:center;justify-content:center;gap:6px var(--e2);margin-top:8px}
#mana summary{min-height:44px;padding:10px 0;cursor:pointer;text-align:center;font-size:.94rem;font-weight:800}
#mana :focus-visible{outline:3px solid var(--coral-text);outline-offset:3px}
#mana ul{margin:0;padding:0;list-style:none;font-size:.92rem;font-variant-numeric:tabular-nums}
#mana li{display:flex;align-items:center;gap:9px;border-top:1px solid var(--vora);min-height:40px}
#mana li b{margin-left:auto}
#mana li a{display:flex;align-items:center;flex:1;min-height:44px;font-weight:800;overflow-wrap:anywhere}
#mana li i{flex:none;width:14px;height:14px;background:var(--color);border:1px solid var(--ink)}
#mana li i.cap{background:repeating-linear-gradient(45deg,var(--paper) 0 3px,var(--ink-suau) 3px 5px)}
#mana .navega{flex:none;font-size:.93rem}
#mana select{min-width:0;max-width:100%;min-height:44px;border:1.5px solid var(--ink);border-radius:8px;
  padding:0 10px;font:700 .93rem var(--text);color:var(--ink);background:var(--paper-2);cursor:pointer}
@media (max-width:740px){.minimapa-enllac{max-width:270px}}
@media (max-width:1179px){#mana .tria-mapa{flex-direction:column;gap:0}}

/* La navegació mostra la cobertura de cada secció. */
.xifres{border-block:2px solid var(--ink)}
.xifres ul{list-style:none;padding:var(--e2) 0;margin:0;display:flex;gap:var(--e2) var(--e3);
  flex-wrap:wrap;justify-content:space-between}
.xifres a{flex-direction:column;align-items:flex-start;font-size:.95rem;text-decoration:none}
.xifres a:hover{text-decoration:underline}
.xifres b{font:900 clamp(1.8rem,3vw,2.4rem)/1.08 var(--display);letter-spacing:-.035em;font-variant-numeric:tabular-nums}
@media (max-width:680px){
  .xifres ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--e2) 6px}
  .xifres li:last-child:nth-child(5){grid-column:span 2}
  .xifres a{font-size:.86rem}
}

.bloc{padding:var(--e4) 0;border-top:1px solid var(--vora)}
.xifres + .bloc{border-top:0}
.bloc h2 a{color:inherit;text-decoration:underline;text-decoration-color:var(--coral);
  text-decoration-thickness:3px;text-underline-offset:5px}
.bloc h2 a:hover,.grans a:not(.sigla):hover,.comarques-taula th a:hover,.linia a:hover,.marques a:hover{color:var(--coral-text)}
.bloc h2{line-height:1.14}
.mes{margin:8px 0 0;font-weight:800;font-size:.93rem}
.mes a{display:inline-flex;align-items:center;min-height:44px}
@media (max-width:740px){.bloc{padding:var(--e3) 0}}

/* Cada ciutat i cada persona conserven el seu propi enllaç. */
.grans{list-style:none;margin:var(--e3) 0 0;padding:0;display:grid;gap:0 var(--e4);
  grid-template-columns:repeat(2,minmax(0,1fr))}
.grans li{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.15fr);align-items:center;
  gap:2px var(--e2);padding:14px 0;border-top:1px solid var(--vora)}
.grans .poble{font:900 1.18rem/1.1 var(--display);align-self:end;letter-spacing:-.02em;
  text-decoration:none;overflow-wrap:anywhere}
.grans .poble:hover{text-decoration:underline}
.grans .hab{align-self:start;font-size:.83rem;color:var(--ink-suau);font-weight:700;font-variant-numeric:tabular-nums}
.grans .alcaldia{grid-column:2;grid-row:1 / span 2;display:flex;align-items:center;gap:12px;min-width:0;margin:0}
.grans .qui{font-size:.88rem;line-height:1.25;display:flex;flex-direction:column;gap:5px;align-items:flex-start;
  min-width:0;overflow-wrap:anywhere}
.grans .qui a{font-weight:700}
.grans .sigla{border-width:1px;white-space:normal}
@media (max-width:850px){.grans{grid-template-columns:1fr}}
@media (max-width:500px){
  .grans li{display:flex;flex-direction:column;align-items:flex-start;gap:6px;position:relative;padding-left:54px}
  .grans .poble,.grans .hab{align-self:auto}
  .grans .cara-alcaldia{position:absolute;left:0;top:15px}
  .grans .qui{flex-direction:row;align-items:center;flex-wrap:wrap;gap:6px}
}

/* Les dues accions són accessibles sense script, incloses les proves locals. */
.ob-eines{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,345px),1fr));
  gap:var(--e4);align-items:start;border-top:2px solid var(--ink)}
.ob-eines .bloc{border-top:0}
#preguntes{background:var(--menta);color:#1E1B2E;border-radius:var(--r-m);padding:var(--e3);margin:var(--e4) 0}
#preguntes h2 a{color:inherit;text-decoration-color:currentColor}
#preguntes .catalunya{float:right;width:80px;height:auto;margin:-10px -8px 0 4px}
#preguntes summary{font-weight:800;min-height:44px;cursor:pointer;padding:9px 0;clear:both}
#preguntes details{border-top:1px solid #1E1B2E42}
#preguntes :focus-visible{outline-color:#1E1B2E}
.xips{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:0 var(--e2)}
.xip{display:flex;align-items:center;font-size:.94rem;font-weight:700;min-height:44px}
.comparacions{list-style:none;margin:var(--e3) 0 0;padding:0}
.comparacions a{display:flex;flex-direction:column;padding:12px 0;border-top:1px solid var(--vora);text-decoration:none}
.comparacions b{font:800 1.14rem/1.25 var(--display);text-decoration:underline;text-decoration-thickness:1px}
.comparacions a:hover b{color:var(--coral-text)}
.comparacions span{font-size:.88rem;color:var(--ink-suau);font-weight:700;margin-top:3px}
@media (max-width:780px){
  .ob-eines{grid-template-columns:1fr;gap:0}
  #preguntes{margin:0 0 var(--e3)}
}

/* Taules àgils al mòbil. El recompte de municipis també és el denominador de les alcaldies. */
.comarques-taula,.marques{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:1rem}
.comarques-taula th,.comarques-taula td,.marques th,.marques td{
  padding:10px 8px;text-align:right;vertical-align:middle;border-bottom:1px solid var(--vora)}
.comarques-taula th:first-child,.marques th:first-child{text-align:left;padding-left:0}
.comarques-taula :is(th,td):last-child,.marques :is(th,td):last-child{padding-right:0}
.comarques-taula thead th,.marques thead th{font-size:.84rem;font-weight:800;color:var(--ink-suau);border-bottom:2px solid var(--ink)}
.comarques-taula th[scope="row"] a,.marques a{font-family:var(--display);font-weight:800;letter-spacing:-.01em;
  text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:var(--ink-suau)}
.comarques-taula .sec{font-size:.85rem;font-weight:700;margin-left:8px;white-space:nowrap;display:inline-block}
.comarques-taula .pendent{white-space:normal}
.comarques-taula .quants{display:none}
.marques .barra-ob{display:block;height:5px;width:100%;background:var(--vora);margin-top:4px}
.marques .barra-ob i{display:block;height:100%;width:var(--valor);background:var(--color)}
.marques td{width:22%;text-align:right;font-size:.95rem;font-weight:700}
.marques th[scope="row"]{line-height:1.2}
.marques thead [aria-sort]{color:var(--ink)}
.marques button{white-space:nowrap;font:inherit;color:inherit;padding:8px 0;min-height:44px;background:none;border:0;cursor:pointer;
  text-decoration:underline;text-underline-offset:4px}
.marques button::after{content:"";display:inline-block;width:6px;height:6px;border:solid currentColor;
  border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin:0 2px 3px 6px}
.marques [aria-sort] button::after{border-width:0 3px 3px 0;width:8px;height:8px}
.marques [aria-sort="ascending"] button::after{transform:rotate(225deg);margin-bottom:0}
.ob-nota{color:var(--ink-suau);font-size:.94rem;max-width:68ch}
@media (max-width:600px){
  .comarques-taula,.marques{font-size:.9rem;line-height:1.25}
  .comarques-taula th,.comarques-taula td,.marques th,.marques td{padding:12px 4px;overflow-wrap:anywhere}
  .comarques-taula .sigla{font-size:.75rem;white-space:normal}
  .comarques-taula th:nth-child(2),.comarques-taula td:nth-child(2){display:none}
  .comarques-taula .quants{display:block;color:var(--ink-suau);font-weight:700;font-size:.82rem;margin-top:3px}
  .comarques-taula thead th,.marques thead th{font-size:.75rem}
  .marques td{font-size:.8rem}
  .comarques-taula td:nth-child(3){white-space:nowrap}
}
@media (max-width:425px){
  .marques thead abbr{text-decoration:none}
  .marques .llarg{display:none}
  .marques td{width:auto;white-space:nowrap}
  .comarques-taula .sec{display:block;margin:4px 0 0}
}
@media (min-width:426px){.marques abbr{display:none}}

.linia{display:flex;justify-content:space-between;align-items:baseline;gap:0 var(--e2);flex-wrap:wrap;
  margin:0;padding:12px 0;border-top:1px solid var(--vora)}
.bloc>.linia{max-width:none}
.linia a{font-weight:800}
.linia span{color:var(--ink-suau);font-weight:700;font-size:.92rem}
.baixa{margin:0;font-weight:800;display:flex;gap:var(--e3);flex-wrap:wrap}
.seccions{list-style:none;margin:var(--e3) 0 0;padding:0;display:flex;flex-wrap:wrap;gap:0 var(--e3)}
.seccions a{font-size:.95rem}
`;

const LUPA = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 L21 21"/></svg>`;

// ------------------------------------------------------------------ els blocs

/** La mida de la cara a les capses de les ciutats: més petita que a la fitxa (52), més gran que a la llista dels 947 (30). */
const MIDA_CARA_GRANS = 40;

/* Una ciutat de la portada: el poble, la cara i el nom de qui hi mana, i
   quants hi viuen. La cara és `cara()`, la mateixa de la fitxa: retrat si la
   seu en publica, inicials sobre el color de la força si no, i sempre de la
   mateixa mida. */
function municipiGran(m: MostraMunicipi, colors: ReadonlyMap<string, string>): string {
  const a = m.alcaldia;
  // El color de les inicials és el de la marca i, per a una llista local o
  // una alcaldia que no s'ha identificat, el gris de la pastilla i del mapa.
  const color = (a?.brandId ? colors.get(a.brandId) : null) ?? GRIS_LOCAL;
  // El nom de l'alcaldia porta a la fitxa de la persona i, quan no en té, a
  // l'apartat d'alcaldies del municipi: on va ho decideix `resolAlcaldia()`.
  const alcaldia = a
    ? `<span class="alcaldia">${cara(a.nom, a.foto, { mida: MIDA_CARA_GRANS, color })}<span class="qui"><a href="m/${escape(
        m.slug,
      )}/${a.adreca ? escape(a.adreca) : "#alcaldies"}">${escape(a.nom)}</a>${
        a.sigles ? ` ${sigla(a.sigles, { base: "./", brandId: a.brandId })}` : ""
      }</span></span>`
    : `<span class="alcaldia">${cara("?", null, { mida: MIDA_CARA_GRANS, color })}<span class="qui">sense alcaldia identificada</span></span>`;
  return `<li>
      <a class="poble" href="m/${escape(m.slug)}/">${escape(m.nom)}</a>
      ${alcaldia}
      <span class="hab">${xifra(m.habitants)} habitants</span>
    </li>`;
}

function blocMunicipis(mostra: PortadaMostra): string {
  if (mostra.municipis.length === 0) return "";
  const resta = mostra.comptes.municipis - mostra.municipis.length;
  const colors = new Map(mostra.partits.map((p) => [p.id, p.color]));
  return `<section class="bloc" id="grans">
    <h2><a href="els947.html">Alcaldies de les ciutats més poblades</a></h2>
    <ol class="grans">${mostra.municipis.map((m) => municipiGran(m, colors)).join("")}</ol>
    ${resta > 0 ? `<p class="mes"><a href="els947.html">Consulta els altres ${xifra(resta)} municipis</a></p>` : ""}
  </section>`;
}

function blocQuiMana(mostra: PortadaMostra): string {
  const grups = grupsMapa(mostra);
  const opcions = [...grups].sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "ca"));
  const conegudes = grups.reduce((suma, g) => suma + (g.id === "cap" ? 0 : g.n), 0);
  const llegenda = opcions.map(({ id, color, nom, n, dada }) => {
    const tinta = color && /^#[0-9a-f]{6}$/i.test(color) ? color : GRIS_LOCAL;
    const retol = color
      ? `<a href="partit/${escape(id)}/"${atributsEtiqueta(dada)} title="${escape(textEtiqueta(dada))}">${escape(nom)}</a>`
      : escape(nom);
    return `<li><i aria-hidden="true" ${id === "cap" ? 'class="cap"' : `style="--color:${tinta}"`}></i>${retol}<b>${xifra(n)}</b></li>`;
  }).join("");
  return `<figure id="mana">
    <a class="minimapa-enllac" href="mapa/">${mapaQuiMana(mostra, grups)}</a>
    <figcaption>
      <div class="tria-mapa">
        <select id="filtre-alcaldies" aria-label="Ressalta al mapa les alcaldies d'una força política" hidden>
          <option value="">Totes les alcaldies</option>
          ${opcions.map((g) => `<option value="${escape(g.id)}">${escape(g.nom)} (${xifra(g.n)})</option>`).join("")}
        </select>
        <a class="navega" href="mapa/">Mapa d’alcaldies</a>
      </div>
      <details>
        <summary>Llegenda · ${xifra(conegudes)} ${plural(conegudes, "alcaldia identificada", "alcaldies identificades")}</summary>
        <ul aria-label="Alcaldies del mapa per força política">${llegenda}</ul>
      </details>
    </figcaption>
  </figure>`;
}

const INDICADORS = [
  ["alcaldies", "Alcaldies", "Alc."],
  ["regidories", "Regidories", "Reg."],
  ["habitants", "Habitants", "Hab."],
] as const;

function blocPartits(mostra: PortadaMostra): string {
  if (mostra.partits.length === 0) return "";
  const columnes = INDICADORS.map(([clau, nom, curt]) => ({
    clau, nom, curt, maxim: Math.max(...mostra.partits.map((p) => p[clau])),
  }));
  const files = mostra.partits.map((p) => {
    const color = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : GRIS_LOCAL;
    const dades = columnes.map(({ clau, maxim }) => {
      const percent = maxim > 0 ? (p[clau] / maxim) * 100 : 0;
      return `<td data-xifra="${p[clau]}">${xifra(p[clau])}<span aria-hidden="true" class="barra-ob"><i style="--valor:${percent.toFixed(3)}%"></i></span></td>`;
    });
    return `<tr style="--color:${color}"><th scope="row"><a href="partit/${escape(p.id)}/" title="${escape(p.nom)} a tot Catalunya">${escape(p.sigles)}</a></th>${dades.join("")}</tr>`;
  });
  return `<section class="bloc" id="partits">
    <h2><a href="partit/">Els partits als ajuntaments</a></h2>
    <p class="ob-nota" id="criteri-partits">El mapa agrupa les alcaldies per sigles. Aquí només comptem les que podem vincular a una llista del 2023 i els habitants d’aquests municipis.</p>
    <table class="marques" aria-describedby="criteri-partits">
      <caption class="nomes-lectors">Alcaldies, regidories i habitants dels municipis on cada partit té l’alcaldia. Cada columna té una escala pròpia.</caption>
      <thead><tr><th scope="col">Partit</th>${columnes.map(({ nom, curt }) =>
        `<th scope="col" data-ordre="${nom}"><span class="llarg">${nom}</span><abbr title="${nom}">${curt}</abbr></th>`).join("")}</tr></thead>
      <tbody>${files.join("")}</tbody>
    </table>
  </section>`;
}

/** La pàgina estàtica mostra totes les dades. El guió hi afegeix el filtre i l'ordre de la taula. */
const OBSERVATORI_JS = `<script>
(function(){
  var filtre = document.getElementById("filtre-alcaldies");
  if (filtre) {
    var mapa = document.querySelector("#mana .minimapa");
    var original = mapa.getAttribute("aria-label");
    function ressalta(){
      mapa.querySelectorAll("[data-forca]").forEach(function(cami){
        cami.classList.toggle("atenuat", !!filtre.value && cami.dataset.forca !== filtre.value);
      });
      mapa.setAttribute("aria-label", filtre.value ? "Alcaldies destacades al mapa. " + filtre.selectedOptions[0].textContent : original);
    }
    filtre.addEventListener("change", ressalta);
    filtre.hidden = false;
    ressalta();
  }
  var taula = document.querySelector("#partits .marques");
  if (!taula) return;
  var cos = taula.tBodies[0];
  var files = Array.from(cos.rows);
  var caps = taula.querySelectorAll("th[data-ordre]");
  caps.forEach(function(cap, index){
    var boto = document.createElement("button");
    boto.type = "button";
    boto.setAttribute("aria-label", "Ordena per " + cap.dataset.ordre.toLowerCase());
    while (cap.firstChild) boto.appendChild(cap.firstChild);
    cap.appendChild(boto);
    if (index === 0) cap.setAttribute("aria-sort", "descending");
    boto.addEventListener("click", function(){
      var creix = cap.getAttribute("aria-sort") === "descending";
      caps.forEach(function(c){ c.removeAttribute("aria-sort"); });
      cap.setAttribute("aria-sort", creix ? "ascending" : "descending");
      files.slice().sort(function(a, b){
        return (creix ? 1 : -1) * (Number(a.cells[index + 1].dataset.xifra) - Number(b.cells[index + 1].dataset.xifra));
      }).forEach(function(fila){ cos.appendChild(fila); });
    });
  });
})();
</script>`;

function blocComarques(mostra: PortadaMostra): string {
  if (mostra.comarques.length === 0) return "";
  const colors = new Map(mostra.partits.map((p) => [p.id, p.color]));
  const files = mostra.comarques
    .map((c) => {
      const mana = c.forcaMes
        ? `${sigla(c.forcaMes.sigles, { base: "./", brandId: c.forcaMes.brandId, color: colors.get(c.forcaMes.brandId) })}<span class="sec">${xifra(
            c.forcaMes.alcaldies,
          )} de ${xifra(c.municipis)}</span>`
        : `<span class="sec pendent">Sense dades de partit</span>`;
      return `<tr><th scope="row"><a href="c/${escape(c.slug)}/">${escape(c.nom)}</a>
        <span class="quants">${xifra(c.municipis)} ${plural(c.municipis, "municipi", "municipis")}</span></th>
        <td>${xifra(c.municipis)}</td><td>${xifra(c.habitants)}</td><td class="mana-cela">${mana}</td></tr>`;
    })
    .join("");
  return `<section class="bloc" id="comarques">
    <h2><a href="c/">Les comarques més poblades</a></h2>
    <table class="comarques-taula">
      <thead><tr><th scope="col">Comarca</th><th scope="col">Municipis</th><th scope="col">Habitants</th><th scope="col">Més alcaldies</th></tr></thead>
      <tbody>${files}</tbody>
    </table>
    <p class="mes"><a href="c/">Totes les ${xifra(mostra.comptes.comarques)} comarques</a></p>
  </section>`;
}

function blocPreguntes(mostra: PortadaMostra): string {
  if (mostra.preguntes.length === 0) return "";
  const llista = (jugable: boolean, text: string): string => {
    const preguntes = mostra.preguntes.filter((p) => p.jugable === jugable);
    if (preguntes.length === 0) return "";
    return `<details>
      <summary>${text} (${xifra(preguntes.length)})</summary>
      <ul class="xips">${preguntes.map((p) =>
        `<li><a class="xip" href="preguntes/${escape(p.slug)}/${jugable ? "prova/" : ""}">${escape(p.nom)}</a></li>`
      ).join("")}</ul>
    </details>`;
  };
  const proves = llista(true, "Tria un municipi per respondre");
  return `<section class="bloc" id="preguntes">
    ${catalunya(80, "felic", null)}
    <h2><a href="preguntes/">Què hauries votat al ple?</a></h2>
    <p>${proves ? "Compara les teves respostes amb el vot dels grups municipals." : "Consulta les preguntes que preparem a partir de les actes dels plens."}</p>
    ${proves}
    ${llista(false, "Consulta els esborranys")}
  </section>`;
}

function blocCompara(mostra: PortadaMostra): string {
  if (mostra.comparacions.length === 0) return "";
  return `<section class="bloc" id="compara">
    <h2><a href="comparador/">Compara municipis</a></h2>
    <ul class="comparacions">${mostra.comparacions
      .map(
        (c) => `<li><a href="comparador/?m=${escape(c.slugs.join(","))}"><b>${c.noms
          .map(escape)
          .join(" · ")}</b><span>${escape(c.titol)}</span></a></li>`,
      )
      .join("")}</ul>
  </section>`;
}

/**
 * La línia de les diputacions i els consells, al costat de la de l'AMB: són
 * els altres governs de per sobre de l'ajuntament i tenen el seu índex a
 * `ens/`. Sense fitxes publicades no hi ha línia.
 */
function liniaEns(ens: readonly DadesEns[] | undefined): string {
  if (!ens || ens.length === 0) return "";
  const diputacions = ens.filter((e) => e.tipus === "diputacio").length;
  const consells = ens.filter((e) => e.tipus === "consell").length;
  const parts = [
    diputacions > 0 ? `${xifra(diputacions)} ${diputacions === 1 ? "diputació" : "diputacions"}` : null,
    consells > 0 ? `${xifra(consells)} ${consells === 1 ? "consell comarcal" : "consells comarcals"}` : null,
  ].filter(Boolean);
  return `<p class="linia"><a href="ens/">Diputacions i consells comarcals</a> <span>${parts.join(" · ")}</span></p>`;
}

function blocLinies(comptes: ComptesPortada, mostra: PortadaMostra, ens?: readonly DadesEns[]): string {
  const linies = [
    mostra.amb
      ? `<p class="linia"><a href="amb/">Àrea Metropolitana de Barcelona</a> <span>${xifra(mostra.amb.municipis)} municipis · ${milions(
          mostra.amb.habitants,
        )} habitants</span></p>`
      : "",
    liniaEns(ens),
    comptes.trajectoria !== null
      ? `<p class="linia"><a href="trajectoria/">Trajectòries polítiques</a> <span>${xifra(
          comptes.trajectoria,
        )} persones amb càrrecs fora de l’ajuntament</span></p>`
      : "",
  ].join("");
  return linies ? `<section class="bloc linies"><h2>Més enllà de l’ajuntament</h2>${linies}</section>` : "";
}

/**
 * L'Observatori en xifres, sota el títol: cada xifra és la porta de la
 * pàgina que la desplega. Surt a les dues versions de la portada perquè només
 * necessita els recomptes, que `portada-ara.ts` també té; les de zero no
 * surten, com els blocs que no tenen res a ensenyar.
 */
function xifres(comptes: ComptesPortada): string {
  const linies: [string, number, string][] = [
    ["els947.html", comptes.municipis, "municipis"],
    ["c/", comptes.comarques, "comarques"],
    ["partit/", comptes.partits, "partits"],
    ["ranquings/", METRIQUES.length, "rànquings"],
    ["preguntes/", comptes.conjuntsPreguntes, "municipis amb preguntes"],
  ];
  const items = linies
    .filter(([, n]) => n > 0)
    .map(([on, n, text]) => `<li><a class="navega" href="${on}"><b>${xifra(n)}</b> ${escape(text)}</a></li>`)
    .join("");
  return items ? `<nav class="xifres" aria-label="L'Observatori en xifres"><ul>${items}</ul></nav>` : "";
}

/** Sense la base de dades: els enllaços a les seccions i prou. */
function seccions(comptes: ComptesPortada, ens?: readonly DadesEns[]): string {
  const enllacos: [string, string][] = [
    ["els947.html", `Els ${xifra(comptes.municipis)} municipis`],
    ["mapa/", "El mapa"],
    ["ranquings/", "Els rànquings"],
    ["partit/", "Els partits"],
    ["c/", "Les comarques"],
    ...(comptes.conjuntsPreguntes > 0 ? [["preguntes/", "Les preguntes"] as [string, string]] : []),
    ["comparador/", "El comparador"],
    ...(comptes.amb ? [["amb/", "Àrea Metropolitana de Barcelona"] as [string, string]] : []),
    ...(ens && ens.length > 0 ? [["ens/", "Diputacions i consells comarcals"] as [string, string]] : []),
    ...(comptes.trajectoria !== null ? [["trajectoria/", "Trajectòries polítiques"] as [string, string]] : []),
  ];
  return `<nav aria-label="Seccions de l'Observatori"><ul class="seccions">${enllacos
    .map(([on, text]) => `<li><a class="navega" href="${on}">${escape(text)}</a></li>`)
    .join("")}</ul></nav>`;
}

/**
 * @param ens Les fitxes de diputacions i consells (`loadEns`). Opcional: sense,
 *   la portada no les enllaça i surt com sortia.
 */
export function renderPortada(
  comptes: ComptesPortada,
  generatedAt: string,
  mostra?: PortadaMostra,
  ens?: readonly DadesEns[],
): string {
  const eines = mostra ? blocCompara(mostra) + blocPreguntes(mostra) : "";
  const cos = mostra
    ? [
        blocMunicipis(mostra),
        eines ? `<div class="ob-eines">${eines}</div>` : "",
        blocPartits(mostra),
        blocComarques(mostra),
        blocLinies(comptes, mostra, ens),
      ].join("\n")
    : seccions(comptes, ens);

  /*
   * El cap per al cercador. La descripció porta les xifres que la pàgina ja
   * ensenya —municipis, comarques, partits, rànquings— i cap veredicte. El
   * `WebSite` i l'`Organization` només van aquí, que és l'arrel de
   * l'Observatori: les altres pàgines s'hi refereixen per l'`@id`. L'acció de
   * cerca s'hi pot anunciar perquè el guió del cercador (`cercador.ts`)
   * llegeix `?q=` de l'adreça i obre el diàleg amb el que hi ha escrit.
   */
  const url = `${SITE}/observatori/`;
  const descripcio = `Alcaldies, pressupostos i resultats electorals des del 1979 als ${xifra(comptes.municipis)} municipis de Catalunya. ${xifra(comptes.comarques)} comarques, ${xifra(comptes.partits)} partits, ${METRIQUES.length} rànquings i dades obertes.`;
  const cap = capSeo({
    titol: `Observatori municipal: ${xifra(comptes.municipis)} municipis de Catalunya`,
    descripcio,
    url,
    imatge: imatgeOg(FITXER_OG.global("observatori")),
    jsonLd: [llocWeb("Observatori municipal de quivoto", url, descripcio, accioDeCerca(url)), ORGANITZACIO, filAriadna(ARREL_OBSERVATORI)],
  });

  return `<!doctype html>
<html lang="ca">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cap}
${tipografia("./")}
<style>${RADIOGRAFIA_CSS}${MASCOTA_CSS}${CSS}</style>
</head>
<body>
<a class="salta" href="#contingut">Ves al contingut</a>
${capcalera("./", "portada")}
${cercador("./")}

<main id="contingut">
  <section class="ob-entrada">
    <div>
      <h1>Observatori municipal</h1>
      <p class="entrada">Qui governa, en què gasta els diners i què s’ha votat des del 1979 als <b>${xifra(comptes.municipis)} municipis</b> de Catalunya.</p>
      <p class="cerca-poble"><button type="button" class="obre-cerca" data-obre-cerca hidden>${LUPA}<span>Cerca municipis i persones</span></button>
        <a href="els947.html">Tots els municipis</a></p>
    </div>
    ${mostra && mostra.quiMana.length > 0 ? blocQuiMana(mostra) : catalunya(216, "felic", null)}
  </section>
  ${xifres(comptes)}
  ${cos}
  <section class="bloc fonts">
    <h2>Dades obertes</h2>
    <p class="baixa"><a href="dades/">Descarrega les dades en CSV i JSON</a><a href="dades/#fonts">Consulta les fonts</a></p>
  </section>
</main>
${peu("./", generatedAt)}
${mostra ? OBSERVATORI_JS : ""}
${GRAFICS_JS}
</body></html>`;
}
