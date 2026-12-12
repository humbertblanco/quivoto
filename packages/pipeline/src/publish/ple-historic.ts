import type { RadiografiaData } from "./radiografia";
import { colorDe, ES_MARCA, siglesDe } from "./vots-partit";

type Punt = NonNullable<RadiografiaData["history"]>["series"][number];
type Resultat = RadiografiaData["results"][string];
type Grup = { nom: string; color: string; regidories: number };
type Ple = { per: "candidatures" | "families"; color: string; altres: Grup[] };

export function nomHistoric(familia: string): string {
  if (familia === "local") return "Llistes locals";
  if (familia === "comuns") return "Comuns / ICV";
  return siglesDe(familia);
}

// Les marques són estables d'una elecció a la següent. Una llista local pot
// tenir color propi al conjunt oficial, fins i tot si no té marca registrada.
function colorLlista(c: Resultat["candidatures"][number], familia?: string | null): string {
  if (c.brandId && ES_MARCA.has(c.brandId)) return colorDe(c.brandId);
  if (familia && ES_MARCA.has(familia)) return colorDe(familia);
  return c.color && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : colorDe("local");
}

/**
 * La primera llista ja té nom i escons als indicadors. Només cal afegir-hi
 * el color i el repartiment dels altres seients. No es pot restar tot el grup
 * local si hi ha més d'una llista independent al ple.
 */
export function pleHistoric(punt: Punt, resultat?: Resultat): Ple | null {
  const { winner, seats, winnerFamily } = punt;
  if (!winner || !Number.isInteger(seats) || seats < 1 || winner.seats < 1 || winner.seats > seats) return null;
  const llistes = resultat?.candidatures.filter(c => c.seats > 0) ?? [];
  const coincideixen = llistes.filter(c => c.sigles === winner.sigles && c.seats === winner.seats);
  const primera = coincideixen.length === 1 ? coincideixen[0] : undefined;
  if (primera && llistes.reduce((s, c) => s + c.seats, 0) === seats) {
    return {
      per: "candidatures",
      color: colorLlista(primera, winnerFamily),
      altres: llistes.filter(c => c !== primera)
        .map(c => ({ nom: c.sigles, color: colorLlista(c), regidories: c.seats }))
        .sort((a, b) => b.regidories - a.regidories),
    };
  }
  // La sèrie llarga ja resol sigles canviants i col·lisions dins de cada ple.
  if (!winnerFamily || (punt.families[winnerFamily] ?? 0) < winner.seats) return null;
  const altres: Grup[] = [];
  for (const [familia, n] of Object.entries(punt.families)) {
    const regidories = n - (familia === winnerFamily ? winner.seats : 0);
    if (!Number.isInteger(regidories) || regidories < 0) return null;
    if (regidories) altres.push({ nom: nomHistoric(familia), color: colorDe(familia), regidories });
  }
  if (altres.reduce((s, c) => s + c.regidories, winner.seats) !== seats) return null;
  return { per: "families", color: colorDe(winnerFamily), altres: altres.sort((a, b) => b.regidories - a.regidories) };
}
