import { describe, expect, it } from "vitest";
import type { Els947Row } from "./els947";
import { renderVeinsTria } from "./radiografia";

describe("les barres de la comparativa de veïns", () => {
  const bcn = { n: "Barcelona", s: "barcelona", d: 200, ibi: 600, pt: 60.5 } as Els947Row;
  const vei = { n: "Esplugues de Llobregat", s: "esplugues-de-llobregat", d: 800, ibi: 300, pt: 70 } as Els947Row;

  it("compara els euros amb el màxim de cada columna i la participació amb el 100 %", () => {
    const html = renderVeinsTria(bcn.s, bcn.n, [bcn, vei]);
    expect(html).toContain("--ref-deute:25%;--ref-ibi:100%;--ref-participacio:60.5%;");
    expect(html).toContain("--vn-deute:100%;--vn-ibi:50%;--vn-participacio:70%;");
    for (const limit of ["800 €", "600 €", "100 %"]) expect(html).toContain(`0 – ${limit}`);
  });

  it("conserva els zeros, omet les referències absents i admet columnes senceres a zero", () => {
    const html = renderVeinsTria(bcn.s, bcn.n, [{ ...bcn, d: 0, ibi: null }, { ...vei, d: 0 }]);
    expect(html).toContain("--ref-deute:0%");
    expect(html).not.toContain("--ref-ibi:");
    expect(html).toContain("No consta");
    expect(html).not.toMatch(/NaN|Infinity|0 – 0 €/);
  });

  it("deixa els valors numèrics a punt per ordenar i cap control inactiu sense JavaScript", () => {
    const html = renderVeinsTria(bcn.s, bcn.n, [bcn, { ...vei, d: 0, ibi: null, pt: 58.2 }]);
    expect(html).toContain('data-valors="0;;58.2"');
    expect(html).not.toContain("<button");
  });
});
