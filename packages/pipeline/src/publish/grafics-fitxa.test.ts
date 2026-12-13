import { describe, expect, it } from "vitest";
import { barresMandat, tendenciaFitxa } from "./grafics-fitxa";

describe("evolució al resum municipal", () => {
  it("ordena per data, separa els anys sense dada i conserva un zero", () => {
    const serie = tendenciaFitxa([
      {any: 2025, valor: 300}, {any: 2023, valor: null}, {any: 2024, valor: 240},
      {any: 2022, valor: 0}, {any: 2021, valor: 120}, {any: 2026, valor: 420},
    ], 2025, "euros");
    expect(serie).toContain('aria-label="2021, 120 €. 2022, 0 €. 2024, 240 €. 2025, 300 €"');
    expect(serie.match(/stroke-linejoin/g)).toHaveLength(2);
    expect(serie).toContain("2021 · 120 €");
    expect(serie).toContain("<b>2025</b>");
  });

  it("les municipals avancen de quatre en quatre i les sèries constants són planes", () => {
    const html = tendenciaFitxa([2015, 2019, 2023].map(any => ({any, valor: 62.5})), 2023, "percent", 4);
    expect(html).toContain('M0 20L76 20L152 20');
    expect(html).toContain("2015 · 62,5 %");
    expect(html).not.toMatch(/NaN|Infinity/);
  });

  it("no dibuixa cap tendència a partir d’un sol exercici o amb un final desfasat", () => {
    const serie = [{any: 2024, valor: 2}, {any: 2025, valor: 1.5}];
    expect(tendenciaFitxa(serie, 2024, "aigua")).toBe("");
    expect(tendenciaFitxa(serie, 2026, "aigua")).toBe("");
    expect(tendenciaFitxa(serie, 2025, "aigua")).toContain("1,50 €/m³");
  });
});

describe("comparació de dos exercicis", () => {
  it("manté un origen comú amb dèficit, estalvi o dos zeros", () => {
    const [abans, ara] = barresMandat(-25, 50, true);
    expect(abans).toContain("--zero:20%;--inici:0%;--valor:20%");
    expect(ara).toContain("--zero:20%;--inici:20%;--valor:40%");
    expect(barresMandat(-8, -4, false)[1]).toContain("--zero:100%;--inici:50%;--valor:50%");
    for (const b of barresMandat(0, 0, false)) expect(b).toContain("--zero:0%;--inici:0%;--valor:0%");
  });
  it("posa els imports en una escala comuna i conserva l’escala percentual", () => {
    expect(barresMandat(200, 400, false)[0]).toContain("--valor:50%");
    expect(barresMandat(20, 40, true)[0]).toContain("--valor:20%");
  });
});
