import { describe, expect, it } from "vitest";
import { pleContrastat, renderFamilyHistory, type RadiografiaData } from "./radiografia";

type Historia = NonNullable<RadiografiaData["history"]>;
type Punt = Historia["series"][number];
const punt: Punt = {
  year: 2023, seats: 11, totalVotes: 2200, candidatures: 4,
  winner: { sigles: "Veïns & Poble", seats: 5, votes: 800 },
  winnerFamily: "local", families: { local: 7, psc: 3, erc: 1 },
};

function mostra(...series: Punt[]): string {
  return renderFamilyHistory({
    series, elections: series.length, firstYear: series[0]?.year ?? null, alternances: 0,
  });
}

describe("contrast entre la sèrie i el resultat detallat", () => {
  const mostraParcial = () => ({
    municipality: { councilSeats: 5 },
    history: { series: [{ ...punt, seats: 5, winnerFamily: "erc", winner: { sigles: "ERC-AM", seats: 4, votes: 53 },
      families: { erc: 4, junts: 1 } }] },
    government: { mayorSigles: "ERC-AM", mayorMatchMethod: "únic-amb-escons" },
    results: { M20231: { seats: 4, candidatures: [
      { sigles: "ERC-AM", seats: 4, brandId: "erc" }, { sigles: "CM", seats: 0, brandId: "junts" },
    ] } },
  }) as unknown as RadiografiaData;

  it("recupera l'escó identificable, sense inferir qui governa ni tocar la font", () => {
    const font = mostraParcial();
    const vista = pleContrastat(font);
    expect(vista.results.M20231!.candidatures.map(c => c.seats)).toEqual([4, 1]);
    expect(vista.government).toMatchObject({ totalSeats: 5, mayorSigles: null, winnerGoverns: null });
    expect(font.results.M20231!.candidatures[1]!.seats).toBe(0);
    expect(pleContrastat(vista)).toBe(vista);
  });

  it("descarta una reconstrucció ambigua o sense segon recompte coincident", () => {
    const font = mostraParcial();
    font.municipality.councilSeats = 7;
    expect(pleContrastat(font)).toBe(font);
    font.municipality.councilSeats = 5;
    const llistes = font.results.M20231!.candidatures;
    llistes.push({ ...llistes[1]!, sigles: "ALTRES" });
    expect(pleContrastat(font)).toBe(font);
  });
});

describe("repartiment històric a la fitxa municipal", () => {
  it("separa la primera llista de les altres locals i preserva fins i tot un únic escó", () => {
    const html = mostra(punt);
    expect(html).toContain('<table role="table">');
    expect(html).toContain('Veïns &amp; Poble');
    expect(html).toContain('<b>5</b> de 11');
    expect(html).toContain('Majoria absoluta amb 6');
    expect(html).toContain('Llistes locals </span><b>2</b>');
    expect(html).toContain('ERC </span><b>1</b>');
    expect([...html.matchAll(/--n:(\d+)/g)].map(m => Number(m[1]))).toEqual([5, 3, 2, 1]);
  });

  it("marca una convocatòria sense dades i manté primer l'últim any", () => {
    const html = mostra({ ...punt, year: 2015 }, punt);
    const anys = [...html.matchAll(/role="rowheader">(\d+)/g)].map(m => Number(m[1]));
    expect(anys).toEqual([2023, 2019, 2015]);
    expect(html).toContain('2019</th><td role="cell" class="ple-buit"');
    expect(html.match(/class="ple-trams"/g)).toHaveLength(2);
  });

  it("evita representar un ple desconegut o que no suma", () => {
    expect(mostra()).toBe("");
    for (const p of [{ ...punt, seats: 13 }, { ...punt, winner: null }]) {
      const html = mostra(p);
      expect(html).toContain("Sense dades del repartiment");
      expect(html).not.toContain('class="ple-trams"');
    }
  });
});
