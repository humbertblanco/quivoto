/** Miniatures del resum. Els valors i els anys sempre es llegeixen fora del traç. */
type Punt = { any: number; valor: number | null };
type Format = "euros" | "aigua" | "percent";

function importCurt(v: number, tipus: Format): string {
  const decimals = tipus === "euros" ? 0 : tipus === "percent" ? 1 : 2;
  const x = v.toLocaleString("ca-ES", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return x + (tipus === "percent" ? " %" : tipus === "aigua" ? " €/m³" : " €");
}

/** Dibuixa només dades efectives. Una llacuna trenca la línia, sense interpolar. */
export function tendenciaFitxa(serie: Punt[], darrer: number, tipus: Format, interval = 1): string {
  const punts = serie.filter((p): p is { any: number; valor: number } =>
    Number.isInteger(p.any) && p.any <= darrer && p.valor !== null && Number.isFinite(p.valor))
    .sort((a, b) => a.any - b.any);
  const primer = punts[0];
  const ultim = punts.at(-1);
  if (!primer || !ultim || ultim.any !== darrer || punts.length < 2 || primer.any === darrer) return "";
  const valors = punts.map(p => p.valor);
  const max = Math.max(...valors), min = Math.min(...valors);
  // Marge vertical mínim per evitar que les oscil·lacions petites semblin salts grans.
  const rang = Math.max(max - min, max * .2, tipus === "percent" ? 20 : tipus === "euros" ? 1 : .01);
  const centre = (max + min) / 2;
  const y = (v: number) => +(20 - (v - centre) * 30 / rang).toFixed(1);
  const trams: { x: number; y: number }[][] = [];
  for (const [i, p] of punts.entries()) {
    if (!i || p.any - punts[i - 1]!.any !== interval) trams.push([]);
    trams.at(-1)!.push({ x: +(152 * (p.any - primer.any) / (darrer - primer.any)).toFixed(1), y: y(p.valor) });
  }
  const graf = trams.map(tram => {
    const inici = tram[0]!;
    const d = "M" + tram.map(p => p.x + " " + p.y).join("L");
    if (tram.length === 1) return `<path d="${d}h.1" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`;
    return `<path d="${d}V40H${inici.x}Z" fill="var(--fx-tinta,var(--lavanda))"/>
      <path d="${d}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  }).join("");
  const resum = punts.map(p => p.any + ", " + importCurt(p.valor, tipus)).join(". ");
  return `<span class="fx-serie" role="img" aria-label="${resum}">
    <span class="fx-trac" aria-hidden="true" style="--fi:${y(ultim.valor) * 2.5}%">
      <svg viewBox="0 0 152 40" preserveAspectRatio="none">${graf}</svg>
    </span>
    <span class="fx-dates" aria-hidden="true"><span>${primer.any} · ${importCurt(primer.valor, tipus)}</span><b>${darrer}</b></span>
  </span>`;
}

/** Dues barres amb la mateixa escala i origen. Admet valors negatius d'estalvi. */
export function barresMandat(abans: number, ara: number, percentatge: boolean): [string, string] {
  const min = Math.min(0, abans, ara);
  const rang = Math.max(percentatge ? 100 : 0, abans, ara) - min || 1;
  const pos = (valor: number) => +(100 * valor / rang).toFixed(3);
  const barra = (v: number) => `<span class="fx-saldo" aria-hidden="true" style="--zero:${pos(-min)}%;--inici:${pos(Math.min(0, v) - min)}%;--valor:${pos(Math.abs(v))}%"></span>`;
  return [barra(abans), barra(ara)];
}

export const GRAFICS_FITXA_CSS = `
.fx-govern .fx-escons:has(.fx-mini-ple){width:100%;margin-top:11px;padding-top:10px;gap:12px;
  border-top:1px solid color-mix(in srgb,currentColor 22%,transparent);text-decoration:none}
.fx-govern .fx-mini-ple{width:min(28%,88px);height:auto;flex:none;stroke:#1e1b2e;stroke-width:1.3}
.fx-govern .fx-escons > span{flex:1}
.fx-govern .fx-escons small{display:block;font:700 .8rem/1.35 var(--text);margin-top:2px}
.fx-govern .fx-escons::after{flex:none}
.fx-govern .fx-escons:hover span{text-decoration:underline}
@media(min-width:851px){.balanc.fx-balanc .fletxa{text-align:center;vertical-align:middle}}
.ullada.cinc a:not(.entre-947){grid-template-rows:auto auto auto auto}
.ullada.cinc .fx-serie{grid-column:1/-1;display:block;margin:0 0 3px;line-height:1.25;color:var(--ink)}
.ullada.cinc a:is([href="#participacio"],[href="#comptes"]){--fx-tinta:var(--menta)}
.fx-trac{display:block;position:relative;margin:0 5px 0 2px}
.fx-trac svg{display:block;overflow:visible;width:100%;height:40px}
.fx-trac::after{content:"";position:absolute;top:var(--fi);right:0;transform:translate(50%,-50%);border-radius:50%;
  width:9px;height:9px;background:var(--coral);border:1.5px solid var(--ink)}
.fx-dates{display:flex;justify-content:space-between;font-size:.78rem;color:var(--ink-suau);
  font-weight:700;gap:3px;flex-wrap:wrap;margin-top:4px;font-variant-numeric:tabular-nums}
.fx-dates b{color:var(--ink)}
.ullada.cinc .peu{line-height:1.4;text-wrap:pretty;overflow-wrap:normal}
.ullada.cinc .xifra{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.ullada.cinc a.entre-947{display:flex;align-items:center;gap:4px;min-height:44px;padding:4px 0}
@media (prefers-reduced-motion:no-preference){
 .fx-trac{animation:fx-traca .48s ease-out both}
 @keyframes fx-traca{from{clip-path:inset(-5px 100% -5px -5px)}to{clip-path:inset(-5px)}}
}
.fx-saldo{display:block;position:relative;min-width:76px;height:10px;border-radius:3px;background:var(--vora)}
.fx-saldo::before,.fx-saldo::after{content:"";position:absolute;left:var(--inici);width:var(--valor);
  background:var(--lavanda);height:100%;border-radius:3px}
.fx-saldo::after{width:1px;height:calc(100% + 4px);top:-2px;left:var(--zero);background:var(--ink)}
.ara .fx-saldo::before{background:#318575}
.fx-any{display:none}
.balanc.fx-balanc .abans,.balanc.fx-balanc .ara{width:18%;vertical-align:middle;white-space:nowrap;line-height:1.4}
.fx-balanc .fx-saldo{margin-top:5px}
.balanc.fx-balanc .peu-nota{font-size:.83rem}
.balanc.fx-balanc .canvi{vertical-align:middle}
@media(max-width:850px){
  .balanc.fx-balanc,.balanc.fx-balanc tbody{display:block}
  .balanc.fx-balanc:has(td.fletxa) thead{display:none}
  .balanc.fx-balanc:has(td.fletxa) tr{display:grid;grid-template-columns:1fr max-content;
    align-items:center;gap:6px 12px;border-bottom:1px solid var(--vora);padding:15px 0}
  .balanc.fx-balanc:has(td.fletxa) tbody th,.balanc.fx-balanc:has(td.fletxa) td{padding:0;border:none;text-align:left}
  .balanc.fx-balanc:has(td.fletxa) tbody th{grid-column:1/-1;font-size:1.02rem;margin-bottom:3px}
  .balanc.fx-balanc .peu-nota{max-width:none;line-height:1.35}
  .balanc.fx-balanc .fletxa,.balanc.fx-balanc:has(td.fletxa) .abans::after{display:none}
  .balanc.fx-balanc:has(td.fletxa) :is(.abans,.ara){display:grid;grid-template-columns:3em minmax(0,1fr) minmax(5.2em,auto);
    grid-column:1/-1;align-items:center;gap:8px;width:auto;text-align:right;font-size:1rem;font-family:var(--text);font-weight:800}
  .fx-balanc .fx-any{display:block;text-align:left;font-size:.86rem}
  .fx-balanc .fx-saldo{grid-column:2;grid-row:1;min-width:0;margin:0}
  .fx-balanc .fx-any{grid-column:1;grid-row:1}
  .balanc.fx-balanc:has(td.fletxa) .canvi{grid-column:1/-1;display:flex;align-items:baseline;gap:4px 8px;flex-wrap:wrap;
    justify-content:space-between;margin-top:3px;font-size:.92rem;white-space:normal}
  .fx-balanc .canvi .peu-nota{margin:0;text-align:left}
}
`;
