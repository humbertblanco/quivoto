import { describe, expect, it } from "vitest";
import { pleHistoric } from "./ple-historic";

const punt = {
  year: 1979, seats: 27, totalVotes: 85646, candidatures: 13,
  winner: { sigles: "PSUC", seats: 12, votes: 33000 }, winnerFamily: "comuns",
  families: { comuns: 12, ciu: 3, psc: 10, local: 2 },
};

describe("el ple de la cronologia", () => {
  it("fa servir la família històrica de cada elecció i compta tots els seients", () => {
    expect(pleHistoric(punt)).toEqual({
      per: "families", color: "#662483",
      altres: [
        { nom: "PSC", regidories: 10, color: "#d00c3c" },
        { nom: "CiU", regidories: 3, color: "#18307b" },
        { nom: "Llistes locals", regidories: 2, color: "#8b8b8b" },
      ],
    });
  });
  it("no confon la candidatura guanyadora amb totes les llistes locals", () => {
    const resultat = pleHistoric({ ...punt, winner: { ...punt.winner, sigles: "AC" },
      winnerFamily: "local", families: { local: 14, psc: 13 } });
    expect(resultat?.color).toBe("#8b8b8b");
    expect(resultat?.altres[1]?.regidories).toBe(2);
  });
  it("prioritza la marca oficial quan coincideixen llista, any i regidories", () => {
    const resultat = pleHistoric({ ...punt, year: 2023, winner: { ...punt.winner, sigles: "JUNTS-ERC-AM" } }, {
      totalVotes: 85646, seats: 27, candidatures: [
        { sigles: "JUNTS-ERC-AM", brandId: "erc", color: null, votes: 33000, seats: 12, share: 38 },
        { sigles: "CUP-AMUNT", brandId: "cup", color: null, votes: 32000, seats: 10, share: 37 },
        { sigles: "Veïns", brandId: "local", color: "#9DC5C2", votes: 20646, seats: 5, share: 25 },
      ],
    });
    expect(resultat).toEqual({ per: "candidatures", color: "#ffb232", altres: [
      { nom: "CUP-AMUNT", color: "#d8d000", regidories: 10 },
      { nom: "Veïns", color: "#9DC5C2", regidories: 5 },
    ] });
  });
  it("no dibuixa un ple buit ni un repartiment que no suma", () => {
    expect(pleHistoric({ ...punt, seats: 0 })).toBeNull();
    expect(pleHistoric({ ...punt, seats: 28 })).toBeNull();
    expect(pleHistoric({ ...punt, winner: null })).toBeNull();
    expect(pleHistoric(punt, { totalVotes: 0, seats: 0, candidatures: [] })?.per).toBe("families");
  });
});
