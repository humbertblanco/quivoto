import { describe, expect, it } from "vitest";
import { renderRevenue, renderSpending, renderQuantGasta } from "./radiografia";

const partida = (label: string, perHead: number) => ({ label, perHead, total: perHead * 100 });
const grup = { etiqueta: "de 100 a 500 habitants", mida: 25, ambDada: 22 };

describe("repartiment de la despesa i la recaptació", () => {
  it("comparteix escala amb la mediana i calcula el pes sobre les partides de la mateixa font", () => {
    const html = renderSpending({
      year: 2024, areas: [partida("Serveis", 600), partida("Cultura", 200)],
      totalPerHead: 800, medians: { Serveis: 2000 }, grup,
      medianesGrup: { Serveis: 800, Cultura: 100 },
    });
    expect(html).toContain("2024 · Euros per habitant");
    expect(html).toContain("Mediana dels 22 municipis de 100 a 500 habitants amb dades");
    expect(html).toContain("75,0 % del total");
    expect(html).toContain("Generalitat sumen <b>800 € per habitant</b>");
    expect(html).toContain("25 % menys que la mediana (800 €)");
    expect(html).toContain("100 % més que la mediana (100 €)");
    expect(html).toContain('style="width:75.00%"');
    expect(html).toContain('style="width:25.00%"');
    expect(html).toContain('style="left:100.00%"');
    expect(html).toContain('style="left:12.50%"');
  });

  it("distingeix una mediana de zero d'una d'absent i identifica la mostra real", () => {
    const html = renderRevenue({
      year: 2025, figures: [partida("Tributs", 100), partida("Taxes", 0), partida("A & B", 0.01)],
      medians: { Tributs: 0, Taxes: null }, grup, medianesGrup: null,
    });
    expect(html).toContain("Mediana dels municipis catalans amb dades");
    expect(html).toContain("Mediana 0 €");
    expect(html).toContain("Sense mediana");
    expect(html).toContain("&lt;0,1 % del total");
    expect(html).toContain("A &amp; B");
    expect(html.match(/style="left:/g)).toHaveLength(1);
    expect(html.match(/style="width:/g)).toHaveLength(2);
    expect(html).not.toMatch(/NaN|Infinity/);
  });

  it("no presenta finançament negatiu quan la recaptació supera la despesa", () => {
    const html = renderSpending({
      year: 2025, areas: [partida("Serveis", 100)], totalPerHead: 100, medians: {},
      autofinancament: { pct: 111.5, medianaGrup: null },
    });
    expect(html).toContain("111,5 €");
    expect(html).not.toContain("restants");
    expect(html).not.toContain("Mediana dels");
  });

  it("sempre mostra la barra de despesa per habitant des de zero si la mediana és comparable", () => {
    const html = renderQuantGasta(null, {
      year: 2025, areas: [], totalPerHead: 900, medians: {}, totalMediaGrup: 1200, grup,
    });
    expect(html).toContain("1.200 € per habitant");
    expect(html).toContain('style="width:75.00%"');
    expect(html).toContain('style="left:100.00%"');
  });
});
