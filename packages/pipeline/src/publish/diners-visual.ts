/** Etiquetes i imports sempre fora del traç perquè l'escala es mantingui entre files. */
export const DINERS_VISUAL_CSS = `
.partides{--barra:var(--lavanda);margin:var(--e2) 0;font-variant-numeric:tabular-nums}
.partides-clau{display:flex;flex-wrap:wrap;gap:6px 20px;align-items:baseline;margin:0 0 12px;
  line-height:1.35;font-size:.86rem;color:var(--ink-suau)}
.partides-clau>*{position:relative;padding-left:23px}
.partides-clau b{color:var(--ink)}
.partides-clau>*::before{content:"";position:absolute;left:0;top:.28em;height:.75em;width:16px;
  border:1px solid var(--ink);border-radius:3px;background:var(--barra)}
.partides-clau span::before{width:3px;left:7px;top:.1em;height:1.1em;background:var(--ink);border:0}
.partides ul{list-style:none;padding:0;margin:0}
.partides .partides-font{max-width:70ch;margin:4px 0 0;font-size:.84rem;line-height:1.45;color:var(--ink-suau)}
.partides li{display:grid;grid-template-columns:30% minmax(0,1fr) 6.5rem;
  align-items:center;gap:5px 16px;padding:12px 0;border-top:1px solid var(--vora);break-inside:avoid}
.partides .partida-nom{font-size:.96rem;font-weight:800;line-height:1.25;grid-row:span 2}
.partides strong{font:900 1.24rem/1.2 var(--display);letter-spacing:-.02em;grid-column:3;grid-row:1/3;
  text-align:right;white-space:nowrap}
.partida-grafic{display:block;position:relative;height:12px;background:var(--vora);border-radius:3px;margin:4px 1.5px}
.partida-grafic i{display:block;background:var(--barra);height:100%;border-radius:3px;
  box-shadow:inset 0 0 0 1px var(--ink)}
.partida-grafic b{position:absolute;top:-4px;bottom:-4px;transform:translateX(-50%);width:3px;
  background:var(--ink);border-radius:2px;box-shadow:0 0 0 1px var(--paper)}
.partida-peu{display:flex;justify-content:space-between;gap:2px 8px;flex-wrap:wrap;
  font-size:.82rem;line-height:1.35;color:var(--ink-suau)}
.partida-peu span:first-child:not(:only-child){color:var(--ink);font-weight:800}
@media(max-width:760px){
  .partides li{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:10px 0}
  .partides .partida-nom,.partides strong{grid-row:1}
  .partides strong{grid-column:2}
  .partides .partida-grafic,.partida-peu{grid-column:1/-1}
}
`;
