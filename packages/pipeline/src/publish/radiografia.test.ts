import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CAPITOLS_FITXA,
  colorDeCandidatura,
  descripcioMunicipi,
  pastillesContext,
  renderEn30Segons,
  renderEscombraries,
  renderQuantGasta,
  renderQuePaga,
  renderQuiHiViu,
  renderComparat,
  renderContractacio,
  renderPapers,
  renderPerSobre,
  renderRadiografia,
  dataDeLesDades,
  renderSous,
  renderTrajectoria,
  renderVeinsTria,
  titolMunicipi,
  avaluaParitat,
  fraseCanviDelPle,
  pleDel2027,
  type RadiografiaData,
} from "./radiografia";
import { adjacenciaMunicipal } from "./veins";
import type { Els947Row } from "./els947";
import { DESCRIPCIO_MAXIMA, TITOL_MAXIM } from "./seo";
import { ensDeProva, membreDeProva } from "./ens-prova-enllacos";
import { RADIOGRAFIA_CSS } from "./estil";
import { FONT_SSB_PERSONES, type ServeisSocialsDesats } from "../jobs/j42-serveis-ens";
import {
  LLICENCIA_INTERIOR, NOTA_COMPETENCIES, NOTA_FETS_CONEGUTS, NOTA_LLINDAR,
} from "../jobs/j29-criminalitat";

/**
 * Els blocs nous de la fitxa, provats amb dades inventades però amb la forma
 * exacta que desen J15, J18 i J19.
 *
 * Les xifres de població són les de Sabadell que surten citades a J18, perquè
 * són l'exemple que va motivar la regla: 34.062 persones de nacionalitat
 * estrangera i 46.870 nascudes a l'estranger, 12.808 de diferència al mateix
 * poble el mateix any. Si un dia algú «simplifica» el bloc i en treu una xifra
 * sola, aquestes proves han de petar.
 */

const CENS_2025 = 224_092;

const variacio = (desDe: number, fins: number, inici: number, final: number) => ({
  desDe,
  fins,
  inici,
  final,
  diferencia: Math.round((final - inici) * 1000) / 1000,
  percentual: inici === 0 ? null : Math.round((1000 * (final - inici)) / inici) / 10,
  anys: fins - desDe,
  diferenciaAnual: Math.round(((final - inici) / (fins - desDe)) * 1000) / 1000,
  percentualAnual: inici === 0 ? null : Math.round((1000 * (final - inici)) / inici / (fins - desDe)) / 10,
});

const enllac = (taula: string, titol: string) => ({
  taula,
  titol,
  href: `https://www.idescat.cat/emex/?id=081871#${taula}`,
});

const indicador = (
  clau: string,
  etiqueta: string,
  unitat: "persones" | "%" | "anys",
  compta: string,
  valor: number,
  extra: Partial<Record<string, unknown>> = {},
) => ({
  clau,
  etiqueta,
  unitat,
  compta,
  taula: "censph/5992/5987",
  emex: "t195",
  decimals: unitat === "persones" ? 0 : 1,
  darrerAny: 2025,
  valor,
  serie: [
    { any: 2023, valor: valor * 0.97 },
    { any: 2025, valor },
  ],
  mandat: null,
  mandatAnterior: null,
  mandatDelGrup: null,
  comparacio: null,
  enllac: enllac("t195", etiqueta),
  catalunya: null,
  ...extra,
});

function poblacio(): NonNullable<RadiografiaData["poblacio"]> {
  return {
    font: {
      organisme: "Institut d'Estadística de Catalunya (Idescat)",
      llicencia: {
        organisme: "Institut d'Estadística de Catalunya (Idescat)",
        condicions: "https://www.idescat.cat/dev/api/condicions/",
        literal: "Heu de reconèixer l'origen de les dades…",
        obliga:
          "Cada xifra s'ha de presentar amb l'enllaç que ha donat l'API, tal com l'ha donat.",
      },
      taules: [
        { taula: "censph/5992/5987", nom: "Població per nacionalitat", font: "Idescat", actualitzat: "2026-02-10" },
      ],
      enllacosMunicipi: [
        enllac("t195", "Població. Xifres oficials"),
        enllac("t75", "Població per nacionalitat"),
        enllac("t68", "Població per lloc de naixement"),
        enllac("t25", "Població per grups d'edat"),
        enllac("t197", "Població resident a l'estranger"),
      ],
    },
    context: {
      decideixLAjuntament: false,
      nota:
        "Un ajuntament no decideix qui neix, qui mor ni qui es muda. Aquestes xifres descriuen el " +
        "poble, no la gestió del consistori.",
    },
    mandat: { desDe: 2023, anterior: 2019 },
    darrerAny: 2025,
    indicadors: [
      // Els anys que J18 demana de debò del padró: els tres inicis de mandat i
      // la sèrie recent. Els del mig no hi són perquè no es demanen, no perquè
      // l'Idescat no els publiqui —el padró hi és des del 1998—, i la fitxa ho
      // ha de dir així. Si algú allarga SERIE_PADRO, aquesta prova ha de canviar.
      indicador("padroHabitants", "Persones empadronades", "persones",
        "Persones inscrites al padró municipal d'habitants a 1 de gener. Compta empadronats, no residents.",
        224_512, { emex: null, enllac: null, serie: [
          { any: 2015, valor: 207_814 },
          { any: 2019, valor: 213_644 },
          { any: 2021, valor: 216_204 },
          { any: 2022, valor: 218_100 },
          { any: 2023, valor: 220_312 },
          { any: 2024, valor: 222_400 },
          { any: 2025, valor: 224_512 },
        ] }),
      // El cens arrenca el 2021 i abans no existeix: és el motiu pel qual els
      // percentatges d'aquest bloc no poden anar més enrere.
      indicador("censHabitants", "Població censada", "persones",
        "Població resident segons el Cens de població anual de l'INE a 1 de gener.",
        CENS_2025, {
          mandat: variacio(2023, 2025, 216_204, CENS_2025),
          mandatDelGrup: { fins: 2025, diferencia: 1_240, percentual: 2.1, municipis: 22 },
          serie: [
            { any: 2021, valor: 214_900 },
            { any: 2022, valor: 217_800 },
            { any: 2023, valor: 216_204 },
            { any: 2024, valor: 221_050 },
            { any: 2025, valor: CENS_2025 },
          ],
        }),
      indicador("nacionalitatEstrangera", "Persones de nacionalitat estrangera", "persones",
        "Persones que no tenen la nacionalitat espanyola. NO és el mateix que haver nascut fora.",
        34_062, { emex: "t75", enllac: enllac("t75", "Població per nacionalitat") }),
      indicador("pctNacionalitatEstrangera", "Pes de la població de nacionalitat estrangera", "%",
        "Persones sense nacionalitat espanyola sobre el total de població censada.",
        15.2, { emex: "t75", enllac: enllac("t75", "Població per nacionalitat"),
          catalunya: { valor: 17.4, mandat: null },
          serie: [
            { any: 2021, valor: 12.7 },
            { any: 2022, valor: 13.3 },
            { any: 2023, valor: 13.9 },
            { any: 2024, valor: 14.6 },
            { any: 2025, valor: 15.2 },
          ] }),
      indicador("nascutsAEstranger", "Persones nascudes a l'estranger", "persones",
        "Persones nascudes fora d'Espanya, tinguin la nacionalitat que tinguin. NO és el mateix que ser estranger.",
        46_870, { emex: "t68", enllac: enllac("t68", "Població per lloc de naixement") }),
      indicador("pctNascutsAEstranger", "Pes de la població nascuda a l'estranger", "%",
        "Persones nascudes fora d'Espanya sobre el total de població censada.",
        20.9, { emex: "t68", enllac: enllac("t68", "Població per lloc de naixement"),
          catalunya: { valor: 22.6, mandat: null },
          serie: [
            { any: 2021, valor: 18.4 },
            { any: 2022, valor: 19.3 },
            { any: 2023, valor: 19.8 },
            { any: 2024, valor: 20.4 },
            { any: 2025, valor: 20.9 },
          ] }),
      indicador("pct65iMes", "Pes de la població de 65 anys o més", "%",
        "Persones de 65 anys o més sobre el total de població censada, tal com ho calcula l'Idescat.",
        18.9, { emex: "t25", enllac: enllac("t25", "Població per grups d'edat"),
          mandat: variacio(2023, 2025, 18.3, 18.9),
          mandatDelGrup: { fins: 2025, diferencia: 0.4, percentual: 2.2, municipis: 22 },
          catalunya: { valor: 19.7, mandat: null } }),
      indicador("pct0a15", "Pes de la població de 0 a 15 anys", "%",
        "Persones de 0 a 15 anys sobre el total de població censada, tal com ho calcula l'Idescat.",
        16.4, { emex: "t25", enllac: enllac("t25", "Població per grups d'edat"),
          mandat: variacio(2023, 2025, 17.2, 16.4),
          mandatDelGrup: { fins: 2025, diferencia: -0.5, percentual: -2.9, municipis: 22 },
          catalunya: { valor: 15.9, mandat: null },
          serie: [
            { any: 2021, valor: 18.4 },
            { any: 2022, valor: 17.8 },
            { any: 2023, valor: 17.2 },
            { any: 2024, valor: 16.8 },
            { any: 2025, valor: 16.4 },
          ] }),
      indicador("edatMitjana", "Edat mitjana", "anys",
        "Edat mitjana de la població censada, calculada per l'Idescat.",
        42.6, { emex: "t25", enllac: enllac("t25", "Població per grups d'edat"),
          catalunya: { valor: 43.1, mandat: null } }),
      indicador("infants0a2", "Infants de 0 a 2 anys", "persones",
        "Suma de les persones de 0, 1 i 2 anys. És la població a qui van adreçades les llars d'infants.",
        5_412, { emex: "t25", enllac: enllac("t25", "Població per grups d'edat"),
          mandat: variacio(2023, 2025, 5_820, 5_412),
          mandatDelGrup: { fins: 2025, diferencia: -180, percentual: -3.1, municipis: 22 } }),
      indicador("de85iMes", "Persones de 85 anys o més", "persones",
        "Suma dels trams de 85 a 89, de 90 a 94, de 95 a 99 i de 100 anys o més.",
        7_104, { emex: "t25", enllac: enllac("t25", "Població per grups d'edat"),
          mandat: variacio(2023, 2025, 6_780, 7_104),
          mandatDelGrup: { fins: 2025, diferencia: 210, percentual: 3.8, municipis: 22 } }),
      indicador("residentsAEstranger", "Persones empadronades que viuen a l'estranger", "persones",
        "Espanyols inscrits al padró d'aquest municipi que resideixen a l'estranger (CERA).",
        3_190, { emex: "t197", enllac: enllac("t197", "Població resident a l'estranger") }),
    ],
    divergencia: {
      any: 2025,
      poblacio: CENS_2025,
      nacionalitatEstrangera: 34_062,
      nascutsAEstranger: 46_870,
      pctNacionalitatEstrangera: 15.2,
      pctNascutsAEstranger: 20.9,
      persones: 12_808,
      mesGran: "lloc de naixement",
      nota:
        "Són dos recomptes de coses diferents, no dues estimacions de la mateixa cosa. Ni la suma " +
        "ni la resta de tots dos vol dir res.",
    },
    creuament: {
      any: 2025,
      nascutsForaAmbNacionalitatEspanyola: 15_780,
      estrangersNascutsAEspanya: 2_970,
      desquadrament: -2,
      arrodonit: true,
      nota: "Xifres derivades de la taula creuada, que l'Idescat publica arrodonida.",
    },
    padroContraCens: {
      any: 2025,
      padro: 224_512,
      cens: CENS_2025,
      persones: 420,
      percentual: 0.2,
      divergeix: false,
      nota: "El padró compta persones empadronades i el cens estima qui hi resideix.",
    },
  };
}

function aigua(over: Partial<NonNullable<RadiografiaData["preuAigua"]>> = {}): NonNullable<
  RadiografiaData["preuAigua"]
> {
  return {
    font: { dataActualitzacio: "2026-01-15", peu: "Agència Catalana de l'Aigua" },
    darrerAny: 2025,
    serie: [
      {
        any: 2023, subministrament: 1.4, canon: 0.654, clavegueram: 0, municipal: 1.4,
        total: 2.054, rebutSencer: false, tarifaSocial: true, dataRevisio: "2024-03-01",
      },
      {
        any: 2025, subministrament: 1.5, canon: 0.654, clavegueram: 0, municipal: 1.5,
        total: 2.154, rebutSencer: false, tarifaSocial: true, dataRevisio: "2024-03-01",
      },
    ],
    preu: { subministrament: 1.5, canon: 0.654, clavegueram: 0, municipal: 1.5, total: 2.154 },
    comparable: "subministrament",
    rebutSencer: false,
    avisRebut:
      "El total no inclou el clavegueram i la depuració: aquest municipi no els calcula sobre el " +
      "consum d'aigua. Per comparar amb altres municipis cal fer servir el preu del subministrament.",
    dataRevisio: "2024-03-01",
    interpretable: { valida: true, motiu: null, anyRevisio: 2024 },
    mandat: {
      subministrament: variacio(2023, 2025, 1.4, 1.5),
      municipal: variacio(2023, 2025, 1.4, 1.5),
      total: variacio(2023, 2025, 2.054, 2.154),
    },
    mandatDelGrup: {
      subministrament: { mediana: 4.8, municipis: 18 },
      municipal: { mediana: 4.8, municipis: 18 },
      nota: "Mediana de la mateixa variació als municipis de la mateixa mida.",
    },
    comparacio: {
      grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 22 },
      percentil: 41,
      mediana: 1.612,
    },
    canon: {
      ara: 0.654,
      variacio: null,
      nota:
        "El cànon de l'aigua el fixa la Generalitat, no l'ajuntament: és idèntic el 2023 i el 2025 " +
        "a 913 dels 947 municipis i no compta com a decisió municipal.",
    },
    gestio: {
      subministrament: "Indirecta", clavegueram: "Directa", gestora: "CASSA",
      canvis: [], etiquetes: {},
    },
    tarifaSocial: {
      ara: true, desDe: 2018, creadaAquestMandat: false,
      nota:
        "Una casella buida no està definida al full de l'ACA: no vol dir que el municipi no tingui " +
        "tarifa social, vol dir que la font no ho diu.",
    },
    ...over,
  };
}

function ibi(over: Partial<NonNullable<RadiografiaData["rebutIbi"]>> = {}): NonNullable<
  RadiografiaData["rebutIbi"]
> {
  return {
    font: {
      nom: "Impost de béns immobles de naturalesa urbana (IBI), taula 173",
      organisme: "Idescat, a partir de la Direcció General del Cadastre",
      url: "https://www.idescat.cat/emex/?id=081871#h173",
      llicencia: "Cal enllaçar la pàgina de l'Idescat al costat de la xifra.",
    },
    darrerAny: 2025,
    base: "Rebut mitjà = quota íntegra dividida pels rebuts. No és el tipus impositiu.",
    serie: [
      { any: 2023, provisional: false, valoracio: 2003, rebuts: 118_400, baseImposable: null, quota: null, rebutMitja: 342.1 },
      { any: 2025, provisional: true, valoracio: 2003, rebuts: 119_260, baseImposable: null, quota: null, rebutMitja: 361.7 },
    ],
    rebutMitja: 361.7,
    rebuts: 119_260,
    provisional: true,
    mandat: variacio(2023, 2025, 342.1, 361.7),
    mandatAnterior: null,
    mandatDelGrup: { mediana: 3.9, municipis: 19 },
    comparacio: {
      grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 23 },
      percentil: 58,
      mediana: 348.2,
    },
    revaloracio: { dins: false, anysDeCanvi: [], valoracions: [2003] },
    publicable: true,
    motius: [],
    ...over,
  };
}

function despesa(): NonNullable<RadiografiaData["despesaProgrames"]> {
  const punt = (any: number, perHabitant: number | null, liquidacio = true) => ({
    any,
    liquidacio,
    total: perHabitant === null ? null : Math.round(perHabitant * CENS_2025),
    perHabitant,
    part: perHabitant === null ? null : 6.2,
    habitants: CENS_2025,
  });
  return {
    font: {
      dataset: "liquidacio-programes",
      nom: "Liquidació del pressupost per programes",
      organisme: "Consorci AOC, a partir de les liquidacions dels ens locals",
      portal: "dadesobertes.seu-e.cat",
      classificacio: "Classificació funcional, grups de programa (nivell 3)",
    },
    anys: [2019, 2020, 2021, 2022, 2023, 2024, 2025],
    darrerAny: 2025,
    anyComparable: 2024,
    // El 2023 no s'ha liquidat: no és un zero, és un forat, i la sèrie l'ha de
    // dibuixar com un forat. La resta és la sèrie sencera des del 2019.
    anysSenseLiquidacio: [2023],
    total: [
      { any: 2019, total: 240_818_900, perHabitant: 1075, fiable: true },
      { any: 2020, total: 233_055_680, perHabitant: 1040, fiable: true },
      { any: 2021, total: 251_783_320, perHabitant: 1124, fiable: true },
      { any: 2022, total: 259_770_540, perHabitant: 1159, fiable: true },
      { any: 2024, total: 265_101_320, perHabitant: 1183, fiable: true },
      { any: 2025, total: 268_910_400, perHabitant: 1200, fiable: true },
    ],
    programes: [
      {
        codi: "1602",
        nom: "Escombraries i residus",
        nomOrigen: "Recollida, gestió i tractament de residus",
        perque:
          "Quants diners costa recollir les escombraries, que és la despesa que tothom paga per " +
          "taxa i tothom veu passar pel carrer.",
        relatedFix: undefined,
        relacionatAmb: { kind: "residus", camp: "serie[].taxaSelectiva" },
        serie: [punt(2023, 71.2), punt(2024, 78.4), punt(2025, 84.9)],
        darrer: punt(2025, 84.9),
        mandat: variacio(2023, 2025, 71.2, 84.9),
        mandatDelGrup: { fins: 2025, diferencia: 8.1, percentual: 11.4, municipis: 20 },
        mandatAnterior: null,
        comparacio: { percentil: 62, mediana: 79.4, ambDada: 21 },
        cobertura: { ambImport: 830, ambZero: 115, ambLiquidacio: 945 },
      } as unknown as NonNullable<RadiografiaData["despesaProgrames"]>["programes"][number],
      {
        codi: "1502",
        nom: "Habitatge",
        nomOrigen: "Habitatge",
        perque: "552 dels 945 ajuntaments no hi destinen ni un euro mentre el lloguer puja.",
        relacionatAmb: { kind: "habitatge", camp: "serie[].preu" },
        serie: [punt(2023, 4.1), punt(2024, 6.8), punt(2025, 9.3)],
        darrer: punt(2025, 9.3),
        mandat: variacio(2023, 2025, 4.1, 9.3),
        mandatDelGrup: { fins: 2025, diferencia: 0.9, percentual: 14.2, municipis: 20 },
        mandatAnterior: null,
        comparacio: { percentil: 88, mediana: 5.1, ambDada: 19 },
        cobertura: { ambImport: 393, ambZero: 552, ambLiquidacio: 945 },
      } as unknown as NonNullable<RadiografiaData["despesaProgrames"]>["programes"][number],
    ],
    grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambLiquidacio: 21 },
    mandat: { actual: 2023, anterior: 2019 },
    base: "Obligacions reconegudes netes, en euros corrents i sense descomptar la inflació.",
    zeroIBuit:
      "«liquidacio: false» vol dir que aquell exercici encara no s'ha liquidat i no en sabem res. " +
      "Un import de 0 € vol dir que l'ajuntament ha presentat els comptes i no hi ha destinat cap euro.",
  };
}

/**
 * El que desa J8 a «spending»: el repartiment per àrees i, sobretot, la mediana
 * del total als municipis de la mateixa mida. Sense aquesta mediana la xifra
 * gran del bloc no es pot jutjar, i per això la prova la porta.
 */
function gasta(over: Partial<NonNullable<RadiografiaData["spending"]>> = {}): NonNullable<
  RadiografiaData["spending"]
> {
  return {
    year: 2025,
    areas: [
      { label: "Serveis públics bàsics", perHead: 430, total: 96_359_560, share: 35.8 },
      { label: "Administració general", perHead: 320, total: 71_709_440, share: 26.7 },
      { label: "Educació, cultura i esport", perHead: 250, total: 56_023_000, share: 20.8 },
      { label: "Protecció i promoció social", perHead: 200, total: 44_818_400, share: 16.7 },
    ],
    totalPerHead: 1200,
    medians: {},
    grup: { etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 21 },
    medianesGrup: null,
    totalMediaGrup: 1050,
    poblacio: CENS_2025,
    autofinancament: { pct: 58, medianaGrup: 54 },
    ...over,
  };
}

function residus(): NonNullable<RadiografiaData["residus"]> {
  return {
    darrerAny: 2024,
    taxaSelectiva: 48.6,
    kgHabAny: 512,
    serie: [
      { any: 2023, taxaSelectiva: 41.2, kgHabAny: 521 },
      { any: 2024, taxaSelectiva: 48.6, kgHabAny: 512 },
    ],
    mandat: variacio(2023, 2024, 41.2, 48.6),
    mandatDelGrup: { diferencia: 4.9, percentual: 11.1, municipis: 20 },
    comparacio: { percentil: 70, mediana: 44.1, grup: "de més de 50.000 habitants" },
  };
}

/** Els comptes de J8, amb el deute al percentil 40 del seu grup. */
function finances(): NonNullable<RadiografiaData["finances"]> {
  const punt = (year: number, debtPerHead: number) => ({
    year, debtPerHead, netSavingPct: 8.2, financialLoadPct: 4.1, investmentPerHead: 120,
    investmentExecutionPct: 61, personnelPct: 38, paymentDays: 28, investmentUnspent: 4_000_000,
  });
  return {
    year: 2025,
    indicators: [
      { key: "deute-habitant", label: "Deute per habitant", value: 450, unit: "euros", level: "bo", note: "deute viu" },
    ],
    debtSeries: [
      { year: 2019, perHead: 620 }, { year: 2021, perHead: 560 }, { year: 2023, perHead: 500 }, { year: 2025, perHead: 450 },
    ],
    comparison: [
      { key: "deute-habitant", value: 450, lowerIsBetter: true, groupLabel: "de més de 50.000 habitants", groupSize: 23, median: 520, percentile: 40, rank: null, floorShare: null },
      { key: "estalvi-net", value: 8.2, lowerIsBetter: false, groupLabel: "de més de 50.000 habitants", groupSize: 23, median: 6, percentile: 70, rank: null, floorShare: null },
      { key: "pmp", value: 28, lowerIsBetter: true, groupLabel: "de més de 50.000 habitants", groupSize: 23, median: 32, percentile: 35, rank: null, floorShare: null },
    ],
    points: [punt(2023, 500), punt(2024, 470), punt(2025, 450)],
    mandates: [
      { id: "2023-2027", label: "2023-2027", years: [2023, 2024, 2025], expected: 4, first: punt(2023, 500), last: punt(2025, 450), delta: {}, investmentUnspentTotal: 12_000_000 },
    ],
    bands: [{ id: "2023-2027", from: 2023, to: 2027, mayor: "Marta Farrés", party: "PSC" }],
    group: { label: "de més de 50.000 habitants", size: 23 },
    incomeCurrent: 250_000_000,
    population: CENS_2025,
  };
}

/** El govern de Sabadell: la llista més votada, amb majoria absoluta. */
function govern(over: Partial<NonNullable<RadiografiaData["government"]>> = {}): NonNullable<RadiografiaData["government"]> {
  return {
    mayorName: "Marta Farrés Falgueras", mayorPartyRaw: "PSC-CP", mayorSigles: "PSC-CP", mayorSeats: 14,
    winnerSigles: "PSC-CP", winnerSeats: 14, totalSeats: 27, majority: 14,
    winnerHasMajority: true, winnerGoverns: true,
    effectiveParties: 3.2, mayorMatchMethod: "exact", mayorMatchConfidence: 1,
    ...over,
  };
}

/** Els tipus que vota el ple, tal com els desa J8: sense cap mediana que compti. */
function taxes(): NonNullable<RadiografiaData["taxes"]> {
  return {
    year: 2025,
    taxes: {
      ibi: { label: "Tipus general d'IBI urbà", value: 0.52, unit: "%" },
      iae: { label: "Coeficient de l'IAE", value: 1.3, unit: "" },
      ivtm: { label: "Impost de vehicles, turisme de 12 a 16 CV", value: 120.5, unit: "€" },
      cadastre: { label: "Última revisió cadastral", value: 2003, unit: "any" },
    },
    medians: {},
  };
}

function fitxa(over: Partial<RadiografiaData> = {}): RadiografiaData {
  return {
    municipality: {
      id: 1, name: "Sabadell", slug: "sabadell", comarca: "Vallès Occidental",
      provincia: "Barcelona", population: CENS_2025, councilSeats: 27,
      electoralSystem: "llistes tancades", minutesCount: 24, minutesLastDate: "2026-06-30",
    } as unknown as RadiografiaData["municipality"],
    results: {},
    government: null, parity: null, mayors: null, finances: null, history: null,
    taxes: null, transparency: null, singleList: false, revenue: null, spending: null,
    services: null, councilChanges: null, councillors: [], carrecs: null, mocions: null,
    residus: residus(), habitatge: null,
    poblacio: poblacio(), riquesa: null, criminalitat: null, preuAigua: aigua(), rebutIbi: ibi(), despesaProgrames: despesa(),
    costGovern: null, transparenciaRetribucions: null, carrecsAcumulats: null, contractacio: null,
    retribucions: null, sousDiputacions: null, sousConsells: null, imatges: null,
    continuitat: null, votPerdut: null, ordenances: null, cartipas: null, organismes: null,
    amb: null, participation: [], issues: [], generatedAt: "29 d'agost del 2026",
    ...over,
  };
}

describe("qui hi viu", () => {
  const html = renderQuiHiViu(poblacio());

  it("ensenya les dues xifres d'origen i la diferència, sense inventar-ne cap tercera", () => {
    expect(html).toContain("34.062");
    expect(html).toContain("46.870");
    expect(html).toContain("12.808");
    // La suma i la resta no existeixen: cap xifra barrejada no pot sortir mai.
    expect(html).not.toContain("80.932"); // 34.062 + 46.870
    expect(html).not.toMatch(/immigra/i);
  });

  it("diu de cada xifra què compta, amb el text literal de la mètrica", () => {
    expect(html).toContain("Persones que no tenen la nacionalitat espanyola");
    expect(html).toContain("Persones nascudes fora d'Espanya, tinguin la nacionalitat que tinguin");
  });

  it("explica la divergència amb la taula creuada", () => {
    expect(html).toContain("15.780");
    expect(html).toContain("2.970");
  });

  it("diu al costat que això no ho decideix l'ajuntament, no al peu", () => {
    const posicioContext = html.indexOf("no ho decideix l'ajuntament");
    expect(posicioContext).toBeGreaterThan(-1);
    // Va abans de la primera xifra d'origen: si es llegís després, ja s'hauria
    // llegit com un mèrit o com una culpa.
    expect(posicioContext).toBeLessThan(html.indexOf("34.062"));
  });

  it("mostra l'enllaç de l'Idescat de cada municipi, que la llicència obliga", () => {
    expect(html).toContain("https://www.idescat.cat/emex/?id=081871#t75");
    expect(html).toContain("https://www.idescat.cat/emex/?id=081871#t68");
    expect(html).toContain("https://www.idescat.cat/dev/api/condicions/");
  });

  it("no publica res si aquest municipi no té cap enllaç de l'Idescat", () => {
    const sense = poblacio();
    sense.font.enllacosMunicipi = [];
    expect(renderQuiHiViu(sense)).toBe("");
  });

  it("porta l'estructura d'edats que sí que té conseqüències municipals", () => {
    expect(html).toContain("infants de 0 a 2 anys");
    expect(html).toContain("5.412");
    expect(html).toContain("de 85 anys o més");
    expect(html).toContain("7.104");
    expect(html).toContain("65 anys o més");
    expect(html).toContain("3.190"); // residents a l'estranger
    // Els tres recomptes van en una línia, cadascun amb el seu enllaç.
    const linia = html.slice(html.indexOf('class="nota-linia tambe"'), html.indexOf("</p>", html.indexOf('class="nota-linia tambe"')));
    expect(linia.match(/class="font-idescat"/g)?.length).toBe(3);
  });

  it("són dues tires amb espurna (tres amb la renda), una taula d'edats i una sola lletra petita", () => {
    expect(html).toContain('<ul class="tires gent-tires">');
    // Eren cinc en una graella que s'omplia sola i a escriptori sortien totes
    // en una fila: ara les edats van a la taula i a la graella queden quants
    // hi viuen i d'on venen (i quant guanyen, quan hi ha renda).
    expect(html.match(/<li class="tira">/g)?.length).toBe(2);
    expect(html).toContain('<span class="etq">Empadronats</span>');
    expect(html).not.toContain('<span class="etq">Edat mitjana</span>');
    // Cada tira porta el seu enllaç de l'Idescat, que la llicència obliga.
    const tires = html.slice(html.indexOf('<ul class="tires'), html.indexOf("</ul>", html.indexOf('<ul class="tires')));
    expect(tires.match(/class="font-idescat"/g)?.length).toBe(2);
    expect(html.match(/<details class="nota">/g)?.length).toBe(1);
    // I la sèrie gran del padró ja no hi és.
    expect(html).not.toContain('class="grafic serie');
  });

  it("les edats són una taula: una fila per tram, i cap dada de les tessel·les d'abans no s'ha perdut", () => {
    const taula = html.slice(html.indexOf('<table class="edats">'), html.indexOf("</table>"));
    expect(taula).toContain("<caption>Les edats, el 2025: el pes de cada tram sobre la població censada</caption>");
    // Les columnes: aquí, la sèrie, Catalunya, el mandat i els de la seva mida.
    expect(taula).toContain('<th scope="col">Aquí</th>');
    expect(taula).toContain('<th scope="col">Des del 2021</th>');
    expect(taula).toContain('<th scope="col">A tot Catalunya</th>');
    expect(taula).toContain('<th scope="col">Del 2023 al 2025</th>');
    expect(taula).toContain('<th scope="col">Als 22 de la seva mida</th>');
    // Les files, amb el nom curt: el títol ja diu que són pesos.
    expect(taula).toContain('<th scope="row">De 0 a 15 anys</th>');
    expect(taula).toContain('<th scope="row">De 65 anys o més</th>');
    expect(taula).toContain('<th scope="row">Edat mitjana</th>');
    // La xifra d'ara, la de Catalunya, el canvi i el dels seus: el que deia la tessel·la.
    expect(taula).toContain('<td class="aqui">16,4 %</td>');
    expect(taula).toContain("<td>15,9 %</td>");
    expect(taula).toContain("<td>−0,8 punts</td>");
    expect(taula).toContain("<td>−0,5 punts</td>");
    expect(taula).toContain('<td class="aqui">42,6 anys</td>');
    // L'espurna del tram de 0 a 15 hi és, amb els mateixos punts; el tram
    // sense sèrie ho diu i no dibuixa res.
    expect(taula).toContain('class="espurna"');
    expect(taula).toContain("sense sèrie");
    // Sota la taula, l'enllaç de l'Idescat que la llicència obliga, un cop per taula.
    const fonts = html.slice(html.indexOf('class="nota-linia fonts-edats"'), html.indexOf("</p>", html.indexOf('class="nota-linia fonts-edats"')));
    expect(fonts.match(/class="font-idescat"/g)?.length).toBe(1);
    expect(fonts).toContain("https://www.idescat.cat/emex/?id=081871#t25");
    // I el «què compta» de cada fila, literal, a la lletra petita.
    expect(html).toContain("Les edats, què compta cada fila:");
    expect(html).toContain("Persones de 0 a 15 anys sobre el total de població censada, tal com ho calcula l'Idescat.");
    expect(html).toContain("Edat mitjana de la població censada, calculada per l'Idescat.");
  });

  it("posa el canvi del mandat amb el dels municipis de la seva mida al costat", () => {
    expect(html).toContain("22 municipis de la seva mida");
    // A la taula de les edats, el canvi d'aquí i el dels seus són dues
    // columnes de la mateixa fila: −0,8 punts aquí, −0,5 als 22 de la seva mida.
    expect(html).toContain('<th scope="col">Als 22 de la seva mida</th>');
    expect(html).toMatch(/<td>−0,8 punts<\/td>\s*<td>−0,5 punts<\/td>/);
  });
});

describe("qui hi viu: percentatges i tants anys com en tenim", () => {
  const html = renderQuiHiViu(poblacio());

  it("la xifra gran de l'origen és el percentatge, i el recompte queda a sota", () => {
    // Un recompte no es pot comparar amb res: ni amb el poble del costat ni amb
    // el mateix poble fa quatre anys, que tenia una altra població.
    expect(html).toContain('<span class="xifra">15,2 %</span>');
    // La segona xifra de l'origen viu a la lletra petita, amb el seu pes.
    expect(html).toContain("20,9 %");
    // I el recompte no marxa: és el que hi ha darrere del tant per cent.
    expect(html).toContain("34.062 persones");
    expect(html).toContain("46.870 persones");
  });

  it("l'espurna de l'origen dibuixa el percentatge i no el recompte", () => {
    // En un poble que creix, la línia dels recomptes puja encara que el pes
    // baixi, i llavors el dibuix diu el contrari que la xifra que té a sobre.
    expect(html).toContain("2021, 12,7 %");
    expect(html).toContain("2025, 15,2 %");
    expect(html).not.toContain("2021, 33.040");
  });

  it("l'espurna dels empadronats és la del padró, que és la sèrie que va més enrere", () => {
    const tira = html.slice(html.indexOf('<span class="etq">Empadronats</span>'), html.indexOf("</li>", html.indexOf('<span class="etq">Empadronats</span>')));
    expect(tira).toContain('<span class="xifra">224.512</span>');
    expect(tira).toContain("2015, 207.814");
    expect(tira).toContain("2025, 224.512");
    // El cens hi és al costat, perquè les dues xifres no es confonguin.
    expect(tira).toContain("el cens en compta 224.092");
  });

  it("diu que els anys que falten del padró no els demanem, i que la font els té", () => {
    // La diferència és tota: si es diguessin «anys que la font no publica»,
    // estaríem carregant a l'Idescat una decisió d'ingesta nostra.
    expect(html).toContain("2016, 2017, 2018 i 2020");
    expect(html).toContain("des del 1998");
    expect(html).not.toMatch(/2016[^<]{0,80}la font no publica/);
  });

  it("diu per què els percentatges no poden anar més enrere", () => {
    expect(html).toContain("any a any des del 2021");
    expect(html).toContain("El padró sí que hi va, i és l'única sèrie d'aquest bloc que s'ha pogut allargar");
  });

  it("porta el pes de 0 a 15 anys, que la dada ja tenia i la fitxa no ensenyava", () => {
    expect(html).toContain("De 0 a 15 anys");
    expect(html).toContain("16,4 %");
    // Els pesos van abans dels recomptes: un pes es compara i un recompte no.
    expect(html.indexOf("De 0 a 15 anys")).toBeLessThan(
      html.indexOf("infants de 0 a 2 anys"),
    );
  });
});

/**
 * La renda: J23 desa el rang a Catalunya ja calculat sobre tota la
 * distribució, i la fitxa el diu en paraules al bloc de «Qui hi viu», sempre
 * amb el «no ho decideix l'ajuntament» al costat.
 */
describe("la renda: on cau el poble, dit en paraules", () => {
  const riquesa = (rang = 214): NonNullable<RadiografiaData["riquesa"]> => ({
    font: {
      ine: {
        organisme: "Institut Nacional d'Estadística (INE)",
        conjunt: "Atlas de distribución de renta de los hogares (ADRH)",
        extret: "2026-08-29",
      },
    },
    context: {
      decideixLAjuntament: false,
      nota:
        "Un ajuntament no decideix quant guanya la gent que hi viu. La renda depèn de qui hi viu, de " +
        "què hi treballa i de com va l'economia.",
      sensePostEleccions:
        "La sèrie acaba el 2023, que és l'any en què es va constituir aquest ajuntament.",
    },
    any: 2023,
    cobertura: {
      municipisAmbDada: 927,
      de: 947,
      nota: "L'INE tapa per secret estadístic la renda dels municipis més petits.",
    },
    indicadors: [
      {
        clau: "rendaNetaPersona",
        etiqueta: "Renda neta per persona",
        unitat: "€",
        nota: "Renda neta mitjana per persona.",
        any: 2023,
        valor: 14_500,
        darrerAnyPropi: 2023,
        serie: [
          { any: 2019, valor: 13_100 },
          { any: 2020, valor: 13_050 },
          { any: 2021, valor: 13_600 },
          { any: 2022, valor: 14_000 },
          { any: 2023, valor: 14_500 },
        ],
        variacio: null,
        comparacio: null,
        catalunya: {
          rang,
          de: 927,
          percentil: 77,
          medianaMunicipal: 13_100,
          diferencia: 1_400,
          percentual: 10.7,
          nota: "Mediana dels municipis catalans amb dada, no la renda de Catalunya.",
        },
      },
    ],
  });

  it("la tercera tira diu el lloc a Catalunya en paraules, la font i que no ho decideix l'ajuntament", () => {
    const html = renderQuiHiViu(poblacio(), riquesa());
    expect(html.match(/<li class="tira">/g)?.length).toBe(3);
    expect(html).toContain("Renda neta per persona");
    expect(html).toContain("14.500 €");
    expect(html).toContain("el 214è de 927 municipis amb dada");
    expect(html).toContain("INE, 2023");
    // I el lloc porta a la llista sencera: el rànquing de la renda dels 947.
    expect(html).toContain('<a class="entre-947" href="../../ranquings/#renda">entre els 947</a>');
    expect(html).toContain("Un ajuntament no decideix quant guanya la gent que hi viu");
    // L'espurna dibuixa la sèrie, i la lletra petita diu el que no es veu a la
    // xifra: que la sèrie s'atura l'any de les eleccions, i qui tapa els buits.
    expect(html).toContain("2019, 13.100 €");
    expect(html).toContain("La sèrie acaba el 2023");
    expect(html).toContain("secret estadístic");
    expect(html).toContain("no la renda de Catalunya");
  });

  it("els ordinals s'escriuen com es diuen: el 1r, el 4t, l'11è", () => {
    expect(renderQuiHiViu(poblacio(), riquesa(1))).toContain("el 1r de 927 municipis");
    expect(renderQuiHiViu(poblacio(), riquesa(4))).toContain("el 4t de 927 municipis");
    expect(renderQuiHiViu(poblacio(), riquesa(11))).toContain("l'11è de 927 municipis");
  });

  it("sense la mètrica o sense valor no hi ha tira, i a la fitxa sencera va dins de «Qui hi viu»", () => {
    expect(renderQuiHiViu(poblacio(), null).match(/<li class="tira">/g)?.length).toBe(2);
    const tapat = riquesa();
    tapat.indicadors[0]!.valor = null;
    expect(renderQuiHiViu(poblacio(), tapat)).not.toContain("Renda neta per persona");
    const html = renderRadiografia(fitxa({ riquesa: riquesa() }));
    const on = html.indexOf('id="qui-hi-viu"');
    expect(html.slice(on, html.indexOf("<section", on))).toContain("el 214è de 927 municipis amb dada");
  });
});

describe("quant gasta l'ajuntament, en total i per habitant", () => {
  const html = renderQuantGasta(despesa(), gasta());

  it("diu el total i el que surt per habitant", () => {
    expect(html).toContain("268.910.400 €");
    expect(html).toContain("1.200 €");
    // Són els empadronats de l'any liquidat, no el padró d'ara: es diu.
    expect(html).toContain("224.092 empadronats aquell any");
  });

  it("avisa que això és una liquidació i no un pressupost", () => {
    // No són la mateixa cosa: el pressupost és el que el ple aprova, la
    // liquidació és el que s'ha acabat gastant. Barrejar-los seria un error.
    expect(html).toContain("El pressupost és la previsió inicial");
    expect(html).toContain("modificacions de l'exercici incloses");
  });

  it("compara amb els municipis de la seva mida, i ho diu en euros del total", () => {
    expect(html).toContain("de més de 50.000 habitants");
    expect(html).toContain("1.050 € per habitant");
    // (1.200 − 1.050) × 224.092 habitants = 33.613.800 €.
    expect(html).toContain("33.613.800 €");
    expect(html).toContain("més petita");
  });

  it("sense mediana del grup no s'inventa cap comparació", () => {
    const sol = renderQuantGasta(despesa(), null);
    expect(sol).toContain("268.910.400 €");
    expect(sol).toContain("Falten dades del 2025 per comparar la despesa amb municipis de mida similar");
    expect(sol).not.toContain("Gastant com ells");
  });

  it("no compara la xifra d'un any amb la mediana d'un altre", () => {
    // El 2025 d'aquest municipi contra el 2024 dels seus faria semblar una
    // decisió del ple el que només és un any de diferència.
    const desquadrat = renderQuantGasta(despesa(), gasta({ year: 2024 }));
    expect(desquadrat).not.toContain("1.050 € per habitant");
    expect(desquadrat).toContain("Falten dades del 2025 per comparar la despesa amb municipis de mida similar");
  });

  it("un exercici sense liquidar surt com un forat i no com un zero", () => {
    expect(html).toContain("L'exercici 2023 no consta liquidat");
    // Sobre sis anys, el 2024 comença un tram nou a 5/6 de l'amplada (118).
    expect(html).toContain(" M98.3 ");
    expect(html).toContain("un forat no és un zero");
    // El text alternatiu de la sèrie també ho diu: qui no veu el cercle buit ha
    // de saber igualment que d'aquell any no en consta cap xifra.
    expect(html).toContain("no en consta cap xifra");
  });

  it("la sèrie va com a espurna dins de la targeta, amb el canvi escrit al costat", () => {
    // La línia de 720 px amb l'eix des de zero sortia plana i no deia res que
    // la xifra no digués: l'espurna diu la forma i la frase diu el quant.
    const targeta = html.slice(html.indexOf('<span class="etq">Per habitant</span>'), html.indexOf("</li>", html.indexOf('<span class="etq">Per habitant</span>')));
    expect(targeta).toContain('class="espurna"');
    expect(targeta).toContain("2019, 1.075 €");
    expect(targeta).toContain("Del 2019 al 2025: <b>+125 €</b> (+11,6 %)");
    expect(html).not.toContain('class="grafic serie');
    expect(html).not.toContain("Any a any");
  });

  it("amb la liquidació de la Generalitat i prou, encara diu la xifra", () => {
    const nomesJ8 = renderQuantGasta(null, gasta());
    expect(nomesJ8).toContain("1.200 €");
    expect(nomesJ8).toContain("268.910.400 €");
    expect(nomesJ8).toContain("El pressupost és la previsió inicial");
  });

  it("sense cap de les dues mètriques no hi ha bloc", () => {
    expect(renderQuantGasta(null, null)).toBe("");
  });
});

describe("els diners: el total i el repartiment, al mateix bloc", () => {
  it("la xifra gran va al capdamunt i no es repeteix al repartiment", () => {
    const html = renderRadiografia(fitxa({ spending: gasta() }));
    expect(html).toContain('id="diners"');
    expect(html).toContain("Quant gasta en total");
    // «Els diners» ara és el nom del capítol; el bloc, a l'índex, és «Quant gasta».
    expect(html).toContain('<a href="#diners">Quant gasta</a>');
    // Una sola vegada: abans la comparació del total vivia al mig de la llista
    // de partides i es llegia com una partida més.
    expect(html.split("Gastant com ells").length - 1).toBe(1);
    expect(html.indexOf("Quant gasta en total")).toBeLessThan(html.indexOf("On van"));
  });

  it("amb la liquidació per programes però sense la de la Generalitat, diu què hi falta", () => {
    // Són 112 dels 947: en sabem quant gasta però no en què.
    const html = renderRadiografia(fitxa());
    expect(html).toContain('id="diners"');
    expect(html).toContain("Quant gasta en total");
    expect(html).toContain("en tenim quant gasta però no en què");
    expect(html).not.toContain("<b>D'aquest ajuntament no en tenim la liquidació.</b>");
  });

  it("sense cap de les tres, el bloc diu que no en tenim la liquidació", () => {
    const html = renderRadiografia(fitxa({ despesaProgrames: null }));
    expect(html).toContain("D'aquest ajuntament no en tenim la liquidació");
    expect(html).not.toContain("Quant gasta en total");
  });
});

describe("què paga la gent", () => {
  it("compara pel subministrament i avisa que el total no és el rebut sencer", () => {
    const html = renderQuePaga(aigua(), null);
    expect(html).toContain("1,500 €");
    expect(html).toContain("Subministrament, el tram comparable");
    expect(html).toContain("no els calcula sobre el consum d'aigua");
  });

  it("separa el cànon i diu que no és municipal", () => {
    const html = renderQuePaga(aigua(), null);
    expect(html).toContain("0,654");
    expect(html).toContain("el fixa la Generalitat");
  });

  it("no publica cap variació quan les tarifes no s'han revisat", () => {
    const html = renderQuePaga(
      aigua({
        interpretable: {
          valida: false,
          anyRevisio: 2019,
          motiu: "les tarifes no es revisen des del 2019: que el preu no s'hagi mogut durant el mandat no vol dir que aquest govern hagi decidit no apujar-lo",
        },
      }),
      null,
    );
    expect(html).toContain("no es pot dir si el preu ha pujat");
    expect(html).toContain("les tarifes no es revisen des del 2019");
    expect(html).not.toContain("+7,1 %");
  });

  it("una casella buida de tarifa social no es llegeix mai com un «no»", () => {
    const html = renderQuePaga(
      aigua({
        tarifaSocial: {
          ara: null, desDe: null, creadaAquestMandat: false,
          nota: "Una casella buida no està definida al full de l'ACA: no vol dir que el municipi no tingui tarifa social, vol dir que la font no ho diu.",
        },
      }),
      null,
    );
    expect(html).toContain("la font no en diu res");
    expect(html).toContain("no vol dir que el municipi no tingui tarifa social");
    expect(html).not.toMatch(/no té tarifa social/i);
  });

  it("publica el rebut d'IBI amb l'enllaç obligatori de l'Idescat", () => {
    const html = renderQuePaga(null, ibi());
    expect(html).toContain("362 €");
    expect(html).toContain("119.260 rebuts");
    expect(html).toContain("https://www.idescat.cat/emex/?id=081871#h173");
    expect(html).toContain("dada provisional");
  });

  it("no publica la variació d'IBI quan el que ha canviat és el cadastre", () => {
    const html = renderQuePaga(
      null,
      ibi({
        publicable: false,
        motius: ["hi ha hagut revisió cadastral dins de la finestra (valoracions 2024)"],
      }),
    );
    expect(html).toContain("no en publiquem la variació del mandat");
    expect(html).toContain("revisió cadastral");
  });

  it("l'aigua és una llista de definició, una fila per cosa, i els tipus del ple hi van a sota", () => {
    // Eren sis paràgrafs i una secció a part per als tipus impositius.
    const html = renderQuePaga(aigua(), ibi(), taxes());
    expect(html.match(/<dl class="rebut">/g)?.length).toBe(2);
    const termes = [...html.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1]);
    expect(termes).toEqual([
      "Subministrament, el tram comparable",
      "Cànon de l'aigua",
      "Total del rebut",
      "Gestió",
      "Tarifa social",
      "Canvi del 2023 al 2025",
      "Tipus general d'IBI urbà",
      "Coeficient de l'IAE",
      "Impost de vehicles, turisme de 12 a 16 CV",
      "Última revisió cadastral",
    ]);
    expect(html).toContain("gestió indirecta, a càrrec de CASSA");
    expect(html).toContain("<b>+7,1 %</b>");
    expect(html).toContain("als 18 de la seva mida amb la variació interpretable");
    expect(html).toContain("2,154 €");
    expect(html).toContain("<b>0,52 %</b>");
    expect(html).toContain("<b>2003</b>");
    expect(html).toContain("No els comparem amb els d'altres municipis a propòsit");
    // I la secció «Què es paga aquí» ja no existeix: tot és a «Què paga la gent».
    const fitxaSencera = renderRadiografia(fitxa({ taxes: taxes() }));
    expect(fitxaSencera).not.toContain('id="impostos"');
    expect(fitxaSencera).not.toContain('class="impostos"');
    const on = fitxaSencera.indexOf('id="que-paga"');
    expect(fitxaSencera.slice(on, fitxaSencera.indexOf("<section", on))).toContain("Coeficient de l'IAE");
  });
});

describe("les escombraries: euros contra resultat", () => {
  const html = renderEscombraries(despesa(), residus());

  it("posa la despesa i la taxa de selectiva a la mateixa taula, any a any", () => {
    expect(html).toContain("84,9 €");
    expect(html).toContain("48,6 %");
    expect(html).toContain("41,2 %");
  });

  it("no confon un any sense dada amb un zero", () => {
    // El 2025 la sèrie de residus no hi arriba: hi ha d'anar un guió, no un 0 %.
    expect(html).toContain('<td class="buit">—</td>');
    expect(html).not.toContain("0,0 %");
    expect(html).toContain("Un import de 0 € vol dir que l'ajuntament ha presentat els comptes");
    // El text desat per una J15 antiga parlava de «liquidacio: false»: la
    // fitxa escriu sempre el del codi, el que entén el veí.
    expect(html).toContain("Un any sense dada vol dir que aquell exercici encara no s'ha liquidat");
    expect(html).not.toContain("liquidacio: false");
  });

  it("diu «sense liquidar» i no 0 € quan l'exercici no s'ha liquidat", () => {
    const d = despesa();
    d.programes[0]!.serie = [
      { any: 2023, liquidacio: true, total: 1, perHabitant: 71.2, part: 6.2, habitants: CENS_2025 },
      { any: 2024, liquidacio: false, total: null, perHabitant: null, part: null, habitants: CENS_2025 },
      { any: 2025, liquidacio: false, total: null, perHabitant: null, part: null, habitants: CENS_2025 },
    ];
    const amb = renderEscombraries(d, residus());
    expect(amb).toContain("sense liquidar");
  });

  it("una sola lletra petita, no dues seguides", () => {
    // Hi havia dos «La lletra petita» l'un sota l'altre: el perquè del
    // programa i la base de la despesa. És la mateixa nota.
    expect(html.match(/<summary>La lletra petita<\/summary>/g)?.length).toBe(1);
    expect(html).toContain("Quants diners costa recollir les escombraries");
    expect(html).toContain("obligacions reconegudes netes");
  });

  it("porta els dos canvis del mandat amb el dels seus al costat", () => {
    expect(html).toContain("Despesa en escombraries");
    expect(html).toContain("Recollida selectiva");
    // Cada xifra porta la seva unitat: un «+14» pelat al costat d'un «+8,1» no
    // diu si parla d'euros o de punts.
    expect(html).toContain("+13,7 \u20ac/hab");
    expect(html).toContain("als 20 de la seva mida, +8,1 \u20ac/hab");
    expect(html).toContain("+7,4 punts");
    expect(html).toContain("als 20 de la seva mida, +4,9 punts");
  });
});

describe("com ha anat aquests quatre anys", () => {
  const html = renderRadiografia(fitxa());

  it("hi afegeix l'aigua, l'IBI, la població i els programes de despesa", () => {
    expect(html).toContain("Preu de l'aigua");
    expect(html).toContain("Rebut mitjà d'IBI");
    // El padró de la fixtura no porta el canvi del mandat: llavors va el cens,
    // i l'etiqueta diu que és el cens, no el padró de la capçalera.
    expect(html).toContain("Població censada (INE)");
    expect(html).toContain("On han posat els diners, servei a servei");
    expect(html).toContain("Escombraries i residus");
  });

  it("expressa la mediana del grup de l'aigua en % i no en euros", () => {
    expect(html).toContain("als 18 de la seva mida,\n             +4,8 %");
  });

  it("no dona cap veredicte sobre el preu de l'aigua ni sobre l'IBI", () => {
    // Des del bloc fins al següent: «com queda» ja no és un bloc a part, és un
    // subtítol de «Els comptes».
    const on = html.indexOf('id="mandat"');
    const seccio = html.slice(on, html.indexOf("<section", on));
    const files = seccio.split("<li").filter((f) => /aigua|IBI|Població censada|Gent empadronada/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(f).not.toMatch(/class="(millora|empitjora)"/);
  });

  it("la població del mandat és la del padró, la mateixa xifra que la capçalera", () => {
    const amb = poblacio();
    amb.indicadors = amb.indicadors.map((i) =>
      i?.clau === "padroHabitants" ? { ...i, mandat: variacio(2023, 2025, 220_312, 224_512) } : i,
    );
    const ambPadro = renderRadiografia(fitxa({ poblacio: amb }));
    const on = ambPadro.indexOf('id="mandat"');
    const seccio = ambPadro.slice(on, ambPadro.indexOf("<section", on));
    expect(seccio).toContain("Gent empadronada");
    expect(seccio).not.toContain("Població censada (INE)");
    expect(seccio).toContain("224.512");
    expect(seccio).not.toContain("224.092");
  });

  it("diu al costat de la població que no la decideix l'ajuntament", () => {
    expect(html).toContain("La població no la decideix l'ajuntament");
  });

  it("els programes van en barres divergents: les vuit més grans a la vista, la resta plegades amb la mateixa escala, i les 0→0 fora", () => {
    const d = despesa();
    const programa = (codi: string, nom: string, inici: number, final: number, grup: number | null) =>
      ({
        codi, nom, nomOrigen: nom, perque: "", relacionatAmb: null, serie: [], darrer: null,
        mandat: variacio(2023, 2025, inici, final),
        mandatDelGrup: grup === null ? null : { fins: 2025, diferencia: grup, percentual: null, municipis: 20 },
        mandatAnterior: null, comparacio: null, cobertura: null,
      }) as unknown as NonNullable<RadiografiaData["despesaProgrames"]>["programes"][number];
    d.programes.push(
      programa("011", "Pagar el deute", 60, 40, -3), // −20: la més gran de totes
      programa("1301", "Policia local", 80, 83, 2.5),
      programa("3301", "Cultura", 30, 28, -1),
      programa("3401", "Esports", 20, 21.5, 0.5),
      programa("1650", "Enllumenat", 12, 12.4, 0.2),
      programa("2310", "Serveis socials", 90, 89.1, 4),
      programa("1710", "Parcs i jardins", 25, 32, 1),
      programa("9200", "Administració general", 200, 202.2, 3),
      programa("1610", "Aigua potable", 0, 0, 0), // 0→0: no hi surt
    );
    const html = renderRadiografia(fitxa({ despesaProgrames: d }));
    const on = html.indexOf('id="mandat"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).toContain("On han posat els diners, servei a servei");
    expect(bloc.match(/<figure class="grafic divergents">/g)?.length).toBe(2);
    const primer = bloc.slice(bloc.indexOf('<figure class="grafic divergents">'), bloc.indexOf("</figure>"));
    expect(primer.match(/<li class="(positiu|negatiu|zero)">/g)?.length).toBe(8);
    expect(primer.indexOf("Pagar el deute")).toBeLessThan(primer.indexOf("Escombraries i residus"));
    // La més gran ocupa mitja canal, i el zero és al mig.
    expect(primer).toContain('<li class="negatiu">');
    expect(primer).toContain('style="--w:50%"');
    expect(primer).toContain("−20,0 €/hab");
    expect(primer).toContain("seus +8,1 €/hab");
    // La resta també es veu d’entrada, amb la mateixa escala: cap barra de dins no arriba al 50 %.
    expect(bloc).toContain("<summary>Els altres 2 programes, amb la mateixa escala</summary>");
    const segon = bloc.slice(bloc.indexOf("<details class=\"nota mes-programes\" open>"), bloc.indexOf("</details>", bloc.indexOf("<details class=\"nota mes-programes\" open>")));
    expect(segon).toContain("Enllumenat");
    expect(segon).toContain('style="--w:1%"'); // 0,4 sobre 20 → 1 %
    expect(bloc).not.toContain("Aigua potable");
    // I el text vell de divuit files ja no hi és.
    expect(bloc).not.toContain('<ul class="mandat">' + "\n" + '    <li class="">');
    expect(bloc).toContain("Els programes on l'ajuntament no hi posava res");
  });
});

describe("què costa el govern, i què se'n pot saber", () => {
  const any = (a: number, total: number, perHabitant: number, parcial = false) => ({
    any: a,
    parcial,
    habitants: 220_000,
    regidories: 27,
    organs: { total, perHabitant, perRegidoria: Math.round(total / 27) },
    dietes: null,
    indemnitzacions: null,
    sospitos: false,
  });
  const cost = (over: Partial<RadiografiaData["costGovern"] & object> = {}) =>
    ({
      serie: [any(2019, 900_000, 4.1), any(2021, 980_000, 4.5), any(2022, 1_020_000, 4.6), any(2023, 1_100_000, 5), any(2024, 1_210_000, 5.5)],
      darrerAnyComplet: 2024,
      darrer: any(2024, 1_210_000, 5.5),
      mandat: { de: 2023, a: 2024, deTotal: 1_100_000, aTotal: 1_210_000, canviPct: 10 },
      medianes: { perHabitant: 4.2, perRegidoria: 38_000 },
      grup: { etiqueta: "de més de 50.000 habitants", mida: 24, ambDada: 21 },
      medianesGrup: { perHabitant: 4.4, perRegidoria: 41_000 },
      font: { nom: "Liquidació del pressupost", dataset: "8squ-bk4r", exercicis: "2019-2025", consultat: "2026-08-29" },
      advertiment: "Euros corrents, sense descomptar la inflació.",
      ...over,
    }) as NonNullable<RadiografiaData["costGovern"]>;

  const transparencia = (over: Record<string, unknown> = {}) =>
    ({
      total: 27, ambXifra: 0, senseXifra: 27, senseCamp: 0, senseFitxa: 0,
      ambAltresRetribucions: 4, ambDietes: 0, ambIndemnitzacions: 0, ambDeclaracioBens: 27,
      publica: "cap", publicaBens: "tots", carrecs: [],
      font: "seu-e.cat (Consorci AOC), mòdul de càrrecs electes",
      url: "https://seu-e.cat/ca/web/sabadell/carrecs-electes",
      consultat: "2026-08-29",
      advertiment: "D'aquests camps només se'n compta la resposta, mai l'import.",
      ...over,
    }) as NonNullable<RadiografiaData["transparenciaRetribucions"]>;

  const acumulats = () =>
    ({
      persones: [
        {
          nom: "Marta Farrés", carrecMunicipal: "Alcaldessa", alcaldia: true,
          altres: [
            {
              ens: "Diputació de Barcelona", tipus: "diputacio", carrec: "Diputada",
              retribucio: {
                anualBrut: 90_940.08, concepte: "retribució anual bruta", dedicacio: "dedicació exclusiva",
                font: { nom: "Diputació de Barcelona", url: "https://www.diba.cat/carrecs", consultat: "2026-08-29" },
              },
              senseRetribucioPublicada: null,
            },
          ],
        },
        {
          nom: "Un Altre Regidor", carrecMunicipal: "Regidor", alcaldia: false,
          altres: [
            {
              ens: "Consell Comarcal del Vallès Occidental", tipus: "comarcal", carrec: "Conseller",
              retribucio: null,
              senseRetribucioPublicada: {
                motiu: "el consell comarcal no publica les retribucions dels seus membres",
                font: { nom: "seu-e", url: "https://seu-e.cat/ca/web/ccvallesoccidental", consultat: "2026-08-29" },
              },
            },
          ],
        },
      ],
      alcaldia: null,
      consultat: "2026-08-29",
      catalunya: {
        alcaldiesAmbSegonCarrec: 214, alcaldiesAmbImportPublicat: 31,
        ensQuePubliquen: 12, ensQueNoPubliquen: 31,
      },
      advertiment: "Cada import és el que publica l'ens que el paga, i només ell.",
    }) as NonNullable<RadiografiaData["carrecsAcumulats"]>;

  it("sense cap de les tres mètriques no hi ha bloc", () => {
    expect(renderSous(null, null, null)).toBe("");
  });

  it("les xifres del cost queden a la vista, i què en publica i els segons càrrecs, a «Més detall»", () => {
    const html = renderSous(cost(), transparencia(), acumulats());
    const plegat = html.indexOf('<details class="fx-mes">');
    expect(plegat).toBeGreaterThan(0);
    // La resposta al títol, abans del plegat.
    expect(html.indexOf("1.210.000 €")).toBeLessThan(plegat);
    // El detall, dins: què publica, qui té un altre càrrec, i la lletra petita.
    const detall = html.slice(plegat);
    expect(detall).toContain("<summary>Més detall <span class=\"fx-mes-que\">què en publica l'ajuntament · qui té un càrrec en un altre ens · la lletra petita</span></summary>");
    expect(detall).toContain("<h3>Què en publica l'ajuntament</h3>");
    expect(detall).toContain("<h3>Qui té un càrrec en un altre ens</h3>");
    expect(html.slice(0, plegat)).not.toContain("La lletra petita");
    // Sense xifres del cost no es plega res: un bloc amb un títol i un botó no diu res.
    expect(renderSous(null, transparencia(), null)).not.toContain("fx-mes");
  });

  it("publica el que hi dedica l'ajuntament, per habitant i per regidoria", () => {
    const html = renderSous(cost(), null, null);
    expect(html).toContain("1.210.000 €");
    expect(html).toContain("5,5 €");
    // «Per regidoria» no pot semblar mai el sou d'un regidor.
    expect(html).toContain("no és el que cobra cap regidor");
  });

  it("compara amb el grup de mida i diu quants en són, no amb tot Catalunya", () => {
    const html = renderSous(cost(), null, null);
    expect(html).toContain("de més de 50.000 habitants");
    expect(html).toContain("21 municipis");
    // 5,5 contra la mediana del grup 4,4 són un 25 % per sobre, no contra la
    // catalana de 4,2, que en faria un 31 %.
    expect(html).toContain("25 % per sobre");
  });

  it("dibuixa la forma de la sèrie i no només l'últim any", () => {
    const html = renderSous(cost(), null, null);
    expect(html).toContain('class="espurna"');
    expect(html).toContain("2019");
    expect(html).toContain("Del 2023 al 2024");
  });

  it("un exercici encara per liquidar no entra a la línia", () => {
    const amb = cost({ serie: [...cost().serie, any(2025, 400_000, 1.8, true)] });
    const html = renderSous(amb, null, null);
    // Si el 2025 parcial hi entrés, la línia cauria a plom l'últim any i diria
    // una baixada que no ha passat.
    expect(html).not.toContain("2025,");
  });

  it("de les retribucions no en publica cap euro, ni tan sols quan la font en porta", () => {
    const html = renderSous(null, transparencia(), null);
    expect(html).toContain("Publica una xifra de retribució");
    expect(html).toContain("Aquí no hi ha cap import, i no és un descuit");
    expect(html).not.toMatch(/\d{1,3}\.\d{3},\d{2}\s*€/);
  });

  it("un ajuntament que no publica res surt igualment, dient-ho", () => {
    const html = renderSous(null, transparencia(), null);
    expect(html).toContain(">cap<");
    expect(html).toContain("27 de 27");
  });

  it("quan tot és «cap», ho diu en una línia i plega la taula", () => {
    const html = renderSous(null, transparencia({ ambAltresRetribucions: 0, ambDeclaracioBens: 0 }), null);
    expect(html).toContain("cap no publica res");
    expect(html).toContain("<summary>Apartat per apartat</summary>");
    // La taula hi continua sent, plegada: cinc «cap» seguits no s'han
    // d'esborrar, només no s'han de llegir cinc vegades.
    expect(html.indexOf("<details")).toBeLessThan(html.indexOf("<table"));
    expect(html).toContain(">cap<");
  });

  it("quan no s'ha pogut obrir cap fitxa no diu que l'ajuntament no publica", () => {
    const html = renderSous(null, transparencia({ senseFitxa: 27, senseXifra: 0, ambDeclaracioBens: 0, ambAltresRetribucions: 0 }), null);
    expect(html).toContain("no en podem dir ni que publica ni que no publica");
    expect(html).not.toContain("Publica una xifra de retribució");
  });

  it("el segon càrrec porta l'import només quan el publica qui el paga, amb l'enllaç", () => {
    const html = renderSous(null, null, acumulats());
    expect(html).toContain("90.940 €");
    expect(html).toContain("https://www.diba.cat/carrecs");
    expect(html).toContain("no publica les retribucions dels seus membres");
    // I enlloc no hi ha cap suma de les dues administracions.
    expect(html).not.toContain("total");
  });

  it("arriba a la fitxa i a l'índex quan hi ha dades, i no hi és quan no", () => {
    const amb = renderRadiografia(fitxa({ costGovern: cost(), transparenciaRetribucions: transparencia() }));
    expect(amb).toContain('<a href="#sous">Què costa el govern</a>');
    expect(amb).toContain('id="sous"');
    expect(renderRadiografia(fitxa())).not.toContain('id="sous"');
  });

  const retribucions = (mena: "sou" | "assistencies" | "cap", euros = 65_000) =>
    ({
      municipi: { nom: "Sabadell", ine5: "08187" },
      ministeri: {
        any: 2024,
        alcaldia: { regim: mena === "sou" ? "Dedicació exclusiva" : "Sense dedicació", euros: mena === "cap" ? 0 : euros, mena },
        regidories: null,
        nomAlFull: "Sabadell",
        font: {
          nom: "Retribucions dels membres de les corporacions locals", organisme: "Ministeri d'Hisenda",
          pagina: "https://www.hacienda.gob.es/", llicencia: "", urls: ["https://www.hacienda.gob.es/retribuciones-2024.xlsx"],
          consultat: "2026-08-29",
        },
        advertiment: "És el que cada ajuntament declara al Ministeri, no el que cobra ningú de tots els ens.",
      },
      ajuntament: null,
      catalunya: {
        municipisAmbDadaDelMinisteri: 866, municipisTotals: 947, alcaldiesAmbSou: 312,
        alcaldiesNomesAmbAssistencies: 400, alcaldiesSenseCapImport: 154, souMedianaAlcaldia: 48_000,
      },
      advertiment: "Només «sou» és un sou.",
    }) as NonNullable<RadiografiaData["retribucions"]>;

  it("el sou de l'alcaldia hi va només quan és un sou, comparat amb les alcaldies que en tenen, i mai sumat", () => {
    const html = renderSous(cost(), null, null, null, undefined, retribucions("sou"));
    expect(html).toContain("Sou de l'alcaldia");
    expect(html).toContain("65.000 €");
    expect(html).toContain("segons el que publica el Ministeri");
    expect(html).toContain("312 alcaldies catalanes");
    expect(html).toContain("48.000 €");
    expect(html).toContain("https://www.hacienda.gob.es/retribuciones-2024.xlsx");
    // 1.210.000 + 65.000 no surt enlloc: no se suma amb res.
    expect(html).not.toContain("1.275.000");
  });

  it("amb assistències o sense cap import no hi ha xifra: una frase que diu què és", () => {
    const a = renderSous(cost(), null, null, null, undefined, retribucions("assistencies", 180));
    expect(a).not.toContain("Sou de l'alcaldia");
    expect(a).not.toContain("180 €");
    expect(a).toContain("cobra per assistències");
    const c = renderSous(null, null, null, null, undefined, retribucions("cap"));
    expect(c).toContain("no cobra res de l'ajuntament");
    expect(c).not.toContain("Sou de l'alcaldia");
    expect(c).not.toContain('class="preus"');
  });

  it("les diputacions entren per nom: omplen la fila sense import, i el sostre per assistències no és cap suma", () => {
    const font = {
      nom: "Diputació de Barcelona, portal de transparència", url: "https://www.diba.cat/transparencia/retribucions",
      format: "csv", llicencia: "", consultat: "2026-08-29",
    };
    const dip = {
      persones: [
        {
          nom: "UN ALTRE REGIDOR", carrecMunicipal: "Regidor", alcaldia: false,
          diputacio: { ens: "Diputació de Barcelona", tipus: "diputació", carrec: "Diputat", dedicacio: null, retribucioAnualBruta: null, maximPerAssistencies: 12_000, motiu: null, font, metode: "nom" },
        },
        {
          nom: "MARTA FARRES", carrecMunicipal: "Alcaldessa", alcaldia: true,
          diputacio: { ens: "Diputació de Barcelona", tipus: "diputació", carrec: "Diputada", dedicacio: "dedicació exclusiva", retribucioAnualBruta: 90_940.08, maximPerAssistencies: null, motiu: null, font, metode: "nom" },
        },
      ],
      alcaldia: null,
      catalunya: { diputacionsLlegides: [], diputatsQueTambeSonRegidors: 180, ambImportPublicat: 90, nomsAmbigusDescartats: 2, consultat: "2026-08-29" },
      advertiment: "El màxim per assistències és un sostre, no un import cobrat.",
    } as NonNullable<RadiografiaData["sousDiputacions"]>;
    const html = renderSous(null, null, acumulats(), null, undefined, null, dip);
    // Dues persones i no quatre: J14 i J24 parlen de les mateixes.
    expect(html.match(/class="cap-persona"/g)?.length).toBe(2);
    expect(html).toContain("sostre per assistències");
    expect(html).toContain("12.000 €");
    expect(html).toContain("no és un sou ni s'hi afegeix");
    expect(html).toContain("https://www.diba.cat/transparencia/retribucions");
    expect(html).toContain("El màxim per assistències és un sostre, no un import cobrat.");
    expect(html).not.toContain("102.940"); // 90.940 + 12.000
    expect(html).toContain("180 diputats són alhora");
    // I una persona que només és a J24 entra igualment.
    const nomes = renderSous(null, null, null, null, undefined, null, dip);
    expect(nomes).toContain("Qui té un càrrec en un altre ens");
    expect(nomes.match(/class="cap-persona"/g)?.length).toBe(2);
    expect(nomes).toContain("90.940 €");
  });

  it("els consells comarcals (J30) entren com les diputacions: per nom i amb l'import de qui el paga", () => {
    const font = {
      nom: "Consell Comarcal del Baix Llobregat, seu electrònica",
      url: "https://www.elbaixllobregat.cat/transparencia",
      format: "html", llicencia: "", consultat: "2026-08-31",
    };
    const consells = {
      persones: [
        {
          nom: "EVA MARIA MARTINEZ MORALES", carrecMunicipal: "Regidora", alcaldia: false,
          nomAlConsell: "Eva M. Martínez Morales",
          consell: {
            ens: "Consell Comarcal del Baix Llobregat", tipus: "consell comarcal", carrec: "Presidenta",
            dedicacio: "dedicació exclusiva", retribucioAnualBruta: 47_150, maximPerAssistencies: null,
            motiu: null, font, metode: "nom",
          },
        },
      ],
      alcaldia: null,
      catalunya: { consellersQueTambeSonRegidors: 900, ambImportPublicat: 40, nomsAmbigusDescartats: 3, consultat: "2026-08-31" },
      advertiment: "Cada import és el que publica el consell comarcal que el paga, i només ell.",
    } as NonNullable<RadiografiaData["sousConsells"]>;
    const html = renderSous(null, null, null, null, undefined, null, null, consells);
    expect(html).toContain("Qui té un càrrec en un altre ens");
    expect(html).toContain("Consell Comarcal del Baix Llobregat");
    expect(html).toContain("47.150 €");
    expect(html).toContain("retribució anual bruta");
    expect(html).toContain("https://www.elbaixllobregat.cat/transparencia");
    // I es fusiona amb la fila de J14 del mateix ens, en comptes de duplicar-la.
    const ac = acumulats();
    // Només la persona del cas: el fixture compartit en porta més i aquí
    // comptem targetes.
    ac.persones = [ac.persones[0]!];
    ac.persones[0]!.altres = [{
      ens: "Consell Comarcal del Baix Llobregat", tipus: "consell comarcal", carrec: "Consellera",
      retribucio: null, senseRetribucioPublicada: { motiu: "no publica les retribucions", font: { nom: "J14", url: "https://example.org/", consultat: "2026-08-30" } },
    }];
    ac.persones[0]!.nom = "EVA MARIA MARTINEZ MORALES";
    const fusionat = renderSous(null, null, ac, null, undefined, null, null, consells);
    expect(fusionat.match(/class="cap-persona"/g)?.length).toBe(1);
    expect(fusionat).toContain("47.150 €");
    expect(fusionat).not.toContain("no publica les retribucions");
  });

  it("el nom s'escriu com l'escriu la seu electrònica, amb els seus accents", () => {
    const seu = [{ nom: "Marta Farrés Falgueras", carrec: "Alcaldessa", grup: "Grup Municipal del PSC", equipGovern: true, foto: null, fotoPetita: null, fitxa: null }];
    const ac = acumulats();
    ac.persones[0]!.nom = "MARTA FARRES FALGUERAS";
    const html = renderSous(null, null, ac, seu);
    expect(html).toContain("<b>Marta Farrés Falgueras</b>");
    expect(html).not.toContain("MARTA FARRES");
  });
});

describe("què contracta, i amb quanta competència", () => {
  const contractacio = (over: Record<string, unknown> = {}) =>
    ({
      anys: [
        { any: 2025, complet: true, contractes: 412, volum: 18_400_000, volumPerHabitant: 82, licitacions: 64, ofertesMitjana: 2.4, unaOfertaPct: 38 },
        { any: 2026, complet: false, contractes: 190, volum: 7_100_000, volumPerHabitant: 32, licitacions: 28, ofertesMitjana: 2.1, unaOfertaPct: 44 },
      ],
      finestra: { contractes: 602, volum: 25_500_000, licitacions: 92, ofertesMitjana: 2.3, unaOfertaPct: 40, licitacionsAmbOfertes: 78 },
      volumPerHabitant: 82,
      ultimAnyComplet: 2025,
      finestraDates: { desDe: "2025-01-02", finsA: "2026-08-28" },
      comparacio: {
        grup: "de més de 50.000 habitants",
        municipisVolum: 22, percentilVolum: 61, medianaVolum: 74,
        percentilUnaOferta: 78, medianaUnaOferta: 31, municipisUnaOferta: 19,
      },
      font: "Plataforma de Serveis de Contractació Pública (PSCP), via dades obertes de l'AOC",
      fontUrl: "https://dadesobertes.seu-e.cat/",
      detall: "https://contractaciopublica.cat/",
      ...over,
    }) as NonNullable<RadiografiaData["contractacio"]>;

  /**
   * El bloc desapareixia en silenci a 138 municipis, i el pla de dades ho diu
   * clar: el buit s'ha de dir. Sense metrica i amb finestra a zero, el bloc hi
   * és igualment, amb la frase que explica què passa.
   */
  it("sense contractes el bloc hi és i diu el buit", () => {
    expect(renderContractacio(null)).toContain("no publica cap adjudicació");
    const zero = renderContractacio(contractacio({ finestra: { contractes: 0, volum: 0, licitacions: 0, ofertesMitjana: null, unaOfertaPct: null, licitacionsAmbOfertes: 0 } }));
    expect(zero).toContain("cap adjudicació");
    expect(zero).toContain("no és un veredicte");
  });

  it("posa el volum, el volum per habitant i la mediana dels de la seva mida", () => {
    const html = renderContractacio(contractacio());
    expect(html).toContain("25.500.000 €");
    expect(html).toContain("602 contractes");
    expect(html).toContain("82 €");
    expect(html).toContain("entre els 22 municipis");
    expect(html).toContain("el del mig:");
    expect(html).toContain("74 €");
  });

  it("la xifra d'una sola oferta va amb el regle i amb la mediana del grup", () => {
    const html = renderContractacio(contractacio());
    // J10 la dona arrodonida a l'enter: «40 %», no un «40,0 %» que no sap.
    expect(html).toContain('<span class="gran">40 %</span>');
    expect(html).not.toContain("40,0 %");
    expect(html).toContain('class="regle"');
    expect(html).toContain("el del mig: 31 %");
    expect(html).toContain("78 licitacions");
  });

  it("no situa el percentatge quan hi ha massa poques licitacions", () => {
    const html = renderContractacio(
      contractacio({
        finestra: { contractes: 12, volum: 90_000, licitacions: 3, ofertesMitjana: 1.3, unaOfertaPct: 67, licitacionsAmbOfertes: 3 },
        comparacio: { grup: "de 1.001 a 2.000 habitants", municipisVolum: 60, percentilVolum: 20, medianaVolum: 120, percentilUnaOferta: null, medianaUnaOferta: 44, municipisUnaOferta: 31 },
      }),
    );
    expect(html).toContain("amb tan poques el percentatge no vol dir res");
    expect(html).not.toContain("67,0 %");
  });

  it("diu que una sola oferta no és cap veredicte, i que la finestra és curta", () => {
    const html = renderContractacio(contractacio());
    expect(html).toContain("no vol dir que res s'hagi fet malament");
    expect(html).toContain("és una finestra curta");
    expect(html).toContain("del 2 de gener del 2025");
  });

  it("no publica cap nom d'adjudicatari i enllaça la plataforma", () => {
    const html = renderContractacio(contractacio());
    expect(html.replace(/\s+/g, " ")).toContain("aquí no es publiquen");
    expect(html).toContain("https://contractaciopublica.cat/");
  });

  it("arriba a la fitxa i a l'índex, també quan el buit s'ha de dir", () => {
    const html = renderRadiografia(fitxa({ contractacio: contractacio() }));
    expect(html).toContain('id="contractacio"');
    expect(html).toContain('<a href="#contractacio">Què contracta</a>');
    // Sense mètrica, el bloc no desapareix: diu el buit amb paraules.
    const buit = renderRadiografia(fitxa());
    expect(buit).toContain('id="contractacio"');
    expect(buit).toContain("no publica cap adjudicació");
  });
});

describe("quant fa que mana el mateix, i quants vots no hi van arribar", () => {
  const ratxa = (over: Record<string, unknown> = {}) => ({
    desDeLegislatura: "2011-2015", desDeAny: 2011, desDe: "2011-06-11",
    anys: 15, legislatures: 4, aproximat: false, ininterromput: false,
    forats: [], aturadaPerDesconegut: false, ...over,
  });
  const continuitat = (over: Record<string, unknown> = {}) =>
    ({
      font: "Alcaldies (Generalitat de Catalunya)",
      anyReferencia: 2026,
      actual: { nom: "Marta Farrés", sigles: "PSC-CP", familia: "psc", legislatura: "2023-2027" },
      partit: { ...ratxa(), sigles: "PSC-CP", familia: "psc" },
      persona: { ...ratxa({ anys: 7, legislatures: 2 }), nom: "MARTA FARRÉS ​FALGUERAS" },
      personesDiferents: 6, forcesDiferents: 3, legislatures: 12,
      primeraLegislatura: "1979-1983", alternances: 2, alternancesDetall: [],
      volatilitat: {
        font: "Resultats electorals (Generalitat de Catalunya)",
        serie: [
          { de: 2015, a: 2019, index: 18.5, fiable: true },
          { de: 2019, a: 2023, index: 24.1, fiable: true },
          { de: 2011, a: 2015, index: 60, fiable: false },
        ],
        ultima: { de: 2019, a: 2023, index: 24.1, fiable: true },
        mitjana: 21.3, trams: 3, tramsFiables: 2,
        comparacio: { percentil: 44, mediana: 23.8, grup: "de més de 50.000 habitants", grupMida: 24 },
      },
      ...over,
    }) as NonNullable<RadiografiaData["continuitat"]>;

  const eleccio = (over: Record<string, unknown> = {}) => ({
    any: 2023, cens: 170_000, emesos: 94_000,
    senseEsco: { vots: 5_400, pct: 5.74, candidatures: 4, mesVotada: { sigles: "AV", vots: 2_100, pct: 2.23 } },
    nuls: { vots: 900, pct: 0.96 },
    blancs: { vots: 1_200, pct: 1.28 },
    nulsIBlancs: { vots: 2_100, pct: 2.23 },
    total: { vots: 7_500, pct: 7.98 },
    quadra: true,
    ...over,
  });
  const votPerdut = (over: Record<string, unknown> = {}) =>
    ({
      font: "Resultats electorals (Generalitat de Catalunya)",
      eleccions: { M20231: eleccio(), M20191: eleccio({ any: 2019, total: { vots: 6_100, pct: 6.6 } }) },
      darrera: "M20231",
      regidorsEquivalents: 2.2,
      variacioDesDel2019: 1.38,
      comparacio: { percentil: 71, mediana: 6.4, grup: "de més de 50.000 habitants", grupMida: 24 },
      ...over,
    }) as NonNullable<RadiografiaData["votPerdut"]>;

  it("sense cap de les dues mètriques no hi ha bloc", () => {
    expect(renderTrajectoria(null, null)).toBe("");
  });

  it("«La mateixa persona» enllaça a la fitxa de l'alcaldia quan és ella, i només llavors", () => {
    const c = continuitat({ persona: { ...ratxa({ anys: 7, legislatures: 2 }), nom: "MARTA FARRÉS FALGUERAS" } });
    // Sense saber qui mana ni on és la seva fitxa, el nom és text.
    expect(renderTrajectoria(c, null)).toContain("<span class=\"peu\">Marta Farrés Falgueras</span>");
    // Amb l'alcaldia resolta, el nom porta a la seva pàgina.
    const amb = renderTrajectoria(c, null, { nom: "Marta Farrés Falgueras", adreca: "regidor/marta-farres-falgueras/" });
    expect(amb).toContain('<a href="regidor/marta-farres-falgueras/">Marta Farrés Falgueras</a>');
    // Si la ratxa és d'una altra persona que qui mana avui, no s'hi enllaça:
    // el nom no ha de portar mai a una fitxa que no és la seva.
    const altra = renderTrajectoria(c, null, { nom: "Pol Gibert Horcas", adreca: "regidor/pol-gibert-horcas/" });
    expect(altra).not.toContain("regidor/pol-gibert-horcas/");
    expect(altra).toContain("Marta Farrés Falgueras");
    // I sense fitxa no hi ha enllaç encara que sigui ella.
    expect(renderTrajectoria(c, null, { nom: "Marta Farrés Falgueras", adreca: null })).not.toContain("<a href=\"regidor/");
  });

  it("diu els anys de la ratxa, les legislatures i les alternances", () => {
    const html = renderTrajectoria(continuitat(), null);
    expect(html).toContain("PSC-CP");
    expect(html).toContain("15 anys");
    expect(html).toContain("4 legislatures seguides");
    expect(html).toContain("2 alternances");
    expect(html).toContain("6 persones diferents");
  });

  it("una ratxa amb forats no es publica com si fos ininterrompuda", () => {
    // Torroella de Fluvià: la font no registra cap alcalde de dues
    // legislatures, i «des de la primera que consta» seria una afirmació que la
    // font no sosté.
    const html = renderTrajectoria(
      continuitat({ partit: { ...ratxa({ ininterromput: true, forats: ["1983-1987", "1995-1999"] }), sigles: "PSC-CP", familia: "psc" } }),
      null,
    );
    expect(html).not.toContain("des de la primera legislatura que consta");
    expect(html).toContain("2 legislatures de les quals la font no registra cap alcalde");
  });

  it("quan la data d'inici s'ha deduït, ho diu", () => {
    const html = renderTrajectoria(
      continuitat({ partit: { ...ratxa({ aproximat: true }), sigles: "PSC-CP", familia: "psc" } }),
      null,
    );
    expect(html).toContain("no publica la data de constitució");
  });

  it("la volatilitat només compta els trams fiables i diu quants en són", () => {
    const html = renderTrajectoria(continuitat(), null);
    expect(html).toContain("21,3 de cada 100 escons");
    expect(html).toContain("2 de 3 trams");
    expect(html).toContain("23,8");
  });

  it("el vot perdut porta els vots, el percentatge i les regidories equivalents", () => {
    const html = renderTrajectoria(null, votPerdut());
    expect(html).toContain("7.500 vots");
    // Un decimal, com la resta de percentatges de la fitxa: barrejar precisions
    // fa que dues xifres del mateix bloc semblin de fonts diferents.
    expect(html).toContain("8,0 %");
    expect(html).toContain("2,2 regidories");
    expect(html).toContain("+1,4 punts");
  });

  it("quan els vots per candidatura no quadren, només diu els nuls i els blancs", () => {
    const html = renderTrajectoria(
      null,
      votPerdut({ eleccions: { M20231: eleccio({ total: null, quadra: false }) }, regidorsEquivalents: null, variacioDesDel2019: null }),
    );
    expect(html).toContain("no en podem donar la xifra sencera");
    expect(html).toContain("2.100 vots");
    expect(html).not.toContain("regidories</b>");
  });

  it("no dona cap veredicte sobre el vot que no arriba al ple", () => {
    const html = renderTrajectoria(null, votPerdut());
    expect(html).toContain("No és cap defecte del sistema ni cap veredicte");
  });

  it("va dins de «Qui mana», amb l'àncora al subtítol i les xifres en tires", () => {
    const html = renderRadiografia(fitxa({ continuitat: continuitat(), votPerdut: votPerdut() }));
    // Ja no és una secció: l'índex porta a «Qui mana» i l'àncora vella es
    // queda al subtítol, que és on hi arriben el cercador i la trajectòria.
    expect(html).not.toContain('href="#trajectoria"');
    const on = html.indexOf('id="ple"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).toMatch(/<h3 class="subtitol[^"]*" id="trajectoria">Quant fa que mana el mateix<\/h3>/);
    expect(bloc).toContain('<ul class="tires">');
    expect(bloc).toContain("Fa que mana PSC-CP");
    expect(bloc).toContain("Vots sense regidoria");
    // Les explicacions hi són, plegades: una sola lletra petita per a tot.
    const traj = bloc.slice(bloc.indexOf('id="trajectoria"'));
    expect(traj.match(/<details class="nota">/g)?.length).toBe(1);
    expect(traj).toContain("21,3 de cada 100 escons");
    expect(renderRadiografia(fitxa())).not.toContain('id="trajectoria"');
  });
});

describe("els papers d'aquest mandat", () => {
  const cartipas = (over: Record<string, unknown> = {}) =>
    ({
      titol: "Cartipàs municipal per al mandat 2023-2027",
      data: "2023-07-14", enllac: "https://cido.diba.cat/cartipas/sabadell.pdf",
      mandat: "2023-2027",
      font: "Cartipàs: organització política (CIDO), via dades obertes de l'AOC",
      fontUrl: "https://dadesobertes.seu-e.cat/cartipas",
      ...over,
    }) as NonNullable<RadiografiaData["cartipas"]>;

  const ordenances = () =>
    ({
      mandat: 34, desDe: "2023-06-17",
      ultimes: [
        { titol: "Ordenança de convivència", data: "2026-05-12", enllac: "https://cido.diba.cat/o/1" },
        { titol: "Reglament de participació", data: "2026-02-03", enllac: null },
      ],
      font: "Ordenances reguladores i reglaments (CIDO), via dades obertes de l'AOC",
      fontUrl: "https://dadesobertes.seu-e.cat/ordenances",
    }) as NonNullable<RadiografiaData["ordenances"]>;

  const organismes = () =>
    ({
      total: 3,
      perTipus: { "Societats mercantils 100% municipals": 2, Consorcis: 1 },
      organismes: [
        { nom: "Aigües de Sabadell SA", tipus: "Societats mercantils 100% municipals", relacio: "Dependent" },
        { nom: "Promoció Econòmica SA", tipus: "Societats mercantils 100% municipals", relacio: "Dependent" },
        { nom: "Consorci del Riu Ripoll", tipus: "Consorcis", relacio: "Vinculat" },
      ],
      font: "Organismes dependents o vinculats, dades obertes de l'AOC",
      fontUrl: "https://dadesobertes.seu-e.cat/organismes",
    }) as NonNullable<RadiografiaData["organismes"]>;

  it("sense cap dels tres no hi ha res", () => {
    expect(renderPapers(null, null, null)).toBe("");
  });

  it("el cartipàs va amb l'enllaç al document oficial i la data", () => {
    const html = renderPapers(cartipas(), null, null);
    expect(html).toContain("https://cido.diba.cat/cartipas/sabadell.pdf");
    expect(html).toContain("14 de juliol del 2023");
  });

  it("un cartipàs sense enllaç ho diu i no en fabrica cap", () => {
    const html = renderPapers(cartipas({ enllac: null }), null, null);
    expect(html).toContain("la font no en dona l'enllaç");
    expect(html).not.toContain("<a href=\"\"");
  });

  it("les ordenances porten el compte del mandat i les últimes amb enllaç", () => {
    const html = renderPapers(null, ordenances(), null);
    expect(html).toContain("<b>34</b>");
    expect(html).toContain("des del 2023");
    expect(html).toContain("Ordenança de convivència");
    expect(html).toContain("12 de maig del 2026");
  });

  it("els organismes es diuen com a perímetre i sense cap import", () => {
    const html = renderPapers(null, null, organismes());
    expect(html).toContain("<b>3</b>");
    expect(html).toContain("Aigües de Sabadell SA");
    expect(html).toContain("no és a la liquidació de l'ajuntament");
    expect(html).toContain("la font no en dona cap");
    expect(html).not.toContain("€");
  });

  it("va al bloc de què en sabem i què no, quan hi ha alguna cosa", () => {
    const html = renderRadiografia(fitxa({ cartipas: cartipas(), organismes: organismes() }));
    expect(html).toContain("Els papers d'aquest mandat");
    expect(renderRadiografia(fitxa())).not.toContain("Els papers d'aquest mandat");
  });

  it("ja no diu a tothom que no hem llegit cap acta", () => {
    const ambActes = renderRadiografia(
      fitxa({
        mocions: {
          actes: { indexades: 24, llegides: 21, fallides: 1, darrera: "2026-06-30" },
        } as unknown as RadiografiaData["mocions"],
      }),
    );
    expect(ambActes).toContain("n'hem llegit <b>21</b>");
    expect(ambActes).not.toContain("no n'hem llegit cap");
    // I on no se n'han llegit, es diu per què i no com si fos una promesa buida.
    expect(renderRadiografia(fitxa())).toContain("indexades però no llegides");
  });
});

describe("dones i homes: el denominador ha de ser el ple", () => {
  const paritat = (over: Record<string, unknown> = {}) =>
    ({
      candidates: 297, womenCandidates: 144, womenCandidatesPct: 48,
      elected: 27, womenElected: 14, womenElectedPct: 52,
      heads: 11, womenHeads: 5, expectedElected: 27, complet: true,
      ...over,
    }) as unknown as RadiografiaData["parity"];

  it("publica el percentatge quan la llista d'electes quadra amb el ple", () => {
    const html = renderRadiografia(fitxa({ parity: paritat() }));
    expect(html).toContain("14 de 27 regidories");
    expect(html).not.toContain("Sense dada");
  });

  it("no publica cap percentatge quan la font en dona menys d'electes que regidories", () => {
    // Abella de la Conca: cinc regidories i dues persones al conjunt. El «50 %»
    // que en sortia era una de dues, i es llegia com la meitat del ple.
    const html = renderRadiografia(
      fitxa({
        parity: paritat({
          elected: 2, womenElected: 1, womenElectedPct: 50, expectedElected: 5, complet: false,
          candidates: 3, womenCandidates: 1, womenCandidatesPct: 33, heads: 0, womenHeads: 0,
        }),
      }),
    );
    expect(html.replace(/\s+/g, " ")).toContain("només en dona 2 persones electes de les 5 regidories");
    expect(html).not.toContain(">50 %<");
    // I tampoc no s'hi compara: la mediana del grup no el compta.
    expect(html).toContain("no hi entra ni s'hi compara");
  });

  it("una fitxa antiga sense el camp nou continua publicant-se", () => {
    // Les mètriques desades abans d'aquest canvi no porten `complet`; el que no
    // pot passar és que la fitxa es quedi muda esperant un camp que no hi és.
    const { expectedElected, complet, ...vell } = paritat() as Record<string, unknown>;
    void expectedElected;
    void complet;
    const html = renderRadiografia(fitxa({ parity: vell as RadiografiaData["parity"] }));
    expect(html).toContain("14 de 27 regidories");
  });
});

describe("la fitxa sencera", () => {
  it("es genera sense cap d'aquestes mètriques", () => {
    const buida = renderRadiografia(
      fitxa({ poblacio: null, preuAigua: null, rebutIbi: null, despesaProgrames: null, residus: null }),
    );
    expect(buida).toContain("Sabadell");
    expect(buida).not.toContain('id="qui-hi-viu"');
    expect(buida).not.toContain('id="que-paga"');
    expect(buida).not.toContain('id="escombraries"');
  });

  it("porta els blocs nous a l'índex i es desa per mirar-la", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain('<a href="#qui-hi-viu">Qui hi viu</a>');
    expect(html).toContain('<a href="#que-paga">Què paga la gent</a>');
    expect(html).toContain('<a href="#escombraries">Les escombraries</a>');

    const dir = mkdtempSync(join(tmpdir(), "quivoto-radiografia-"));
    const cami = join(dir, "sabadell.html");
    writeFileSync(cami, html, "utf8");
    // Es diu on ha quedat perquè es pugui obrir al navegador i comprovar-hi
    // l'amplada de 320 px, que és l'única manera de saber-ho de veritat.
    console.log(`fitxa de prova: ${cami}`);
    expect(html.length).toBeGreaterThan(5_000);

    // I una de plena —ple, comptes, govern, història, tipus— que és la que
    // s'assembla a una fitxa de debò i la que val per mesurar-ne el pes.
    // La despesa per programes porta prou files perquè les barres divergents
    // surtin amb la llista visible i la plegada, que és com es miren de debò.
    const dPlena = despesa();
    const programaPlena = (codi: string, nom: string, inici: number, final: number, grup: number | null) =>
      ({
        codi, nom, nomOrigen: nom, perque: "", relacionatAmb: null, serie: [], darrer: null,
        mandat: variacio(2023, 2025, inici, final),
        mandatDelGrup: grup === null ? null : { fins: 2025, diferencia: grup, percentual: null, municipis: 20 },
        mandatAnterior: null, comparacio: null, cobertura: null,
      }) as unknown as NonNullable<RadiografiaData["despesaProgrames"]>["programes"][number];
    dPlena.programes.push(
      programaPlena("011", "Pagar el deute", 60, 40, -3),
      programaPlena("1301", "Policia local", 80, 83, 2.5),
      programaPlena("3301", "Cultura", 30, 28, -1),
      programaPlena("3401", "Esports", 20, 21.5, 0.5),
      programaPlena("1650", "Enllumenat públic", 12, 12.4, 0.2),
      programaPlena("2310", "Serveis socials", 90, 89.1, 4),
      programaPlena("1710", "Parcs i jardins", 25, 32, 1),
      programaPlena("9200", "Administració general", 200, 202.2, 3),
    );
    const plena = renderRadiografia(
      fitxa({
        finances: finances(), government: govern(), taxes: taxes(), despesaProgrames: dPlena,
        results: { M20231: { totalVotes: 90_000, seats: 27, candidatures: [
          { sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 },
          { sigles: "ERC-AM", brandId: "erc", color: null, votes: 20_000, seats: 6, share: 22.2 },
          { sigles: "JUNTS", brandId: "junts", color: null, votes: 14_000, seats: 4, share: 15.5 },
          { sigles: "PP", brandId: "pp", color: null, votes: 9_000, seats: 3, share: 10 },
        ] } },
        history: {
          series: [1979, 1983, 1987, 1991, 1995, 1999, 2003, 2007, 2011, 2015, 2019, 2023].map((year) => ({
            year, seats: 27, totalVotes: 90_000, winner: { sigles: "PSC", seats: 14, votes: 40_000 },
            winnerFamily: "psc", families: { psc: 14, erc: 6, junts: 4, pp: 3 }, candidatures: 6,
          })),
          elections: 12, firstYear: 1979, alternances: 2,
        },
        mayors: {
          history: [
            { term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" },
            { term: "2019-2023", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2019-06-15" },
            { term: "2015-2019", name: "JULI FERNÀNDEZ OLIVARES", partyRaw: "ERC-AM", tookOfficeOn: "2015-06-13" },
          ],
          changes: [], currentTermChange: null, distinctPeople: 2,
        },
        carrecs: {
          font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
          descarregat: "29 d'agost del 2026", totalCarrecs: 27, ambFoto: 0, cobertura: "completa",
          carrecs: [
            { nom: "Marta Farrés Falgueras", carrec: "Alcaldessa", grup: "Grup Municipal del PSC", equipGovern: true, foto: null, fotoPetita: null, fitxa: null },
            ...Array.from({ length: 13 }, (_, i) => ({ nom: `Regidora Socialista ${i + 1}`, carrec: i < 8 ? `Regidora de l'àrea ${i + 1}` : "Regidora", grup: "Grup Municipal del PSC", equipGovern: i < 8, foto: null, fotoPetita: null, fitxa: null })),
            ...Array.from({ length: 6 }, (_, i) => ({ nom: `Regidor Republicà ${i + 1}`, carrec: "Regidor", grup: "Grup Municipal d'ERC", equipGovern: false, foto: null, fotoPetita: null, fitxa: null })),
            ...Array.from({ length: 4 }, (_, i) => ({ nom: `Regidor de Junts ${i + 1}`, carrec: "Regidor", grup: "Grup Municipal de Junts", equipGovern: false, foto: null, fotoPetita: null, fitxa: null })),
            ...Array.from({ length: 3 }, (_, i) => ({ nom: `Regidor Popular ${i + 1}`, carrec: "Regidor", grup: "Grup Municipal del PP", equipGovern: false, foto: null, fotoPetita: null, fitxa: null })),
          ],
        },
        participation: [{ electionId: "M20231", censusSize: 170_000, voters: 94_000, blankVotes: 1_200 }] as unknown as RadiografiaData["participation"],
        parity: { candidates: 297, womenCandidates: 144, womenCandidatesPct: 48, elected: 27, womenElected: 14, womenElectedPct: 52, heads: 11, womenHeads: 5, expectedElected: 27, complet: true },
        transparency: { items: 12, published: 9, pct: 75 },
      }),
      [],
      new Map([["sabadell", { jugable: true, quantes: 25 }]]),
      // Les medianes amb els valors del grup: són el que fa sortir el regle de
      // dispersió de la participació i l'histograma de la paritat a la plena.
      {
        participacio: {
          M20231: {
            mediana: 55.3, quants: 23, etiqueta: "de més de 50.000 habitants", percentil: 54,
            valors: [
              41.2, 44.9, 46.8, 48.1, 49.5, 50.2, 51.7, 52.4, 53.0, 53.8, 54.6, 55.3,
              55.9, 56.6, 57.2, 58.4, 59.1, 60.3, 61.8, 63.0, 64.7, 67.9, 71.4,
            ],
          },
        },
        donesAlPle: {
          mediana: 45.8, quants: 23, etiqueta: "de més de 50.000 habitants", percentil: 70,
          valors: [
            33.3, 36.4, 38.5, 40.0, 41.2, 42.9, 44.4, 45.0, 45.8, 46.2, 47.1, 47.6,
            48.1, 48.6, 50.0, 50.0, 51.9, 52.0, 52.6, 53.8, 55.6, 57.7, 61.5,
          ],
        },
      },
    );
    const camiPlena = join(dir, "sabadell-plena.html");
    writeFileSync(camiPlena, plena, "utf8");
    console.log(`fitxa de prova plena: ${camiPlena}`);
    expect(plena).toContain('class="ullada cinc"');
    expect(plena).toContain('class="ple-compacte"');
    // El regle de dispersió de la participació hi és, amb el «tu ets aquí».
    expect(plena).toContain('class="dispersio"');
    expect(plena).toContain('class="marca aquest"');
  });

  it("cada enllaç de l'índex porta a una secció que existeix", () => {
    // El seguidor que marca on ets busca cada secció per l'id de l'enllaç. Si
    // un bloc canvia d'id i l'índex no, l'enllaç deixa de portar enlloc i el
    // rail es queda mut: no peta res i no ho veu ningú fins que es fa scroll.
    const html = renderRadiografia(fitxa());
    // Des de l'índex fins al SEU tancament: la capçalera compartida també porta
    // un <nav> (el menú) i va abans, de manera que el primer </nav> del document
    // no és el d'aquí.
    const on = html.indexOf('<nav class="index"');
    const index = html.slice(on, html.indexOf("</nav>", on));
    const ancores = [...index.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!);
    expect(ancores.length).toBeGreaterThan(3);
    for (const ancora of ancores) expect(html, ancora).toContain(`id="${ancora}"`);
  });

  it("la fitxa continua sent llegible sense el JavaScript que marca la secció", () => {
    const html = renderRadiografia(fitxa());
    // El guió és l'únic de la pàgina i no hi ha d'haver res que en depengui:
    // ni un bloc amagat d'entrada, ni un enllaç que només funcioni amb ell.
    expect(html).toContain("IntersectionObserver");
    const sensePlom = html.replace(/<script>[\s\S]*?<\/script>/g, "");
    expect(sensePlom).toContain('<nav class="index"');
    expect(sensePlom).toContain('href="#participacio"');
    // Cap secció no arriba amagada esperant que el guió l'obri.
    expect(sensePlom).not.toMatch(/<section[^>]*\bhidden\b/);
    expect(sensePlom).not.toMatch(/<section[^>]*display:\s*none/);
  });
});

describe("la mediana del grup", () => {
  const participacio = [
    { electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 },
  ] as unknown as RadiografiaData["participation"];

  it("compara la participació amb la mediana dels municipis de la mateixa mida", () => {
    const html = renderRadiografia(fitxa({ participation: participacio }), [], new Map(), {
      participacio: {
        M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] },
      },
      donesAlPle: null,
    });
    expect(html).toContain("60,0 %");
    // La diferència va en punts, no en percentatge del percentatge: de 51,5 a
    // 60,0 són 8,5 punts, i mai «un 16 % més».
    expect(html).toContain("+8,5 punts per sobre del municipi del mig");
    expect(html).toContain("del municipi del mig dels 24 de més de 50.000 habitants");
    expect(html).toContain("(51,5 %)");
  });

  it("sense mediana, la xifra surt sola i no se'n inventa cap", () => {
    const html = renderRadiografia(fitxa({ participation: participacio }));
    expect(html).toContain("60,0 %");
    // El script de l'etiqueta dels gràfics porta la frase «mediana dels seus»
    // com a text que compon; el que no hi pot haver és cap mediana escrita.
    // I «Municipis de mida similar» porta les medianes de l'IBI, l'aigua i la
    // selectiva, que són seves i no de la participació: es treu de la comprovació.
    expect(
      html
        .replace(/<script id="grafics-etiqueta">[\s\S]*?<\/script>/, "")
        .replace(/<section class="bloc comparat"[\s\S]*?<\/section>/, ""),
    ).not.toContain("mediana dels");
  });

  it("amb els valors del grup dibuixa el regle de dispersió, amb el «tu ets aquí»", () => {
    const html = renderRadiografia(fitxa({ participation: participacio }), [], new Map(), {
      participacio: {
        M20231: {
          mediana: 51.5, quants: 10, etiqueta: "de més de 50.000 habitants", percentil: 88,
          valors: [40, 45, 48, 50, 51.5, 53, 55, 58, 60, 62],
        },
      },
      donesAlPle: null,
    });
    expect(html).toContain('class="dispersio"');
    // El 60,0 % del municipi ja és dins dels valors del grup: es marca la seva
    // marca, no se n'hi afegeix cap de nova que mouria la mediana.
    expect(html).toContain('class="marca aquest"');
    // I les tres xifres van escrites: una barra sola no és una dada llegible.
    expect(html).toContain("El més baix");
    expect(html).toContain("40,0 %");
    expect(html).toContain("62,0 %");
  });

  it("sense els valors del grup no hi ha regle de dispersió, i res no peta", () => {
    const html = renderRadiografia(fitxa({ participation: participacio }), [], new Map(), {
      participacio: {
        M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] },
      },
      donesAlPle: null,
    });
    expect(html).not.toContain('class="dispersio"');
  });
});

/**
 * El color d'una candidatura no el pot decidir una dada desada que ha
 * envellit: a la taula de les tres últimes eleccions de Barcelona sortien
 * «BARCELONA EN COMÚ-ECG», «BCN Canvi-Cs» i «JUNTS» de color mort, i el PP en
 * dos blaus diferents segons l'any.
 */
describe("de quin color va cada candidatura", () => {
  const fes = (sigles: string, brandId: string | null, color: string | null) =>
    colorDeCandidatura({ sigles, brandId, color } as never);

  it("mana la marca, i no el color que la font dona a cada convocatòria", () => {
    // El PP arriba amb blaus diferents el 2019 i el 2023; a la taula n'ha de fer un.
    expect(fes("PP", "pp", "#01a7e3")).toBe(fes("PP", "pp", "#234b90"));
  });

  it("dedueix la família de les sigles quan la ingesta no en va desar cap", () => {
    expect(fes("BARCELONA EN COMÚ-ECG", null, null)).toBe(fes("ECP", "comuns", null));
    expect(fes("JUNTS", null, null)).toBe(fes("Junts", "junts", null));
  });

  it("«local» no atura la pregunta: és el calaix de les no reconegudes", () => {
    // «BCN Canvi-Cs» hi era desada i es quedava grisa tot i ser Ciutadans.
    expect(fes("BCN Canvi-Cs", "local", null)).toBe(fes("C's", "cs", null));
  });

  it("una llista local de debò es queda amb el seu color, o amb el gris", () => {
    expect(fes("Som-hi Matadepera", "local", "#0a7d5e")).toBe("#0a7d5e");
    expect(fes("Som-hi Matadepera", "local", null)).toBe("#8b8b8b");
  });
});

/**
 * L'índex i el cos surten de la mateixa llista.
 *
 * Abans eren dues llistes escrites a mà: sis blocs del cos no eren a l'índex,
 * l'ordre era un altre, i el cercador —que llegeix l'índex— no els trobava.
 */
describe("el registre de seccions", () => {
  const seccions = (html: string): string[] => [...html.matchAll(/<section class="(?:bloc|joc-banda)[^"]*" id="([^"]+)"/g)].map((m) => m[1]!);
  const index = (html: string): string[] => {
    const on = html.indexOf('<nav class="index"');
    const nav = html.slice(on, html.indexOf("</nav>", on));
    return [...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!);
  };

  it("cap id no es repeteix, i tot el que és a l'índex és al cos", () => {
    const html = renderRadiografia(fitxa({ finances: finances() }));
    const ids = seccions(html);
    expect(new Set(ids).size).toBe(ids.length);
    for (const ancora of index(html)) expect(ids, ancora).toContain(ancora);
  });

  it("tot el que és al cos és a l'índex, inclosos el joc i les fonts", () => {
    const html = renderRadiografia(fitxa({ finances: finances(), parity: { candidates: 297, womenCandidates: 144, womenCandidatesPct: 48, elected: 27, womenElected: 14, womenElectedPct: 52, heads: 11, womenHeads: 5, expectedElected: 27, complet: true } }));
    const alIndex = new Set(index(html));
    for (const id of seccions(html)) expect(alIndex.has(id), id).toBe(true);
    expect(alIndex.has("joc")).toBe(true);
    expect(alIndex.has("fonts")).toBe(true);
    // Les seccions que abans no tenien id ara en tenen, i surten a l'índex.
    expect(html).toContain('<a href="#dones-i-homes">Dones i homes</a>');
    expect(html).toContain('<a href="#dades">Què en sabem</a>');
    expect(html).toContain('id="fonts"');
  });

  it("els comptes són un sol bloc: balanç, com queda i el deute any a any", () => {
    const html = renderRadiografia(fitxa({ finances: finances() }));
    expect(html).toContain('<a href="#comptes">Els comptes</a>');
    expect(html).not.toContain('href="#balanc"');
    expect(html).not.toContain('href="#com-queda"');
    expect(html).not.toMatch(/<section[^>]*id="balanc"/);
    expect(html).not.toMatch(/<section[^>]*id="com-queda"/);
    const on = html.indexOf('id="comptes"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).toContain('id="balanc"');
    expect(bloc).toContain("El balanç del mandat");
    expect(bloc).toContain('id="com-queda"');
    expect(bloc).toContain("Deute per habitant, any a any");
    // Les vuit targetes del semàfor ja no hi són.
    expect(html).not.toContain('class="indicadors"');
    // Les àncores que no són blocs també s'han de poder saltar.
    expect(html).toContain("[id]{scroll-margin-top:var(--e3)}");
  });

  it("les seccions fusionades ja no hi són: les seves àncores viuen als subtítols", () => {
    const mayors: NonNullable<RadiografiaData["mayors"]> = {
      history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" }],
      changes: [], currentTermChange: null, distinctPeople: 1,
    };
    const html = renderRadiografia(
      fitxa({
        finances: finances(), government: govern(), mayors, taxes: taxes(),
        councilChanges: { changes: [], substitutions: 2, switches: 0 },
        results: { M20231: { totalVotes: 90_000, seats: 27, candidatures: [{ sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 }] } },
      }),
    );
    const ids = seccions(html);
    for (const id of ["regidors", "alcaldies", "trajectoria", "moviments", "impostos"]) expect(ids, id).not.toContain(id);
    // Els dos blocs del resum precedeixen «El ple» al capítol «Qui mana».
    expect(ids.slice(0, 3)).toEqual(["comparat", "joc", "ple"]);
    expect(html).toContain('<a href="#ple">El ple</a>');
    const on = html.indexOf('id="ple"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).toContain("Com es reparteix el ple");
    expect(bloc).toContain('class="hemicicle"');
    expect(bloc).toMatch(/<h3 class="subtitol[^"]*" id="alcaldies">Les alcaldies des del 1979<\/h3>/);
    expect(bloc).toContain('<table class="alcaldies">');
    // Els moviments al ple són una línia al final, no una secció.
    expect(bloc).toContain('<p class="nota-linia"><b>2 persones han entrat');
    expect(html).not.toContain("<h2>Moviments al ple</h2>");
  });

  it("cada fila de les alcaldies porta a la fitxa de la persona, i la vigent a la de regidor", () => {
    const mayors: NonNullable<RadiografiaData["mayors"]> = {
      history: [
        { term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" },
        { term: "2019-2023", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2019-06-15" },
        { term: "2015-2019", name: "JULI FERNÀNDEZ OLIVARES", partyRaw: "ERC-AM", tookOfficeOn: "2015-06-13" },
      ],
      changes: [], currentTermChange: null, distinctPeople: 2,
    };
    const retrat = {
      qid: "Q1", nom: "Juli Fernàndez i Olivares", naixement: 1960, defuncio: null, cami: "/observatori/fotos/wikimedia/Q1.jpg",
      format: "jpg" as const, amplada: 240, alcada: 320, fitxer: "File:Juli.jpg",
      paginaFitxer: "https://commons.wikimedia.org/wiki/File:Juli.jpg", autor: "Algú",
      llicencia: { codi: "cc-by-sa-4.0", nom: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" },
    };
    const html = renderRadiografia(fitxa({
      government: govern(), mayors,
      fotosExalcaldes: {
        font: "Wikidata", fontImatges: "Commons", llicenciaDades: "CC0 1.0", consultat: "2026-08-30", ine5: "08187",
        totalPersones: 1, ambFoto: 1, persones: [retrat], descartades: [],
      },
      carrecs: {
        font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
        descarregat: "29 d'agost del 2026", totalCarrecs: 2, ambFoto: 0, cobertura: "completa",
        carrecs: [
          { nom: "Marta Farrés Falgueras", carrec: "Alcaldessa", grup: "Grup Municipal del PSC", equipGovern: true, foto: null, fotoPetita: null, fitxa: null },
          { nom: "Regidor Republicà", carrec: "Regidor", grup: "Grup Municipal d'ERC", equipGovern: false, foto: null, fotoPetita: null, fitxa: null },
        ],
      } as unknown as RadiografiaData["carrecs"],
    }));
    const on = html.indexOf('id="alcaldies"');
    const taula = html.slice(on, html.indexOf("</section>", on));
    // L'alcaldia vigent té fitxa de regidor i la taula hi porta: cap fitxa duplicada.
    expect(taula).toContain('<a class="qui-alcaldia" href="regidor/marta-farres-falgueras/">');
    expect(taula).not.toContain("alcaldia/marta-farres-falgueras/");
    // L'exalcalde té la seva, amb el retrat de Commons dins de l'enllaç i el crèdit sota la taula.
    expect(taula).toContain('<a class="qui-alcaldia" href="alcaldia/juli-fernandez-olivares/"><img class="cara-alcaldia petita" style="--mida:28px;" src="/observatori/fotos/wikimedia/Q1.jpg"');
    expect(taula).toContain("<summary>D'on surt el retrat</summary>");
    expect(taula).toContain("Foto: Algú, ");
    // Qui no té retrat porta les inicials del color de la seva força.
    expect(taula).toMatch(/<span class="cara-alcaldia inicials petita" style="--mida:28px;--c:#[0-9a-fA-F]{6};--t:#[0-9a-fA-F]{6}" aria-hidden="true">MF<\/span>Marta Farrés Falgueras/);
  });

  it("l'ordre és el dels capítols: qui mana, els diners, com és el poble i d'on surt", () => {
    const html = renderRadiografia(fitxa({ finances: finances(), participation: [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"] }));
    const ids = seccions(html);
    const pos = (id: string): number => ids.indexOf(id);
    // Cap comparació no ha de passar per un bloc que no hi és (-1 < tot).
    for (const id of ["mandat", "participacio", "cens", "comptes", "diners", "que-paga", "escombraries", "qui-hi-viu", "urbanisme", "seguretat", "vehicles", "dades", "fonts"]) {
      expect(ids, id).toContain(id);
    }
    // Qui mana: el mandat i el vot hi van, abans de cap xifra de diners.
    expect(pos("mandat")).toBeLessThan(pos("comptes"));
    expect(pos("participacio")).toBeLessThan(pos("comptes"));
    expect(pos("cens")).toBeLessThan(pos("comptes"));
    // Els diners: els comptes del mandat, el pressupost, el que paga la gent i les escombraries.
    expect(pos("comptes")).toBeLessThan(pos("diners"));
    expect(pos("diners")).toBeLessThan(pos("que-paga"));
    expect(pos("que-paga")).toBeLessThan(pos("escombraries"));
    // Com és el poble, després dels diners: qui hi viu el primer.
    expect(pos("escombraries")).toBeLessThan(pos("qui-hi-viu"));
    expect(pos("qui-hi-viu")).toBeLessThan(pos("urbanisme"));
    expect(pos("urbanisme")).toBeLessThan(pos("seguretat"));
    // I al final, d'on surt.
    expect(pos("vehicles")).toBeLessThan(pos("dades"));
    expect(pos("dades")).toBeLessThan(pos("fonts"));
  });

  it("«Què costa cada servei» i «Segueix estirant» ja no hi són, i les descàrregues van a «Què en sabem»", () => {
    const html = renderRadiografia(
      fitxa({
        services: { year: 2023, services: [{ label: "Clavegueram", perHead: 2, total: 1, management: "otro tipo de gestión (**)" }], medians: {} },
      }),
    );
    expect(html).not.toContain('id="serveis"');
    expect(html).not.toContain("otro tipo de gesti");
    expect(html).not.toContain('id="anar"');
    expect(html).not.toContain("Segueix estirant");
    const on = html.indexOf('id="dades"');
    const dades = html.slice(on, html.indexOf("<section", on));
    expect(dades).toContain('href="../../dades/m/sabadell.csv" download');
    expect(dades).toContain('href="../../dades/m/sabadell.json"');
    // I els mapes de quadres dels diners tampoc: deien el mateix que les barres.
    expect(renderRadiografia(fitxa({ spending: gasta() }))).not.toContain('class="quadres"');
  });

  it("la taula de candidatures es veu abans de les notes d'«Elecció a elecció»", () => {
    const history: NonNullable<RadiografiaData["history"]> = {
      series: [1979, 1983, 2019, 2023].map((year) => ({
        year, seats: 27, totalVotes: 90_000, winner: { sigles: "PSC", seats: 14, votes: 40_000 },
        winnerFamily: "psc", families: { psc: 14, erc: 6, junts: 4, pp: 3 }, candidatures: 6,
      })),
      elections: 4, firstYear: 1979, alternances: 0,
    };
    const results: RadiografiaData["results"] = {
      M20231: { totalVotes: 90_000, seats: 27, candidatures: [{ sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 }] },
    };
    const html = renderRadiografia(fitxa({ history, results }));
    expect(html).not.toMatch(/<h2>Les tres últimes/);
    const on = html.indexOf('id="historia"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).toContain('<h3 class="subtitol">Regidories per candidatura</h3>');
    expect(bloc).toContain('<table class="serie">');
    expect(bloc.indexOf("<details")).toBeGreaterThan(bloc.indexOf('<table class="serie">'));
  });
});

describe("qui seu al ple: el recompte del govern", () => {
  const carrec = (nom: string, carrec: string, grup: string, equipGovern: boolean) => ({
    nom, carrec, grup, equipGovern, foto: null, fotoPetita: null, fitxa: null,
  });
  const carrecs = (): NonNullable<RadiografiaData["carrecs"]> => ({
    font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
    descarregat: "29 d'agost del 2026", totalCarrecs: 3, ambFoto: 0, cobertura: "completa",
    carrecs: [
      carrec("Marta Farrés Falgueras", "Alcaldessa", "Grup Municipal del PSC", true),
      carrec("Pol Gibert Horcas", "Regidor", "Grup Municipal del PSC", false),
      carrec("Lluís Matas Ferrer", "Regidor", "Grup Municipal d'ERC", false),
    ],
  });
  const govern = (mayorSeats: number): NonNullable<RadiografiaData["government"]> => ({
    mayorName: "Marta Farrés Falgueras", mayorPartyRaw: "PSC-CP", mayorSigles: "PSC-CP", mayorSeats,
    winnerSigles: "PSC-CP", winnerSeats: mayorSeats, totalSeats: 27, majority: 14,
    winnerHasMajority: mayorSeats >= 14, winnerGoverns: true,
    effectiveParties: 3.2, mayorMatchMethod: "exact", mayorMatchConfidence: 1,
  });

  it("no diu «1 regidoria forma el govern» quan la seu només marca l'alcaldia", () => {
    // Sabadell: la seu electrònica marca l'alcaldessa i prou, i la fitxa
    // publicava «1 regidoria forma el govern de 27» quan en són 14.
    const html = renderRadiografia(fitxa({ carrecs: carrecs(), government: govern(14) }));
    expect(html).not.toContain("regidoria forma");
    expect(html).toContain("14 de 27 regidories");
    expect(html).toContain("majoria absoluta");
    expect(html).not.toContain("sense majoria absoluta");
    // I cap marca per persona: assenyalarien qui la seu ha marcat, no qui governa.
    expect(html).not.toMatch(/class="persona[^"]* govern"/);
    expect(html).not.toMatch(/class="grup-compacte[^"]*al-govern/);
    // Només l'alcaldia porta el càrrec escrit a sota.
    const on = html.indexOf('id="regidors"');
    const ple = html.slice(on, html.indexOf('id="alcaldies"', on) > 0 ? html.indexOf('id="alcaldies"', on) : html.indexOf("<section", on));
    expect(ple.match(/<span class="carrec">/g)?.length).toBe(1);
    expect(ple).toContain('<span class="carrec">Alcaldessa</span>');
    // I al JSON-LD de l'ajuntament, la mateixa persona amb el càrrec de la
    // seu i la seva fitxa: la portada i les dades enriquides no poden dir dos alcaldes.
    const ajuntament = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]!) as Record<string, unknown>)
      .find((o) => o["@type"] === "GovernmentOrganization")!;
    expect(ajuntament.employee).toEqual({
      "@type": "Person",
      // L'`@id` de la persona és el de la seva fitxa: el graf la reconeix a totes les pàgines.
      "@id": "https://quivoto.cat/observatori/m/sabadell/regidor/marta-farres-falgueras/#persona",
      name: "Marta Farrés Falgueras",
      jobTitle: "Alcaldessa de Sabadell",
      url: "https://quivoto.cat/observatori/m/sabadell/regidor/marta-farres-falgueras/",
    });
  });

  it("sense majoria, ho diu", () => {
    const html = renderRadiografia(fitxa({ carrecs: carrecs(), government: govern(12) }));
    expect(html).toContain("12 de 27 regidories");
    expect(html).toContain("sense majoria absoluta");
  });

  it("quan les banderes sí que quadren, continua comptant-les", () => {
    const html = renderRadiografia(fitxa({ carrecs: carrecs(), government: govern(1) }));
    expect(html).toContain("1 regidoria forma");
    expect(html).toContain('class="persona alcaldia govern"');
  });

  it("un tinent d'alcalde escrit abans que l'alcaldessa no és l'alcaldia", () => {
    // Amb la regla vella —que el càrrec portés «alcald»— el primer tinent
    // d'alcalde de la llista sortia amb la cara de qui mana.
    const c = carrecs();
    c.carrecs = [
      carrec("Pol Gibert Horcas", "Primer tinent d'alcalde", "Grup Municipal del PSC", true),
      carrec("Marta Farrés Falgueras", "Alcaldessa", "Grup Municipal del PSC", true),
      carrec("Lluís Matas Ferrer", "Regidor", "Grup Municipal d'ERC", false),
    ];
    const html = renderRadiografia(fitxa({ carrecs: c, government: govern(2) }));
    const portada = html.slice(html.indexOf('<p class="alcaldia">'), html.indexOf("</p>", html.indexOf('<p class="alcaldia">')));
    expect(portada).toContain("Marta Farrés Falgueras");
    expect(portada).toContain('href="regidor/marta-farres-falgueras/"');
    expect(portada).not.toContain("Pol Gibert");
    expect(html).toMatch(/<li class="persona alcaldia[^"]*"><a href="regidor\/marta-farres-falgueras\//);
    expect(html).not.toMatch(/<li class="persona alcaldia[^"]*"><a href="regidor\/pol-gibert-horcas\//);
    // El tinent porta la tinença escrita en curt, però no és l'alcaldia.
    expect(html).toContain('<span class="carrec">1a tinença</span>');
  });

  it("sense llista a la seu, l'alcaldia surt del registre pel nom oficial i porta a la seva fitxa", () => {
    // El càrrec del registre és el del dia de la constitució: després d'un
    // relleu diria «Alcalde» de qui ja no ho és. Mana el nom de la font oficial.
    const councillors: RadiografiaData["councillors"] = [
      { name: "POL GIBERT HORCAS", role: "Alcalde", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 1 },
      { name: "MARTA FARRES FALGUERAS", role: "Regidora", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 2 },
    ];
    const html = renderRadiografia(fitxa({ councillors, government: govern(14) }));
    const portada = html.slice(html.indexOf('<p class="alcaldia">'), html.indexOf("</p>", html.indexOf('<p class="alcaldia">')));
    // El nom és el de la font oficial, que és l'única que hi ha sense seu.
    expect(portada).toContain("Marta Farrés Falgueras");
    expect(portada).not.toContain("Pol Gibert");
    expect(portada).toContain('href="regidor/marta-farres-falgueras/"');
    expect(html).toMatch(/<li class="persona alcaldia"><a href="regidor\/marta-farres-falgueras\//);
    expect(html).not.toMatch(/<li class="persona alcaldia"><a href="regidor\/pol-gibert-horcas\//);
  });

  it("«Vicealcalde» i «5aTta.Alcaldessa» no són l'alcaldia ni sense nom oficial", () => {
    // Cardedeu, la Sénia, Viladecans: la regla local vella —«alcald» sense
    // «tinent»— coronava el primer vicealcalde o la tinença escrita curta
    // abans que la persona que de debò té l'alcaldia.
    const councillors: RadiografiaData["councillors"] = [
      { name: "NURIA VICE PRIMERA", role: "Vicealcalde", groupName: null, sigles: "ERC-AM", color: null, brandId: "erc", orderNum: 1 },
      { name: "JOAN TINENCA CURTA", role: "5aTta.Alcaldessa", groupName: null, sigles: "ERC-AM", color: null, brandId: "erc", orderNum: 2 },
      { name: "MARTA FARRES FALGUERAS", role: "Alcaldessa", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 3 },
    ];
    const html = renderRadiografia(fitxa({ councillors }));
    expect(html).toMatch(/<li class="persona alcaldia"><a href="regidor\/marta-farres-falgueras\//);
    expect(html).not.toMatch(/<li class="persona alcaldia"><a href="regidor\/nuria-vice-primera\//);
    expect(html).not.toMatch(/<li class="persona alcaldia"><a href="regidor\/joan-tinenca-curta\//);
  });

  it("un nom oficial que no lliga amb cap fila no corona l'alcaldia vella del registre", () => {
    // Tarrés: el relleu és a la font oficial però el registre encara marca
    // l'anterior com a «Alcalde President», i el destacat queia sobre ell.
    // Val més no destacar ningú que destacar qui ja no mana.
    const councillors: RadiografiaData["councillors"] = [
      { name: "POL GIBERT HORCAS", role: "Alcalde President", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 1 },
      { name: "LLUIS MATAS FERRER", role: "Regidor", groupName: null, sigles: "ERC-AM", color: null, brandId: "erc", orderNum: 2 },
    ];
    const html = renderRadiografia(
      fitxa({ councillors, government: { ...govern(14), mayorName: "Carla Nouvinguda Roca" } }),
    );
    const on = html.indexOf('id="regidors"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(bloc).not.toContain('class="persona alcaldia"');
    // I el càrrec desfasat tampoc no s'escriu al costat de ningú.
    expect(bloc).not.toContain("Alcalde President");
  });

  it("després d'un relleu, l'«Alcalde» vell del registre es calla al costat de l'alcaldia nova", () => {
    const councillors: RadiografiaData["councillors"] = [
      { name: "POL GIBERT HORCAS", role: "Alcalde", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 1 },
      { name: "MARTA FARRES FALGUERAS", role: "Regidora", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 2 },
    ];
    const html = renderRadiografia(fitxa({ councillors, government: govern(14) }));
    expect(html).toMatch(/<li class="persona alcaldia"><a href="regidor\/marta-farres-falgueras\//);
    // La cara hi és, amb el nom; el títol vell, no: exculparia el relleu.
    expect(html).toContain('title="Pol Gibert Horcas"');
    expect(html).not.toContain('title="Pol Gibert Horcas · Alcalde"');
  });

  it("la seu no actualitzada que encara diu «Alcalde» de l'anterior: el títol vell es calla", () => {
    // Castellgalí: el nom oficial mana —el relleu hi és— i el predecessor no
    // pot continuar llegint-se «Alcalde» al costat de l'alcaldia nova.
    const c = carrecs();
    c.carrecs = [
      carrec("Pol Gibert Horcas", "Alcalde", "Grup Municipal del PSC", true),
      carrec("Marta Farrés Falgueras", "Regidora", "Grup Municipal del PSC", true),
      carrec("Lluís Matas Ferrer", "Regidor", "Grup Municipal d'ERC", false),
    ];
    const html = renderRadiografia(fitxa({ carrecs: c, government: govern(2) }));
    expect(html).toMatch(/<li class="persona alcaldia[^"]*"><a href="regidor\/marta-farres-falgueras\//);
    expect(html).not.toMatch(/<li class="persona alcaldia[^"]*"><a href="regidor\/pol-gibert-horcas\//);
    expect(html).not.toContain('title="Pol Gibert Horcas · Alcalde"');
    expect(html).not.toContain('<span class="carrec">Alcalde</span>');
  });

  it("el ple compacte: una cara per regidoria, enllaçada a la seva fitxa, i el càrrec només a qui mana", () => {
    const html = renderRadiografia(fitxa({ carrecs: carrecs(), government: govern(14) }));
    const on = html.indexOf('id="ple"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    expect(html).toContain('<a href="#ple">El ple</a>');
    expect(html).toContain("Com es reparteix el ple");
    expect(bloc).toMatch(/<h3 class="subtitol[^"]*" id="regidors">Qui seu al ple<\/h3>/);
    expect(bloc.match(/<li class="persona[^"]*"><a href="regidor\//g)?.length).toBe(3);
    expect(bloc).toContain('title="Marta Farrés Falgueras · Alcaldessa"');
    // Qui no mana no porta el càrrec escrit: «Regidor» vint vegades no diu res.
    expect(bloc).not.toContain('<span class="carrec">Regidor</span>');
    // I les targetes velles ja no hi són.
    expect(html).not.toContain('class="plens');
    expect(html).not.toContain('<details class="grup');
  });
});

describe("les pastilles de sigles porten a la pàgina del partit", () => {
  const govern = (): NonNullable<RadiografiaData["government"]> => ({
    mayorName: "Marta Farrés Falgueras", mayorPartyRaw: "PSC-CP", mayorSigles: "PSC-CP", mayorSeats: 14,
    winnerSigles: "PSC-CP", winnerSeats: 14, totalSeats: 27, majority: 14,
    winnerHasMajority: true, winnerGoverns: true,
    effectiveParties: 3.2, mayorMatchMethod: "exact", mayorMatchConfidence: 1,
  });

  it("el resum de la portada enllaça partit/psc/", () => {
    const html = renderRadiografia(fitxa({
      government: govern(),
      results: { M20231: { totalVotes: 90_000, seats: 27, candidatures: [
        { sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 },
      ] } },
    }));
    const on = html.indexOf('<p class="resum">');
    const resum = html.slice(on, html.indexOf("</p>", on));
    expect(resum).toContain('href="../../partit/psc/"');
    expect(resum).toContain('class="sigla"');
    expect(resum).not.toContain("<b class=\"sigla\"");
    // El partit apareix una sola vegada dins del mateix bloc de govern.
    expect(resum).toContain('class="fx-escons" href="#ple">14 de 27 regidories</a>');
    const alcaldia = html.slice(html.indexOf('<p class="alcaldia">'), html.indexOf("</p>", html.indexOf('<p class="alcaldia">')));
    expect(alcaldia).not.toContain('href="../../partit/psc/"');
  });

  it("l'enllaç no va subratllat: el fons de color ja diu que és una peça", () => {
    const html = renderRadiografia(fitxa({ government: govern() }));
    expect(html).toContain("text-decoration:none}");
    expect(html).toContain(".resum .sigla{color:var(--t,#FBF7EE)}");
  });
});

describe("la portada i el cap de pàgina", () => {
  it("enllaça les tipografies de la marca, que cap pàgina no carregava", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain('href="../../../assets/fonts.css"');
    expect(html.indexOf("fonts.css")).toBeLessThan(html.indexOf("<style>"));
  });

  it("l'escut va al costat del nom i el seu crèdit a les fonts", () => {
    const html = renderRadiografia(
      fitxa({
        imatges: {
          escut: {
            mena: "escut", cami: "/observatori/escuts/08187.svg", format: "svg", amplada: null, alcada: null,
            derivada: false, fitxer: "File:Escut de Sabadell.svg",
            pagina: "https://commons.wikimedia.org/wiki/File:Escut_de_Sabadell.svg",
            llicencia: "cc-by-sa-4.0", llicenciaNom: "CC BY-SA 4.0", autor: null,
          },
          vista: null,
        },
      }),
    );
    const portada = html.slice(html.indexOf('<section class="portada">'), html.indexOf("</section>"));
    expect(portada).toContain('<div class="titol-amb-escut"><img class="escut" src="/observatori/escuts/08187.svg" alt="Escut de Sabadell"');
    const on = html.indexOf('id="fonts"');
    const fonts = html.slice(on, html.indexOf("</section>", on));
    expect(fonts).toContain('class="credit-imatge"');
    expect(fonts).toContain("https://commons.wikimedia.org/wiki/File:Escut_de_Sabadell.svg");
    expect(fonts).toContain("CC BY-SA 4.0");
    // Sense escut no hi ha ni silueta ni crèdit, i la fitxa es construeix igual.
    expect(renderRadiografia(fitxa())).not.toContain('class="escut"');
    expect(renderRadiografia(fitxa())).not.toContain("credit-imatge\"");
  });

  it("el full d'estil surt sense comentaris", () => {
    const html = renderRadiografia(fitxa());
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    expect(css).not.toContain("/*");
    expect(css).toContain(".preus{grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}");
  });

  it("amb nou entrades, el menú baixa sencer a la seva fila i la regla d'encongir toca els enllaços", () => {
    const html = renderRadiografia(fitxa());
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    // A 900px el menú ocupa la seva pròpia fila, com a la landing: si no,
    // l'etiqueta queia sola a una segona fila entre 720 i 900.
    expect(css).toContain(".capcalera .menu{order:1;flex:1 1 100%;margin-left:0;gap:4px 11px;justify-content:space-between}");
    // I la regla de 420px ha d'apuntar als enllaços: el contenidor no mana
    // sobre una mida que cada enllaç porta escrita.
    expect(css).toContain(".capcalera .menu a,.capcalera .menu .ara{font-size:.78rem}");
    expect(css).not.toContain(".capcalera .menu{font-size");
  });
});

/**
 * L'ullada: cinc xifres que vulguin dir alguna cosa a qui no és tècnic, amb la
 * comparació escrita en paraules. «Òrgans de govern» i «portal de transparència»
 * hi eren i no volien dir res sense el bloc que els explica.
 */
describe("l'ullada: cinc xifres en paraules", () => {
  const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
  const medianes = {
    participacio: { M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] } },
    donesAlPle: null,
  };
  const continuitat = {
    partit: { desDeLegislatura: "2011-2015", desDeAny: 2011, desDe: "2011-06-11", anys: 15, legislatures: 4, aproximat: false, ininterromput: false, forats: [], aturadaPerDesconegut: false, sigles: "PSC-CP", familia: "psc" },
    persona: null, personesDiferents: 6, forcesDiferents: 3, legislatures: 12, primeraLegislatura: "1979-1983", alternances: 2, alternancesDetall: [],
    volatilitat: { font: "", serie: [], ultima: null, mitjana: null, trams: 0, tramsFiables: 0, comparacio: null },
  } as unknown as RadiografiaData["continuitat"];
  const ullada = (html: string): string => {
    const on = html.indexOf('<section class="ullada');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("són cinc, amb aquestes etiquetes, en aquest ordre i amb la comparació en paraules", () => {
    const u = ullada(
      renderRadiografia(
        fitxa({ finances: finances(), government: govern(), spending: gasta(), participation: participacio, continuitat }),
        [],
        new Map(),
        medianes,
      ),
    );
    expect(u).toContain('class="ullada cinc"');
    const etiquetes = [...u.matchAll(/<span class="etq">([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(etiquetes).toEqual(["Despesa per habitant", "Deute per habitant", "Rebut mitjà d'IBI", "Participació el 2023", "Alcaldia"]);
    // Cada peu diu la comparació amb paraules, no només amb una barra.
    expect(u).toContain("1.200 €");
    expect(u).toContain("150 € més que la mediana del grup"); // 1.200 − 1.050
    expect(u).toContain("450 €");
    expect(u).toContain("més que 4 de cada 10 dels de la seva mida"); // percentil 40
    expect(u).toContain("362 €");
    expect(u).toContain("Mediana del grup, 348 €");
    expect(u).toContain("60,0 %");
    expect(u).toContain("8,5 punts més que la mediana del grup");
    // El xip de sigles és un <b>, no un <a>: la tessel·la sencera ja és un
    // enllaç cap a #ple, i un enllaç dins d'un enllaç no és HTML vàlid —el
    // navegador el repartia com podia i el xip sortia gegant.
    expect(u).toContain('<b class="sigla"');
    expect(u).not.toContain('<a class="sigla"');
    expect(u).toContain("des del 2011 · 4 legislatures");
    expect(u).toContain("La llista més votada");
    // I els dos blocs que no volien dir res ja no hi són.
    expect(u).not.toMatch(/òrgans de govern|transparència/i);
    expect(u).not.toContain("Cost del govern");
    // Els enllaços porten als blocs que ho expliquen.
    for (const on of ["#diners", "#comptes", "#que-paga", "#participacio", "#ple"]) expect(u).toContain(`href="${on}"`);
  });

  it("el deute es diu en paraules als extrems i la llista de l'alcaldia pot no ser la guanyadora", () => {
    const f = finances();
    f.comparison[0]!.percentile = 12;
    const u = ullada(renderRadiografia(fitxa({ finances: f, government: govern({ winnerGoverns: false, winnerSigles: "ERC-AM" }) })));
    expect(u).toContain("entre els que menys deuen dels de la seva mida");
    expect(u).toContain("No va ser la llista més votada");
    expect(u).not.toContain("hi va haver pacte");
    f.comparison[0]!.percentile = 90;
    expect(ullada(renderRadiografia(fitxa({ finances: f })))).toContain("entre els que més deuen dels de la seva mida");
  });

  it("sense rebut d'IBI publicable hi va el preu de l'aigua", () => {
    const u = ullada(renderRadiografia(fitxa({ finances: finances(), government: govern(), rebutIbi: ibi({ publicable: false }) })));
    expect(u).toContain("Paga per l'aigua");
    expect(u).toContain("1,50 €");
    expect(u).toContain("mediana del grup, 1,61 €");
    expect(u).not.toContain("Rebut mitjà d'IBI");
  });

  it("amb menys de tres xifres no hi ha ullada, i el CSS posa les cinc en fila", () => {
    const html = renderRadiografia(fitxa({ despesaProgrames: null, rebutIbi: null, preuAigua: null }));
    expect(html).not.toContain('class="ullada');
    expect(html).toContain(".ullada.cinc ul{grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}");
  });

  it("cada tessel·la amb xifra porta l'etiqueta comuna: la mediana dels de la seva mida i la font", () => {
    const u = ullada(
      renderRadiografia(
        fitxa({ finances: finances(), government: govern(), spending: gasta(), participation: participacio, continuitat }),
        [],
        new Map(),
        medianes,
      ),
    );
    // La despesa: la xifra amb l'any, la mediana del grup i la liquidació d'on surt.
    expect(u).toMatch(
      /<a href="#diners" data-nom="Gasta per habitant" data-any="\d{4}" data-valor="1\.200 €" data-extres="els de la seva mida¦mediana 1\.050 €[^"]*" data-nota="font: AOC, liquidació del \d{4}" title="Gasta per habitant: \d{4} · 1\.200 € · els de la seva mida: mediana 1\.050 €[^"]*\(font: AOC, liquidació del \d{4}\)">/,
    );
    // El deute, amb quants municipis hi ha darrere la mediana.
    expect(u).toContain(
      '<a href="#comptes" data-nom="Deu per habitant" data-any="2025" data-valor="450 €" data-extres="els de la seva mida¦mediana 520 € (23 municipis)" data-nota="font: AOC, exercici 2025"',
    );
    // L'IBI de l'Idescat, dit provisional quan ho és; la participació amb la mediana en punts.
    expect(u).toContain(
      '<a href="#que-paga" data-nom="Rebut mitjà d\'IBI" data-any="2025" data-valor="362 €" data-extres="els de la seva mida¦mediana 348 € (23 municipis)" data-nota="font: Idescat, 2025 (provisional)"',
    );
    expect(u).toContain(
      '<a href="#participacio" data-nom="Va anar a votar" data-any="2023" data-valor="60,0 %" data-extres="els de la seva mida¦mediana 51,5 % (24 municipis)" data-nota="font: Generalitat, municipals del 2023"',
    );
    // La de sigles no és una xifra i no porta etiqueta.
    expect(u).toContain('<a href="#ple">');
    expect(u).not.toMatch(/<a href="#ple"[^>]*data-valor/);
  });

  it("sense mediana del grup, la tessel·la porta la xifra i la font i cap línia de més", () => {
    const f = finances();
    f.comparison[0]!.median = null;
    const u = ullada(renderRadiografia(fitxa({ finances: f, government: govern() })));
    expect(u).toContain('<a href="#comptes" data-nom="Deu per habitant" data-any="2025" data-valor="450 €" data-nota="font: AOC, exercici 2025"');
    expect(u).not.toMatch(/<a href="#comptes"[^>]*data-extres/);
  });
});

/*
 * L'hemicicle amb el que la fitxa ja sap del ple: els vots de cada
 * candidatura i, quan té la llista de regidors, qui seu a cada escó i quins
 * grups formen govern. Res d'això no és una consulta nova: són les mateixes
 * dades que pinten la llegenda i «Qui seu al ple».
 */
describe("l'hemicicle: cada escó diu els vots, qui hi seu i si és al govern", () => {
  const results: RadiografiaData["results"] = {
    M20231: {
      totalVotes: 90_000,
      seats: 27,
      candidatures: [
        { sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 },
        { sigles: "ERC-AM", brandId: "erc", color: null, votes: 15_000, seats: 6, share: 16.7 },
        { sigles: "JUNTS", brandId: "junts", color: null, votes: 11_000, seats: 4, share: 12.2 },
        { sigles: "PP", brandId: "pp", color: null, votes: 8_000, seats: 3, share: 8.9 },
      ],
    },
  };
  const hemicicle = (html: string): string => {
    const on = html.indexOf('<figure class="hemicicle">');
    return on < 0 ? "" : html.slice(on, html.indexOf("</figure>", on));
  };
  const regidor = (nom: string, grup: string, carrec = "Regidor", equipGovern = false) => ({
    nom, carrec, grup, equipGovern, foto: null, fotoPetita: null, fitxa: null,
  });

  it("sense llista de regidors, cada escó diu el grup, el recompte i els vots, i el govern surt de l'alcaldia", () => {
    const h = hemicicle(renderRadiografia(fitxa({ results, government: govern() })));
    expect(h.match(/<circle /g)).toHaveLength(27);
    expect(h.match(/data-nom="PSC-CP" data-valor="14 de 27 regidories · al govern" data-extres="vots¦40.000 · 44,4 %"/g)).toHaveLength(14);
    expect(h.match(/data-nom="ERC-AM" data-valor="6 de 27 regidories" data-extres="vots¦15.000 · 16,7 %"/g)).toHaveLength(6);
    expect(h).toContain("<title>PSC-CP: 14 de 27 regidories · al govern · vots: 40.000 · 44,4 %</title>");
    expect(h).not.toContain('data-valor="6 de 27 regidories · al govern"');
  });

  it("amb la seu electrònica, l'escó diu la persona, l'alcaldia la primera del seu grup, i el govern segons les banderes", () => {
    const carrecs: RadiografiaData["carrecs"] = {
      font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
      descarregat: "29 d'agost del 2026", totalCarrecs: 27, ambFoto: 0, cobertura: "completa",
      carrecs: [
        regidor("Pol Gibert Horcas", "PSC-CP", "Primer tinent d'alcaldia", true),
        regidor("Marta Farrés Falgueras", "PSC-CP", "Alcaldessa", true),
        ...Array.from({ length: 12 }, (_, i) => regidor(`Regidora Socialista ${i + 1}`, "PSC-CP", "Regidora", i < 12)),
        regidor("Gabriel Fernàndez Díaz", "ERC-AM"),
        ...Array.from({ length: 5 }, (_, i) => regidor(`Regidor Republicà ${i + 1}`, "ERC-AM")),
        regidor("Lluís Matas Ferrer", "No adscrits"),
      ],
    };
    const h = hemicicle(renderRadiografia(fitxa({ results, government: govern(), carrecs })));
    // L'alcaldia és el primer escó del seu grup, encara que la seu l'escrigui segona.
    const primerPsc = h.indexOf('data-nom="Marta Farrés Falgueras"');
    const gibert = h.indexOf('data-nom="Pol Gibert Horcas"');
    expect(primerPsc).toBeGreaterThan(0);
    expect(gibert).toBeGreaterThan(primerPsc);
    expect(h).toContain(
      'data-nom="Marta Farrés Falgueras" data-valor="PSC-CP · al govern" data-extres="vots¦40.000 · 44,4 %‖regidories¦14 de 27"',
    );
    expect(h).toContain("<title>Marta Farrés Falgueras: PSC-CP · al govern · vots: 40.000 · 44,4 % · regidories: 14 de 27</title>");
    expect(h).toContain('data-nom="Gabriel Fernàndez Díaz" data-valor="ERC-AM" data-extres="vots¦15.000 · 16,7 %‖regidories¦6 de 27"');
    // Els escons sense nom (Junts, PP: la seu no els porta) tornen a dir el grup; el no adscrit no seu enlloc.
    expect(h.match(/data-nom="JUNTS" data-valor="4 de 27 regidories"/g)).toHaveLength(4);
    expect(h).not.toContain("Lluís Matas Ferrer");
  });

  it("quan la seu només marca l'alcaldia, el govern surt de la mètrica i no de les banderes", () => {
    // Sabadell: banderes incompletes (1 < 14). L'alcaldia és del PSC, i el PSC és al govern; ERC, no.
    const carrecs: RadiografiaData["carrecs"] = {
      font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
      descarregat: "29 d'agost del 2026", totalCarrecs: 27, ambFoto: 0, cobertura: "completa",
      carrecs: [regidor("Marta Farrés Falgueras", "PSC-CP", "Alcaldessa", true), regidor("Gabriel Fernàndez Díaz", "ERC-AM")],
    };
    const h = hemicicle(renderRadiografia(fitxa({ results, government: govern(), carrecs })));
    expect(h).toContain('data-nom="Marta Farrés Falgueras" data-valor="PSC-CP · al govern"');
    expect(h).toContain('data-nom="Gabriel Fernàndez Díaz" data-valor="ERC-AM" data-extres');
  });

  it("sense seu, el registre de la Generalitat posa els noms, llegibles i amb l'alcaldia la primera", () => {
    const councillors: RadiografiaData["councillors"] = [
      { name: "POL GIBERT HORCAS", role: "Regidor", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 1 },
      { name: "MARTA FARRES FALGUERAS", role: "Alcaldessa", groupName: null, sigles: "PSC-CP", color: null, brandId: "psc", orderNum: 2 },
      { name: "GABRIEL FERNANDEZ DIAZ", role: "Regidor", groupName: null, sigles: "ERC-AM", color: null, brandId: "erc", orderNum: 3 },
    ];
    const h = hemicicle(renderRadiografia(fitxa({ results, government: govern(), councillors })));
    expect(h).toContain('data-nom="Marta Farres Falgueras" data-valor="PSC-CP · al govern"');
    expect(h.indexOf('data-nom="Marta Farres Falgueras"')).toBeLessThan(h.indexOf('data-nom="Pol Gibert Horcas"'));
    expect(h).toContain('data-nom="Gabriel Fernandez Diaz" data-valor="ERC-AM"');
    expect(h).not.toContain("GABRIEL");
  });
});

describe("les pastilles de context", () => {
  it("porten a la comarca, a la prova i al comparador, i a l'AMB quan hi és", () => {
    const html = pastillesContext(
      fitxa({ amb: { member: true, municipis: 36, materies: [] } }),
      new Map([["sabadell", { jugable: true, quantes: 25 }]]),
    );
    expect(html).toContain('<ul class="pastilles-context">');
    expect(html).toContain('href="../../c/valles-occidental/"');
    expect(html).toContain('href="../../amb/"');
    expect(html).toContain('href="../../preguntes/sabadell/prova/"');
    expect(html).toContain('href="../../comparador/?m=sabadell"');
    expect(html).not.toContain("mapa/");
  });

  it("sense prova jugable porta a les preguntes, i sense AMB no en parla", () => {
    const html = pastillesContext(fitxa(), new Map([["sabadell", { jugable: false, quantes: 12 }]]));
    expect(html).toContain('href="../../preguntes/sabadell/"');
    expect(html).not.toContain("prova/");
    expect(html).not.toContain("amb/");
  });

  it("viuen a la banda del 23-M, com a última fila", () => {
    const html = renderRadiografia(fitxa(), [], new Map([["sabadell", { jugable: true, quantes: 25 }]]));
    const on = html.indexOf('<section class="joc-banda" id="joc"');
    const joc = html.slice(on, html.indexOf("</section>", on));
    expect(joc).toContain('class="pastilles-context"');
    expect(joc.indexOf('class="pastilles-context"')).toBeGreaterThan(joc.indexOf("<details"));
  });
});

/**
 * La banda del 23-M: l'única peça de la fitxa que parla de l'elecció, i era al
 * 96 % de l'scroll. Ara va sota l'ullada i abans de l'índex.
 */
describe("la banda «Què t'hi jugues»", () => {
  const history = (alternances: number): NonNullable<RadiografiaData["history"]> => ({
    series: [1979, 1983, 2019, 2023].map((year) => ({
      year, seats: 27, totalVotes: 90_000, winner: { sigles: "PSC", seats: 14, votes: 40_000 },
      winnerFamily: "psc", families: { psc: 14, erc: 6, junts: 4, pp: 3 }, candidatures: 6,
    })),
    elections: 12, firstYear: 1979, alternances,
  });
  const banda = (html: string): string => {
    const on = html.indexOf('<section class="joc-banda" id="joc"');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("va entre l'ullada i l'índex, amb la papereta, quatre tires i el botó a la prova", () => {
    const html = renderRadiografia(
      fitxa({ government: govern(), history: history(2), finances: finances() }),
      [],
      new Map([["sabadell", { jugable: true, quantes: 25 }]]),
    );
    const on = html.indexOf('<section class="joc-banda" id="joc"');
    expect(on).toBeGreaterThan(html.indexOf('<section class="ullada'));
    expect(on).toBeLessThan(html.indexOf('<nav class="index"'));
    const b = banda(html);
    expect(b).toContain('class="papereta"');
    expect(b).toContain("Què t'hi jugues el 23 de maig del 2027");
    const etiquetes = [...b.matchAll(/<span class="etq">([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(etiquetes).toEqual(["Regidories", "Majoria absoluta", "Alcaldia actual", "Canvis de mans des del 1979"]);
    expect(b).toContain('<span class="xifra">27</span>');
    expect(b).toContain('<span class="xifra">14</span>');
    expect(b).toContain('href="../../partit/psc/"');
    expect(b).toContain("14 de 27 · majoria absoluta");
    expect(b).toContain('<span class="xifra">2</span>');
    expect(b).toContain("en 12 eleccions");
    expect(b).toContain('class="boto-joc" href="../../preguntes/sabadell/prova/"');
    expect(b).toContain('href="/#avisam"');
    expect(b).toContain("el quart diumenge de maig");
    expect(b).toContain('class="pastilles-context"');
    // La banda té accés directe a l'índex i manté l'àncora antiga.
    expect(html).not.toMatch(/<section class="bloc[^"]*" id="joc"/);
    expect(html).toContain('<a href="#joc">Municipals 2027</a>');
    expect(html.match(/id="joc"/g)?.length).toBe(1);
    // I la mascota porta el seu CSS, sense comentaris.
    expect(html).toContain(".papereta .parpelles circle");
  });

  it("sense prova jugable porta a les preguntes, i sense conjunt diu que s'està preparant", () => {
    const nomesLlegir = banda(renderRadiografia(fitxa({ government: govern() }), [], new Map([["sabadell", { jugable: false, quantes: 12 }]])));
    expect(nomesLlegir).toContain('class="boto-joc" href="../../preguntes/sabadell/"');
    expect(nomesLlegir).not.toContain("prova/");
    const res = banda(renderRadiografia(fitxa({ government: govern() })));
    expect(res).toContain("Estem preparant una brúixola electoral per a Sabadell");
    expect(res).not.toContain('class="boto-joc"');
    expect(res).toContain('href="/#avisam"');
  });

  it("en minoria ho diu, i sense història no s'inventa cap canvi de mans", () => {
    const b = banda(renderRadiografia(fitxa({ government: govern({ mayorSeats: 12, winnerSeats: 12, winnerHasMajority: false }) })));
    expect(b).toContain("12 de 27 · en minoria");
    expect(b).not.toContain("Canvis de mans");
    const cap = banda(renderRadiografia(fitxa({ government: govern(), history: history(0) })));
    expect(cap).toContain('<span class="xifra">Cap</span>');
    expect(cap).toContain("la mateixa força ha guanyat les 12 eleccions");
  });
});

describe("el ple del 2027, deduït del padró", () => {
  const barcelona = { population: 1_731_649, populationYear: 2025, electoralSystem: "llistes tancades" };

  it("Barcelona passa de 41 a 43 regidories, i la majoria de 21 a 22", () => {
    const ple = pleDel2027(barcelona, 41)!;
    expect(ple).toMatchObject({ regidories: 43, majoria: 22, sistema: "llistes tancades", canviaMida: true, canviaSistema: false });
    const frase = fraseCanviDelPle(ple, "Barcelona");
    expect(frase).toContain("El 2023 el ple tenia 41 regidories; amb el padró de l'1 de gener del 2025");
    expect(frase).toContain("en tindrà 43");
    expect(frase).toMatch(/passa de\s+21 a 22/);
    expect(frase).toContain("xifres oficials de població vigents quan es convoquin");
  });

  it("si no canvia res no hi ha cap frase", () => {
    const ple = pleDel2027({ population: 224_092, populationYear: 2025, electoralSystem: "llistes tancades" }, 27)!;
    expect(ple).toMatchObject({ regidories: 27, majoria: 14, canviaMida: false, canviaSistema: false });
    expect(fraseCanviDelPle(ple, "Sabadell")).toBe("");
  });

  it("per sobre de 250 habitants les llistes obertes passen a tancades, i al revés", () => {
    const amunt = pleDel2027({ population: 263, populationYear: 2025, electoralSystem: "Llistes obertes" }, 5)!;
    expect(amunt).toMatchObject({ regidories: 7, sistema: "llistes tancades", sistema2023: "llistes obertes", canviaMida: true, canviaSistema: true });
    expect(fraseCanviDelPle(amunt, "Rocafort")).toContain("El 2023 Rocafort votava amb llistes obertes");
    const avall = pleDel2027({ population: 250, populationYear: 2025, electoralSystem: "llistes tancades" }, 7)!;
    expect(avall).toMatchObject({ regidories: 5, sistema: "llistes obertes", canviaSistema: true });
  });

  it("el consell obert no depèn de la població: es conserva, i no s'hi compten regidories", () => {
    const ple = pleDel2027({ population: 28, populationYear: 2025, electoralSystem: "Consell obert" }, 1)!;
    expect(ple).toMatchObject({ sistema: "consell obert", regidories: 1, canviaMida: false, canviaSistema: false });
  });

  it("sense padró no s'inventa res", () => {
    expect(pleDel2027({ population: null, electoralSystem: "llistes tancades" }, 41)).toBeNull();
  });

  const banda = (html: string): string => {
    const on = html.indexOf('<section class="joc-banda" id="joc"');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("la banda «Què t'hi jugues» diu les regidories del 2027 i les d'ara", () => {
    const base = fitxa({ government: govern({ mayorSeats: 10, winnerSeats: 11, totalSeats: 41, majority: 21, winnerHasMajority: false }) });
    const b = banda(renderRadiografia({
      ...base,
      municipality: { ...base.municipality, ...barcelona, councilSeats: 43 } as RadiografiaData["municipality"],
      results: { M20231: { totalVotes: 600_000, seats: 41, candidatures: [] } },
    }));
    expect(b).toContain('<span class="xifra">43</span>');
    expect(b).toContain('<span class="xifra">22</span>');
    expect(b).toContain("ara en són 41");
    expect(b).toContain("de 41 al ple d'ara");
    expect(b).toContain("El ple canvia.");
    expect(b).toContain("LOREG, art. 179");
  });

  it("en consell obert la banda diu que es vota l'alcaldia", () => {
    const base = fitxa({ government: govern({ mayorSeats: 1, winnerSeats: 1, totalSeats: 1, majority: 1 }) });
    const b = banda(renderRadiografia({
      ...base,
      municipality: { ...base.municipality, population: 28, populationYear: 2025, electoralSystem: "Consell obert" } as RadiografiaData["municipality"],
      results: { M20231: { totalVotes: 20, seats: 1, candidatures: [] } },
    }));
    expect(b).toContain("L'alcaldia");
    expect(b).not.toContain('<span class="etq">Majoria absoluta</span>');
    expect(b).toContain("funciona amb consell obert");
  });
});

describe("paritat: sense dada quan la font no porta les llistes senceres", () => {
  const base = { candidates: 984, womenCandidates: 468, womenCandidatesPct: 48, elected: 41, womenElected: 20, womenElectedPct: 49, heads: 24, womenHeads: 7, expectedElected: 43, complet: false };

  it("el denominador del ple són les regidories del 2023, no les del padró d'ara", () => {
    const a = avaluaParitat(base, { seients2023: 41, llistes2023: 24 });
    expect(a).toMatchObject({ completa: true, escons: 41, llistesSenceres: true, capsFiables: true });
    // Sense el recompte del 2023, com abans: el de la mètrica.
    expect(avaluaParitat(base).completa).toBe(false);
  });

  it("caps de llista «0 de 0» i llistes de dues persones són sense dada", () => {
    const pobre = { candidates: 2, womenCandidates: 0, womenCandidatesPct: 0, elected: 2, womenElected: 0, womenElectedPct: 0, heads: 0, womenHeads: 0, expectedElected: 7, complet: false };
    const a = avaluaParitat(pobre, { seients2023: 7, llistes2023: 2 });
    expect(a).toMatchObject({ completa: false, llistesSenceres: false, capsFiables: false });
    const html = renderRadiografia(fitxa({
      parity: pobre,
      results: { M20231: { totalVotes: 300, seats: 7, candidatures: [] } },
    }));
    const on = html.indexOf('<ul class="paritat">');
    const bloc = html.slice(on, html.indexOf("</ul>", on));
    expect(bloc).not.toContain("0 de 0");
    expect(bloc).not.toMatch(/<span class="gran">0 %<\/span>/);
    expect(bloc.match(/Sense dada/g)?.length).toBe(3);
    expect(bloc).toContain("no marca qui encapçalava cada llista");
  });

  it("amb llistes tancades, menys titulars que llistes per regidories és una llista incompleta", () => {
    const curta = { ...base, candidates: 500, expectedElected: 41, complet: true };
    expect(avaluaParitat(curta, { seients2023: 41, llistes2023: 24 }).llistesSenceres).toBe(false);
    // I els caps, si no quadren amb les candidatures que es van presentar, tampoc.
    expect(avaluaParitat({ ...base, heads: 20 }, { seients2023: 41, llistes2023: 24 }).capsFiables).toBe(false);
  });
});

describe("què en sabem: la transparència en recompte", () => {
  const item = (key: string, label: string, published: boolean) => ({
    key, label, published, auto: false, notApplicable: false, updatedOn: null, updatedYear: 2025, bulk: false,
    catalunya: { published: 835, of: 936 },
  });

  it("diu quants apartats publica i plega la llista", () => {
    const html = renderRadiografia(
      fitxa({
        transparency: {
          items: 12, published: 9, pct: 75,
          detail: [item("a", "Retribucions dels càrrecs", true), item("b", "Cartipàs", true), item("c", "Agenda", false)],
        },
      }),
    );
    expect(html).toContain("publica <b>9 dels 12 apartats</b>");
    expect(html).toContain("<summary>Els 2 apartats que hi consten publicats, un per un</summary>");
    expect(html).toContain("Retribucions dels càrrecs");
    expect(html).not.toContain("El que hi consta publicat</h3>");
    // La llista només diu el que hi consta com a publicat: mai acusa.
    expect(html).not.toContain("Agenda");
  });
});

describe("com ha anat la seguretat", () => {
  const crim = (): NonNullable<RadiografiaData["criminalitat"]> => ({
    font: {
      nom: "Balanç de criminalitat (4t trimestre: any sencer)",
      organisme: LLICENCIA_INTERIOR.organisme,
      url: "https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/balances",
      llicencia: LLICENCIA_INTERIOR,
      consultat: "2026-08-30",
      balancos: [
        { any: 2025, trimestre: 4, fitxer: "1509012.px", titol: "Municipios mayores de 20.000", llindar: 20_000, url: "https://x" },
      ],
    },
    cobertura: "mes-de-20000",
    llindar: { habitants: 20_000, nota: NOTA_LLINDAR },
    context: { decideixLAjuntament: false, nota: NOTA_COMPETENCIES },
    mandat: { desDe: 2023 },
    anys: [2023, 2024, 2025],
    darrerAny: 2025,
    poblacio: [{ any: 2025, habitants: CENS_2025, anyPadro: 2025 }],
    total: {
      clau: "total", nom: "Total d'infraccions penals", nivell: 1, fitxa: true,
      serie: [{ any: 2023, fets: 12_000 }, { any: 2024, fets: 12_500 }, { any: 2025, fets: 13_000 }],
      perMil: [{ any: 2023, valor: 53.6 }, { any: 2024, valor: 55.8 }, { any: 2025, valor: 58 }],
      canviUltimAny: { desDe: 2024, fins: 2025, abs: 500, pct: 4 },
      canviMandat: { desDe: 2023, fins: 2025, abs: 1_000, pct: 8.3 },
    },
    tipus: [],
    ranquing: {
      posicio: 9, de: 70, any: 2025,
      criteri: "fets penals coneguts per 1.000 habitants (total d'infraccions penals)",
      ordre: "el 1r és el que en té més per 1.000 habitants",
    },
    nota: NOTA_FETS_CONEGUTS,
  });

  it("la secció hi és, surt a l'índex, i la frase va abans que cap taula", () => {
    const html = renderRadiografia(fitxa({ criminalitat: crim() }));
    expect(html).toContain('id="seguretat"');
    expect(html).toContain("Com ha anat la seguretat");
    expect(html).toContain('href="#seguretat"');
    expect(html).toContain("El 2025 es van conèixer <b>13.000</b> fets penals");
    // El rànquing mai sense el denominador.
    expect(html).toContain("el <b>9è</b> dels <b>70</b> municipis catalans amb dada");
  });

  it("la mediana del grup i el compte de coberts arriben pel paràmetre nou", () => {
    const html = renderRadiografia(fitxa({ criminalitat: crim() }), [], new Map(), undefined, undefined, {
      grup: { nom: "de més de 100.000 habitants", quants: 10, medianaPerMil: { total: 61.2 } },
      coberts: 70,
    });
    expect(html).toContain("61,2");
    expect(html).toContain("entre els 10 de la seva mida amb dada");
    expect(html).toContain("els de la seva mida");
  });

  it("el municipi que no és al balanç no perd el bloc: el buit s'ha de dir", () => {
    const html = renderRadiografia(fitxa(), [], new Map(), undefined, undefined, { grup: null, coberts: 70 });
    expect(html).toContain('id="seguretat"');
    expect(html).toContain("més de 20.000 habitants");
    expect(html).toContain("70 a Catalunya");
    // Sabadell passa del llindar: la fitxa diu que el forat és de la font.
    expect(html).toContain("hauria de formar part");
    expect(html).toContain("Mossos");
  });
});

/**
 * La portada de la fitxa i els enllaços que en surten: la cara de l'alcaldia
 * és la mateixa que a la seva fitxa de persona, la comarca porta a la seva
 * pàgina, i les xifres que tenen rànquing hi porten. I el balanç del mandat
 * no pinta cap veredicte.
 */
describe("la portada: la cara de l'alcaldia, la comarca i «entre els 947»", () => {
  const carrec = (nom: string, carrec: string, foto: string | null, fotoPetita: string | null) => ({
    nom, carrec, grup: "Grup Municipal del PSC", equipGovern: true, foto, fotoPetita, fitxa: null,
  });
  const seu = (alcaldessa: ReturnType<typeof carrec>): NonNullable<RadiografiaData["carrecs"]> => ({
    font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
    descarregat: "29 d'agost del 2026", totalCarrecs: 2, ambFoto: 1, cobertura: "completa",
    carrecs: [alcaldessa, carrec("Pol Gibert Horcas", "Regidor", null, null)],
  });
  const portada = (html: string): string =>
    html.slice(html.indexOf('<p class="alcaldia">'), html.indexOf("</p>", html.indexOf('<p class="alcaldia">')));
  const ullada = (html: string): string => {
    const on = html.indexOf('<section class="ullada');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("la cara de la capçalera és el retrat gran de la seu, el mateix que la fitxa de la persona", () => {
    // `publish.ts` escriu la pàgina de la persona amb `carrec.foto ?? carrec.fotoPetita`;
    // la capçalera ha d'ensenyar exactament aquest.
    const html = renderRadiografia(
      fitxa({ carrecs: seu(carrec("Marta Farrés Falgueras", "Alcaldessa", "/observatori/fotos/320/20338.webp", "/observatori/fotos/160/20338.webp")), government: govern() }),
    );
    const p = portada(html);
    expect(p).toContain('<img class="cara-alcaldia" style="" src="/observatori/fotos/320/20338.webp" alt="" width="52" height="52" loading="lazy">');
    expect(p).not.toContain("inicials");
    expect(p).toContain('href="regidor/marta-farres-falgueras/"');
  });

  it("amb només el retrat petit, va el petit; sense cap, les inicials amb el color de la força", () => {
    const petit = portada(
      renderRadiografia(fitxa({ carrecs: seu(carrec("Marta Farrés Falgueras", "Alcaldessa", null, "/observatori/fotos/160/20338.webp")), government: govern() })),
    );
    expect(petit).toContain('src="/observatori/fotos/160/20338.webp"');
    const sense = portada(
      renderRadiografia(fitxa({ carrecs: seu(carrec("Marta Farrés Falgueras", "Alcaldessa", null, null)), government: govern() })),
    );
    // La mateixa peça que fa servir tot el web (cara.ts): mateixa classe,
    // mateixes inicials, i sempre de la mateixa mida.
    expect(sense).toMatch(/<span class="cara-alcaldia inicials" style="--c:#[0-9a-fA-F]{6};--t:#[0-9a-fA-F]{6}" aria-hidden="true">MF<\/span>/);
    expect(sense).not.toContain("<img");
  });

  it("la comarca de la capçalera enllaça a la seva pàgina; la província es queda com a text", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain('<p class="micro"><a href="../../c/valles-occidental/">Vallès Occidental</a> · Barcelona</p>');
    // I és el mateix camí que «On continua» al final de la fitxa.
    expect(html).toContain('<a href="../../c/valles-occidental/"><b>Vallès Occidental</b>');
  });

  it("l'ullada porta «entre els 947» al rànquing només on n'hi ha: IBI i participació, i mai despesa ni deute", () => {
    const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
    const u = ullada(renderRadiografia(fitxa({ finances: finances(), government: govern(), spending: gasta(), participation: participacio })));
    const enllacos = [...u.matchAll(/<a class="entre-947" href="([^"]+)">entre els 947<\/a>/g)].map((m) => m[1]);
    expect(enllacos).toEqual(["../../ranquings/#ibi", "../../ranquings/#participacio"]);
    // Fora de la tessel·la, que ja és un enllaç: mai un <a> dins d'un <a>.
    expect(u).toMatch(/<\/a><a class="entre-947" href="\.\.\/\.\.\/ranquings\/#ibi">/);
    const tesselaIbi = u.slice(u.indexOf('<a href="#que-paga">'), u.indexOf("</a>", u.indexOf('<a href="#que-paga">')));
    expect(tesselaIbi).not.toContain("entre-947");
    // Ni a la despesa ni al deute: no hi ha cap rànquing que els ordeni.
    for (const on of ["#diners", "#comptes"]) {
      const tessel·la = u.slice(u.indexOf(`<a href="${on}">`), u.indexOf("</li>", u.indexOf(`<a href="${on}">`)));
      expect(tessel·la).not.toContain("entre els 947");
    }
  });

  it("quan l'aigua substitueix l'IBI, l'enllaç va al rànquing de l'aigua", () => {
    const u = ullada(renderRadiografia(fitxa({ finances: finances(), government: govern(), rebutIbi: ibi({ publicable: false }) })));
    expect(u).toContain('href="../../ranquings/#aigua"');
    expect(u).not.toContain('href="../../ranquings/#ibi"');
  });

  it("i el CSS que treu l'enllaç de la graella hi és", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain(".ullada li:has(> .entre-947){display:flex;flex-direction:column}");
    expect(html).toContain(".ullada a.entre-947{display:block;flex:0 0 auto;min-height:0");
  });

  it("«Canvis de mans» a la banda del 23-M enllaça al rànquing d'alternances", () => {
    const history = { series: [], elections: 12, firstYear: 1979, alternances: 2 } as unknown as RadiografiaData["history"];
    const html = renderRadiografia(fitxa({ history }));
    expect(html).toContain('Canvis de mans des del 1979');
    expect(html).toContain('en 12 eleccions · <a class="entre-947" href="../../ranquings/#alternances">entre els 947</a>');
  });
});

describe("el balanç del mandat no pinta cap veredicte", () => {
  it("la diferència va en tinta normal: cap verd ni cap coral per fila", () => {
    const html = renderRadiografia(fitxa({ finances: finances() }));
    // Les classes de direcció es queden a l'HTML —hi són per a qui les vulgui
    // llegir— però cap regla les pinta.
    expect(html).toMatch(/<tr class="(millor|pitjor|igual)">/);
    expect(html).not.toMatch(/\.balanc tr\.millor \.canvi\{color/);
    expect(html).not.toMatch(/\.balanc tr\.pitjor \.canvi\{color/);
    expect(html).not.toContain("#1d7a4f");
    expect(html).not.toContain("#7fd6a8");
    // «Sense canvi» s'atenua, que no és cap judici.
    expect(html).toContain(".balanc tr.igual .canvi{color:var(--ink-suau)");
    // La direcció es llegeix per la fletxa, que porta el seu text.
    expect(html).toMatch(/<td class="fletxa" aria-label="(puja|baixa|sense canvi)">/);
  });
});

describe("«Qui hi viu» a la fitxa: tres columnes com a molt, i l'etiqueta dels gràfics", () => {
  it("la graella de tessel·les es fixa a tres columnes, dues a tauleta i una a telèfon", () => {
    expect(RADIOGRAFIA_CSS).toContain(".gent-tires{grid-template-columns:repeat(3,minmax(0,1fr))}");
    expect(RADIOGRAFIA_CSS).toContain("@media (max-width:760px){ .gent-tires{grid-template-columns:repeat(2,minmax(0,1fr))} }");
    expect(RADIOGRAFIA_CSS).toContain("@media (max-width:440px){ .gent-tires{grid-template-columns:minmax(0,1fr)} }");
    // I la taula de les edats llisca ella sola en estret, no la pàgina.
    expect(RADIOGRAFIA_CSS).toContain(".taula-envolta{overflow-x:auto");
  });

  it("la fitxa sencera porta el script de l'etiqueta una sola vegada, abans de tancar el cos", () => {
    const html = renderRadiografia(fitxa());
    expect(html.match(/<script id="grafics-etiqueta">/g)?.length).toBe(1);
    expect(html.indexOf('<script id="grafics-etiqueta">')).toBeLessThan(html.indexOf("</body>"));
    // I el CSS de l'etiqueta hi és, via GRAFICS_CSS.
    expect(html).toContain(".etiqueta-grafic{position:fixed");
  });
});

/**
 * «Municipis de mida similar»: el resum de les comparacions que fins ara anaven
 * escampades per la fitxa. Deu files fixes, cadascuna amb la posició dins del
 * grup en una barra i en una frase, i cap veredicte.
 */
describe("on cau entre els seus", () => {
  const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
  const medianes = {
    participacio: { M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] } },
    donesAlPle: { mediana: 44, quants: 22, etiqueta: "de més de 50.000 habitants", percentil: 72, valors: [] },
  };
  const paritat = {
    candidates: 297, womenCandidates: 144, womenCandidatesPct: 48, elected: 27, womenElected: 14,
    womenElectedPct: 52, heads: 11, womenHeads: 5, expectedElected: 27, complet: true,
  } as unknown as RadiografiaData["parity"];
  const riquesa = {
    font: { ine: { organisme: "INE", conjunt: "ADRH", extret: "2026-08-29" } },
    context: { decideixLAjuntament: false, nota: "", sensePostEleccions: null },
    any: 2023,
    cobertura: { municipisAmbDada: 927, de: 947, nota: "" },
    indicadors: [{
      clau: "rendaNetaPersona", etiqueta: "Renda neta per persona", unitat: "€", nota: "", any: 2023, valor: 14_500,
      darrerAnyPropi: 2023, serie: [], variacio: null,
      comparacio: {
        grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 23 },
        percentil: 50, mediana: 14_500, diferencia: 0, percentual: 0,
      },
      catalunya: null,
    }],
  } as unknown as RadiografiaData["riquesa"];
  const completa = () =>
    renderRadiografia(fitxa({ finances: finances(), participation: participacio, parity: paritat, riquesa }), [], new Map(), medianes);
  const bloc = (html: string): string => {
    const on = html.indexOf('id="comparat"');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("és un bloc amb id, entre l'ullada i la banda del 23-M, i l'índex hi porta el primer", () => {
    const html = completa();
    expect(html).toContain('<section class="bloc comparat" id="comparat">');
    expect(html).toContain("<h2>Municipis de mida similar</h2>");
    const ullada = html.indexOf('<section class="ullada');
    const comparat = html.indexOf('id="comparat"');
    const index = html.indexOf('<nav class="index"');
    expect(ullada).toBeGreaterThan(0);
    expect(comparat).toBeGreaterThan(ullada);
    expect(index).toBeGreaterThan(comparat);
    const nav = html.slice(index, html.indexOf("</nav>", index));
    expect(nav).toContain('<a href="#comparat">Municipis de mida similar</a>');
    expect(nav.indexOf('href="#comparat"')).toBeLessThan(nav.indexOf('href="#comptes"'));
  });

  it("diu amb qui es compara i enllaça el comparador i els rànquings", () => {
    const b = bloc(completa());
    // El denominador es diu un sol cop, a l'entrada; les files ja no el repeteixen.
    expect(b).toContain("Comparem <b>23 municipis</b> de més de 50.000 habitants.");
    expect(b.match(/23 municipis/g)?.length).toBe(1);
    expect(b).toContain("El punt indica la posició de Sabadell i la ratlla marca la mediana del grup.");
    expect(b).toContain('href="../../comparador/?m=sabadell"');
    expect(b).toContain('href="../../ranquings/"');
  });

  it("té deu files fixes, en aquest ordre, i cada una porta al seu bloc", () => {
    const b = bloc(completa());
    const files = b.match(/<li[ >]/g) ?? [];
    expect(files.length).toBeGreaterThanOrEqual(8);
    expect(files.length).toBeLessThanOrEqual(10);
    const etiquetes = [...b.matchAll(/<span class="etq"><a href="(#[^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(etiquetes).toEqual([
      ["#comptes", "Deute per habitant"],
      ["#comptes", "El que sobra cada any (estalvi net)"],
      ["#comptes", "Dies que triga a pagar els proveïdors"],
      ["#que-paga", "Rebut mitjà d'IBI"],
      ["#que-paga", "Preu de l'aigua (subministrament)"],
      ["#escombraries", "Recollida selectiva"],
      ["#contractacio", "Licitacions amb una sola oferta"],
      ["#participacio", "Participació a les municipals"],
      ["#dones-i-homes", "Dones al ple"],
      ["#qui-hi-viu", "Renda neta per persona"],
    ]);
  });

  it("cada xifra porta el valor en gros, l'any i la font, i la frase diu la posició comptada i el del mig", () => {
    const b = bloc(completa());
    // El deute: percentil 40 vol dir que el 60 % del grup deu més que ell.
    expect(b).toContain('<span class="xifra">450 €</span>');
    // El 60 % de 23, sense el mig que el municipi compta per sota d'ell mateix: 13.
    expect(b).toContain("més baix que 13 de 23 · el del mig, 520 €");
    // L'IBI, de l'Idescat, amb l'enllaç que la llicència obliga.
    expect(b).toContain("362 €");
    expect(b).toContain("més alt que 13 de 23 · el del mig, 348 €");
    expect(b).toContain('2025 · <a href="https://www.idescat.cat/emex/?id=081871#h173" rel="noopener nofollow">Idescat</a>');
    // L'aigua, en euros per metre cúbic amb dos decimals.
    expect(b).toContain("1,50 €/m³");
    expect(b).toContain("el del mig, 1,61 €/m³");
    // La participació contra la mediana dels seus, en punts de percentatge.
    expect(b).toContain("60,0 %");
    expect(b).toContain("més alt que 21 de 24 · el del mig, 51,5 %");
    // La renda: just al mig, i dit que no ho decideix l'ajuntament.
    expect(b).toContain("just al mig dels 23 · el del mig, 14.500 €");
    expect(b).toContain("2023 · INE · no ho decideix l'ajuntament");
  });

  it("no diu mai «millor» ni «pitjor», ni cap color de veredicte", () => {
    const b = bloc(completa());
    expect(b).not.toMatch(/millor|pitjor|dolent|\bbo\b|\bbon[as]?\b/i);
    expect(b).not.toMatch(/class="(millora|empitjora|posicio-dalt|posicio-baix)"/);
  });

  it("cada punt de barra porta les dades de l'etiqueta comuna i la mediana marcada al mig", () => {
    const b = bloc(completa());
    const punts = b.match(/<b class="punt"[^>]*>/g) ?? [];
    expect(punts.length).toBeGreaterThanOrEqual(7);
    for (const punt of punts) {
      expect(punt).toContain("data-nom=");
      expect(punt).toContain("data-any=");
      expect(punt).toContain("data-valor=");
      expect(punt).toContain("data-mediana=");
      expect(punt).toContain('style="--p:');
    }
    expect(b).toContain('data-nom="Deute per habitant" data-any="2025" data-valor="450 €" data-mediana="520 €"');
    // El percentil 40 cau al 40,6 % del recorregut (del 3 al 97, amb el 50 al mig).
    expect(b).toContain('style="--p:40.6%"');
    expect(b).toContain(
      'title="Deute per habitant: 2025 · 450 € · mediana dels seus: 520 € · posició: més baix que 13 de 23 (font: AOC, 2025)"',
    );
    expect(b.match(/<i class="mig"><\/i>/g)?.length).toBe(punts.length);
  });

  it("l'etiqueta de cada punt diu la posició en curt i d'on surt, i els extrems del grup quan els sap", () => {
    const b = bloc(completa());
    // La posició, comptada en municipis com a la fila: «13 de 23».
    expect(b).toContain('data-extres="posició¦més baix que 13 de 23" data-nota="font: AOC, 2025"');
    expect(b).toContain('data-extres="posició¦més alt que 13 de 23" data-nota="font: Idescat, 2025"');
    expect(b).toContain('data-extres="posició¦just al mig dels 23" data-nota="font: INE, 2023"');
    // Sense quants, «del grup»; i mai cap veredicte.
    expect(b).toContain('data-extres="posició¦més alt que el 70 % del grup" data-nota="font: ARC, 2024"');
    expect(b.match(/data-extres="[^"]*"/g)!.join(" ")).not.toMatch(/millor|pitjor/);
    // Les files que reben tots els valors del grup diuen el més baix i el més alt.
    const ambValors = renderRadiografia(
      fitxa({ finances: finances(), participation: participacio, parity: paritat }),
      [],
      new Map(),
      {
        participacio: { M20231: { ...medianes.participacio.M20231, valors: [41.2, 44.9, 55.3, 60.0, 71.4] } },
        donesAlPle: null,
      },
    );
    expect(bloc(ambValors)).toContain(
      'data-extres="posició¦més alt que 21 de 24‖el més baix del grup¦41,2 %‖el més alt del grup¦71,4 %" data-nota="font: Generalitat, 2023"',
    );
    // Cap punt no passa de quatre línies de més.
    for (const extres of bloc(ambValors).match(/data-extres="([^"]*)"/g) ?? []) {
      expect(extres.split("‖").length).toBeLessThanOrEqual(4);
    }
  });

  it("als extrems l'etiqueta diu «el més alt de 23», com la frase", () => {
    const b = renderComparat(fitxa({ rebutIbi: ibi({ comparacio: { grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 23 }, percentil: 100, mediana: 348.2 } }) }));
    expect(b).toContain('data-extres="posició¦el més alt dels 23"');
  });

  it("sense dada, la fila diu «sense dada» i no s'inventa cap posició", () => {
    // La fitxa de base no té comptes, contractació, paritat ni renda.
    const b = bloc(renderRadiografia(fitxa()));
    expect(b).not.toBe("");
    const sense = b.match(/<li class="sense">/g) ?? [];
    expect(sense.length).toBe(7);
    expect(b).toContain('<span class="xifra buit">sense dada</span>');
    // Les que sí que hi són —IBI, aigua, selectiva— porten punt; les altres no.
    expect(b.match(/<b class="punt"/g)?.length).toBe(3);
    expect(b).toContain('<span class="comparat-barra buida" aria-hidden="true"></span>');
  });

  it("amb la xifra però sense comparació ho diu, sense punt", () => {
    const b = renderComparat(fitxa({ finances: finances(), residus: { ...residus(), comparacio: null } }));
    expect(b).toContain("48,6 %");
    expect(b).toContain('<li class="sense-posicio">');
    expect(b).toContain("sense comparació amb els de la seva mida");
  });

  it("amb menys de tres posicions no hi ha bloc ni entrada a l'índex", () => {
    const html = renderRadiografia(fitxa({ residus: null, preuAigua: null, rebutIbi: null }));
    expect(html).not.toContain('id="comparat"');
    expect(html).not.toContain('href="#comparat"');
  });

  it("als extrems no diu «més alt que el 100 %»: diu el més alt del grup", () => {
    const b = renderComparat(fitxa({ rebutIbi: ibi({ comparacio: { grup: { clau: "gran", etiqueta: "de més de 50.000 habitants", mida: 23, ambDada: 23 }, percentil: 100, mediana: 348.2 } }) }));
    expect(b).toContain("el més alt dels 23 · el del mig, 348 €");
    expect(b).not.toContain("100 %");
  });

  it("res del bloc no porta «nowrap» ni amplades fixes: a 390px no ha de sortir per la dreta", () => {
    const b = bloc(completa());
    expect(b).not.toContain("nowrap");
    expect(b).not.toMatch(/width:\s*\d+px/);
    // Les regles del full que toquen el bloc: cap «white-space:nowrap», i la
    // barra amb amplada fluida.
    const regles = (RADIOGRAFIA_CSS.match(/[^{}]*\.comparat[^{}]*\{[^{}]*\}/g) ?? []).map((r) => r.trim());
    expect(regles.length).toBeGreaterThan(5);
    for (const regla of regles) expect(regla).not.toContain("nowrap");
    expect(regles.some((r) => r.startsWith(".comparat-barra{") && r.includes("width:100%"))).toBe(true);
    expect(regles.some((r) => r.includes(".comparat-files li{") && r.includes("min-width:0"))).toBe(true);
  });
});

// ------------------------------------------------------------- el cap SEO

describe("el cap SEO de la fitxa municipal", () => {
  const titolDe = (html: string): string => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "";
  const descripcioDe = (html: string): string =>
    /<meta name="description" content="([^"]*)">/.exec(html)?.[1] ?? "";
  const jsonLdDe = (html: string): Record<string, unknown>[] =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1]!) as Record<string, unknown>,
    );
  const seu = (): NonNullable<RadiografiaData["carrecs"]> => ({
    font: "seu-e", url: "https://seu-e.cat/ca/web/sabadell/govern", slug: "sabadell",
    descarregat: "29 d'agost del 2026", totalCarrecs: 2, ambFoto: 0, cobertura: "completa",
    carrecs: [
      { nom: "Marta Farrés Falgueras", carrec: "Alcaldessa", grup: "Grup Municipal del PSC", equipGovern: true, foto: null, fotoPetita: null, fitxa: null },
      { nom: "Pol Gibert Horcas", carrec: "Regidor", grup: "Grup Municipal del PSC", equipGovern: false, foto: null, fotoPetita: null, fitxa: null },
    ],
  });
  const completa = (): RadiografiaData => fitxa({ government: govern(), carrecs: seu(), finances: finances() });

  it("el títol: «municipi: alcaldia, ple i eleccions», amb la marca", () => {
    expect(titolDe(renderRadiografia(fitxa()))).toBe("Sabadell: alcaldia, ple i eleccions · quivoto");
  });

  it("amb els noms llargs no passa de seixanta amb la marca; amb els llarguíssims, el nom i la comarca", () => {
    for (const name of ["Sant Sadurní d'Osormort", "Vilanova i la Geltrú"]) {
      const titol = titolMunicipi({ name, comarca: "Osona" });
      expect(titol).toBe(`${name}: alcaldia, ple i eleccions`);
      expect(titol.length + " · quivoto".length).toBeLessThanOrEqual(TITOL_MAXIM);
    }
    // A partir de 25 lletres de nom hi cap el títol sencer però no la marca:
    // `capSeo` la deixa, que és el que diu de fer.
    const senseMarca = titolMunicipi({ name: "Santa Margarida i els Monjos", comarca: "Alt Penedès" });
    expect(senseMarca).toBe("Santa Margarida i els Monjos: alcaldia, ple i eleccions");
    expect(senseMarca.length).toBeLessThanOrEqual(TITOL_MAXIM);
    const titol = titolMunicipi({ name: "Cruïlles, Monells i Sant Sadurní de l'Heura", comarca: "Baix Empordà" });
    expect(titol).toBe("Cruïlles, Monells i Sant Sadurní de l'Heura, Baix Empordà");
    expect(titol.length).toBeLessThanOrEqual(TITOL_MAXIM);
  });

  it("els sufixos vells ja no hi són", () => {
    const html = renderRadiografia(fitxa());
    expect(html).not.toContain("Observatori municipal de quivoto");
    expect(html).not.toContain("· Observatori de quivoto");
    expect(html).not.toContain("— Observatori municipal");
  });

  it("la descripció identifica el municipi, l'alcaldia, la majoria i les xifres que hi caben", () => {
    const descripcio = descripcioDe(renderRadiografia(completa()));
    expect(descripcio).toBe(
      "Marta Farrés Falgueras, alcaldessa de Sabadell. Governa PSC-CP amb majoria absoluta (14 de 27 regidories). 224.092 habitants. Deute 450 € per habitant.",
    );
    expect(descripcio.length).toBeLessThanOrEqual(DESCRIPCIO_MAXIMA);
    expect(descripcio.length).toBeGreaterThanOrEqual(70);
  });

  it("sense càrrec a la seu diu «té l'alcaldia» i distingeix la llista més votada", () => {
    const descripcio = descripcioMunicipi(
      fitxa({ government: govern({ mayorSigles: "ERC-AM", mayorSeats: 8, winnerGoverns: false, winnerHasMajority: false }) }),
      { nom: "Gabriel Fernàndez Díaz", carrec: null },
    );
    expect(descripcio).toContain(
      "Gabriel Fernàndez Díaz té l'alcaldia de Sabadell. Governa ERC-AM sense majoria absoluta (8 de 27 regidories). La llista més votada va ser PSC-CP.",
    );
  });

  it("sense govern conegut no inventa cap majoria, i sense xifres no hi ha «null»", () => {
    const html = renderRadiografia(fitxa({ rebutIbi: null }));
    const descripcio = descripcioDe(html);
    expect(descripcio).toBe(
      "Consulta els comptes de Sabadell, el ple i els resultats electorals des del 1979. 224.092 habitants. Fonts oficials.",
    );
    expect(descripcio).not.toContain("majoria");
    expect(html.slice(0, html.indexOf("</head>"))).not.toMatch(/null|undefined/);
    expect(descripcio.length).toBeGreaterThanOrEqual(70);
  });

  it("si no es coneix la llista de l'alcaldia no l'atribueix a la guanyadora", () => {
    const dades = fitxa({ government: govern({ mayorSigles: null, mayorSeats: null, winnerGoverns: null }) });
    const text = descripcioMunicipi(dades, { nom: "Marta Farrés Falgueras", carrec: null });
    expect(text).toContain("té l'alcaldia de Sabadell");
    expect(text).not.toContain("Governa");
    const html = renderRadiografia(dades);
    const portada = html.slice(html.indexOf('<section class="portada">'), html.indexOf('</section>'));
    expect(portada).toContain("La llista més votada el 2023 va ser");
    expect(portada).not.toContain("Governa");
  });

  it("l'Open Graph porta la imatge pròpia del municipi i el canònic", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain('<meta property="og:image" content="https://quivoto.cat/observatori/og/sabadell.png">');
    expect(html).toContain('<link rel="canonical" href="https://quivoto.cat/observatori/m/sabadell/">');
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="og:title" content="Sabadell: alcaldia, ple i eleccions · quivoto">');
  });

  it("el fil d'Ariadna passa per la comarca, i el City la porta com a contenidor", () => {
    const [fil, ciutat] = jsonLdDe(renderRadiografia(fitxa()));
    expect((fil?.itemListElement as { name: string }[]).map((e) => e.name)).toEqual([
      "quivoto", "Observatori municipal", "Vallès Occidental", "Sabadell",
    ]);
    expect(ciutat?.["@type"]).toBe("City");
    expect(ciutat?.name).toBe("Sabadell");
    expect(ciutat?.url).toBe("https://quivoto.cat/observatori/m/sabadell/");
    expect(ciutat?.containedInPlace).toEqual({
      "@type": "AdministrativeArea", "@id": "https://quivoto.cat/observatori/c/valles-occidental/#comarca",
      name: "Vallès Occidental", url: "https://quivoto.cat/observatori/c/valles-occidental/",
    });
    // El node del municipi té l'`@id` del graf i el codi INE quan la base el té.
    expect(ciutat?.["@id"]).toBe("https://quivoto.cat/observatori/m/sabadell/#municipi");
    expect(ciutat?.additionalProperty).toEqual([
      { "@type": "PropertyValue", name: "population", value: CENS_2025, unitText: "habitants" },
    ]);
    // Sense coordenades ni mapa, cap `geo`: no s'inventa cap punt.
    expect(ciutat).not.toHaveProperty("geo");
  });

  it("el City porta la imatge social, i l'ajuntament va com a GovernmentOrganization amb qui té l'alcaldia", () => {
    const [, ciutat, ajuntament] = jsonLdDe(renderRadiografia(fitxa({ government: govern() })));
    expect(ciutat?.image).toBe("https://quivoto.cat/observatori/og/sabadell.png");
    // La fitxa de prova no té cap bloc de Wikidata: cap `sameAs` inventat.
    expect(ciutat).not.toHaveProperty("sameAs");
    expect(ajuntament?.["@type"]).toBe("GovernmentOrganization");
    expect(ajuntament?.name).toBe("Ajuntament de Sabadell");
    expect(ajuntament?.url).toBe("https://quivoto.cat/observatori/m/sabadell/");
    expect(ajuntament?.areaServed).toEqual({ "@type": "City", "@id": "https://quivoto.cat/observatori/m/sabadell/#municipi", name: "Sabadell" });
    // Només el nom del registre, sense fitxa de la persona: el càrrec és «alcaldia» i no hi ha `url`.
    expect(ajuntament?.employee).toEqual({ "@type": "Person", name: "Marta Farrés Falgueras", jobTitle: "Alcaldia de Sabadell" });
    // Sense govern conegut, cap persona: no s'inventa cap alcaldia.
    const [, , sense] = jsonLdDe(renderRadiografia(fitxa()));
    expect(sense).not.toHaveProperty("employee");
  });

  it("les coordenades: de la base si hi són, i si no del punt del mapa", () => {
    const ambBase = fitxa();
    (ambBase.municipality as unknown as { lat: string; lon: string }).lat = "41.5433";
    (ambBase.municipality as unknown as { lat: string; lon: string }).lon = "2.1094";
    const [, ciutat] = jsonLdDe(renderRadiografia(ambBase));
    expect(ciutat?.geo).toEqual({ "@type": "GeoCoordinates", latitude: 41.5433, longitude: 2.1094 });

    const [, delMapa] = jsonLdDe(renderRadiografia(fitxa(), [{ slug: "sabadell", nom: "Sabadell", lat: 41.54, lon: 2.11 }]));
    expect(delMapa?.geo).toEqual({ "@type": "GeoCoordinates", latitude: 41.54, longitude: 2.11 });
  });

  it("un sol h1 i cap salt de nivell als encapçalaments", () => {
    const html = renderRadiografia(completa());
    const nivells = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    expect(nivells.filter((n) => n === 1)).toHaveLength(1);
    expect(nivells[0]).toBe(1);
    for (let i = 1; i < nivells.length; i++) expect(nivells[i]).toBeLessThanOrEqual(nivells[i - 1]! + 1);
  });
});

describe("la taula d'alcaldies amb els passos de Wikidata", () => {
  const mayors: NonNullable<RadiografiaData["mayors"]> = {
    history: [
      { term: "2023-2027", name: "XAVIER GARCIA ALBIOL", partyRaw: "PP", tookOfficeOn: "2023-06-17" },
      { term: "2019-2023", name: "Rubén Guijarro Casas", partyRaw: null, tookOfficeOn: "2021-11-08", font: "wikidata", finsA: "2023-06-17", motiuFinal: null, interina: false, partitWikidata: "Partit dels Socialistes de Catalunya" },
      { term: "2019-2023", name: "Aïda Llauradó Álvarez", partyRaw: null, tookOfficeOn: "2020-04-29", font: "wikidata", finsA: "2020-05-12", motiuFinal: null, interina: true, partitWikidata: null },
      { term: "2019-2023", name: "ALEJANDRO PASTOR LOPEZ", partyRaw: "PSC-CP", tookOfficeOn: "2019-06-15", finsA: "2020-04-29", motiuFinal: "dimissió" },
      { term: "2015-2019", name: "MA. DOLORS SABATER PUIG", partyRaw: "BADALONA EN COM", tookOfficeOn: "2015-06-13", finsA: "2018-06-20", motiuFinal: "moció de censura", partitWikidata: "Guanyem Badalona en Comú" },
    ],
    changes: [
      { term: "2019-2023", mayors: [{ name: "ALEJANDRO PASTOR LOPEZ", tookOfficeOn: "2019-06-15" }, { name: "Aïda Llauradó Álvarez", tookOfficeOn: "2020-04-29" }, { name: "Rubén Guijarro Casas", tookOfficeOn: "2021-11-08" }], partyChanged: true },
    ],
    currentTermChange: null, distinctPeople: 4,
  };
  const html = renderRadiografia(fitxa({ government: govern(), mayors }));
  const on = html.indexOf('id="alcaldies"');
  const taula = html.slice(on, html.indexOf("</section>", on));

  it("marca els passos de Wikidata, l'alcaldia interina i el motiu del final, sense treure res de la Generalitat", () => {
    expect(taula).toContain("Rubén Guijarro Casas</a> <span class=\"marca-canvi\">segons Wikidata</span>");
    expect(taula).toContain("<span class=\"marca-canvi\">alcaldia interina</span>");
    expect(taula).toContain("Alejandro Pastor Lopez</a> <span class=\"marca-canvi\" title=\"segons Wikidata\">va dimitir</span>");
    expect(taula).toContain("<span class=\"marca-canvi\" title=\"segons Wikidata\">moció de censura</span>");
    expect(taula).toContain("Xavier Garcia Albiol");
    expect(taula).toContain("Ma. Dolors Sabater Puig");
  });

  it("el partit: la sigla de la Generalitat amb el nom sencer al costat, o el de Wikidata dit com a tal", () => {
    expect(taula).toContain("BADALONA EN COM <span class=\"secundari\" title=\"nom complet segons Wikidata\">(Guanyem Badalona en Comú)</span>");
    expect(taula).toContain("Partit dels Socialistes de Catalunya <span class=\"secundari\">segons Wikidata</span>");
    // El PSC-CP de la Generalitat no és cap text retallat: no s'hi posa res al costat.
    expect(taula).toContain("PSC-CP</td>");
    // I el pas de Wikidata del PSC porta el punt de color de la família.
    const guijarro = taula.slice(taula.indexOf("Rubén Guijarro Casas"), taula.indexOf("</tr>", taula.indexOf("Rubén Guijarro Casas")));
    expect(guijarro).toContain('class="punt-partit"');
  });

  it("explica al peu què vol dir «segons Wikidata», i només quan hi ha res de Wikidata", () => {
    expect(taula).toContain("El que va marcat «segons Wikidata» no és a l'historial de la Generalitat");
    const sense = renderRadiografia(fitxa({ government: govern(), mayors: { ...mayors, history: [mayors.history[0]!], changes: [] } }));
    expect(sense).not.toContain("segons Wikidata");
  });
});

describe("la taula d'alcaldies amb el que ve del Ministeri", () => {
  const mayors: NonNullable<RadiografiaData["mayors"]> = {
    history: [
      { term: "2011-2015", name: "PERSONA DEL MINISTERI", partyRaw: null, tookOfficeOn: "2013-03-01", font: "ministeri", finsA: null, llistaMinisteri: "CIU" },
      { term: "2011-2015", name: "XAVIER GARCIA ALBIOL", partyRaw: "PP", tookOfficeOn: "2011-06-11", finsA: "2013-03-01", fontFi: "ministeri" },
      { term: "2007-2011", name: "JORDI SERRA ISERN", partyRaw: "PSC-PM", tookOfficeOn: "2008-04-08", fontInici: "ministeri" },
      { term: "2007-2011", name: "MAITE ARQUE FERRER", partyRaw: "PSC-PM", tookOfficeOn: "2007-06-16", finsA: "2008-04-08", fontFi: "ministeri" },
    ],
    changes: [
      { term: "2011-2015", mayors: [{ name: "XAVIER GARCIA ALBIOL", tookOfficeOn: "2011-06-11" }, { name: "PERSONA DEL MINISTERI", tookOfficeOn: "2013-03-01" }], partyChanged: true },
      { term: "2007-2011", mayors: [{ name: "MAITE ARQUE FERRER", tookOfficeOn: "2007-06-16" }, { name: "JORDI SERRA ISERN", tookOfficeOn: "2008-04-08" }], partyChanged: false },
    ],
    currentTermChange: null, distinctPeople: 4,
  };
  const html = renderRadiografia(fitxa({ government: govern(), mayors }));
  const on = html.indexOf('id="alcaldies"');
  const taula = html.slice(on, html.indexOf("</section>", on));
  const filaDe = (nom: string) => taula.slice(taula.lastIndexOf("<tr", taula.indexOf(nom)), taula.indexOf("</tr>", taula.indexOf(nom)));

  it("marca el pas del Ministeri, la seva llista, la data de baixa i la possessió que la Generalitat no tenia", () => {
    expect(filaDe("Persona del Ministeri")).toContain('<span class="marca-canvi">segons el Ministeri</span>');
    expect(filaDe("Persona del Ministeri")).toContain('CIU <span class="secundari">segons el Ministeri</span>');
    expect(filaDe("Maite Arque Ferrer")).toContain("<span class=\"marca-canvi\" title=\"segons el Ministeri\">fins al 8 d'abril del 2008</span>");
    expect(filaDe("Jordi Serra Isern")).toContain('<span class="secundari" title="la Generalitat no en dona la data">segons el Ministeri</span>');
    // Res del Ministeri no es fa passar per Wikidata.
    expect(taula).not.toContain("segons Wikidata");
  });

  it("explica al peu què vol dir «segons el Ministeri», i només quan hi ha res del Ministeri", () => {
    expect(taula).toContain("El que va marcat «segons el Ministeri»");
    expect(taula).toContain("Sistema d'Informació Local");
    const nomes = { term: "2011-2015", name: "XAVIER GARCIA ALBIOL", partyRaw: "PP", tookOfficeOn: "2011-06-11" };
    const sense = renderRadiografia(fitxa({ government: govern(), mayors: { ...mayors, history: [nomes], changes: [] } }));
    expect(sense).not.toContain("segons el Ministeri");
  });
});

describe("aquí es vota persones (J37)", () => {
  const llistesObertes = {
    font: { nom: "fitxers 11 i 12", organisme: "Ministeri de l'Interior", url: "https://infoelectoral.interior.gob.es/", llicencia: "Llei 37/2007", fitxers: [], consultat: "2026-09-03" },
    ine5: "08216",
    eleccions: [{
      any: 2023, data: "2023-05-28", regidors: 3, nomsPerPapereta: 2, electors: 26, votants: 21, blancs: 0, nuls: 0,
      candidats: [
        { nom: "Nil Anselmo Serres", clau: "nil anselmo serres", sexe: "H" as const, candidatura: { codi: "1", sigles: "CxSJF-CP", nom: "Compromís" }, vots: 12, elegit: true, suplent: false },
        { nom: "Jordi Codina Ventura", clau: "jordi codina ventura", sexe: "H" as const, candidatura: { codi: "2", sigles: "SJA-AM", nom: "Sant Jaume Avança" }, vots: 4, elegit: false, suplent: false },
      ],
    }],
  };

  it("només surt als municipis amb dada, i el nom de qui és al ple enllaça la seva fitxa", () => {
    const sense = renderRadiografia(fitxa());
    expect(sense).not.toContain('id="llistes-obertes"');
    const dades = fitxa({ llistesObertes, carrecs: null });
    dades.councillors = [{ name: "Nil Anselmo Serres", role: "Alcalde", groupName: null, sigles: null, color: null, brandId: null, orderNum: 1 }];
    const amb = renderRadiografia(dades);
    expect(amb).toContain('<section class="bloc" id="llistes-obertes"');
    expect(amb).toContain("Aquí es vota persones");
    expect(amb).toContain('<a href="regidor/nil-anselmo-serres/">Nil Anselmo Serres</a>');
    expect(amb).toContain("Jordi Codina Ventura");
    expect(amb).toContain(".llo-taula");
  });
});

describe("per sobre de l'ajuntament: el consell i la diputació", () => {
  const municipiEns = (slug: string, nom: string) => ({ slug, nom, comarca: null, poblacio: null, membres: 0 });
  const consell = ensDeProva({
    nom: "Consell Comarcal del Vallès Occidental",
    slug: "valles-occidental",
    comarca: { slug: "valles-occidental", nom: "Vallès Occidental" },
    seients: 33,
    municipis: [municipiEns("sabadell", "Sabadell"), municipiEns("terrassa", "Terrassa")],
    membres: [
      membreDeProva({ nom: "Marta Farrés", carrec: "Consellera", partit: "PSC", municipi: { slug: "sabadell", nom: "Sabadell" }, adreca: "regidor/marta-farres/" }),
      membreDeProva({ nom: "Pere Soler", carrec: "Conseller", partit: "ERC", municipi: { slug: "sabadell", nom: "Sabadell" }, adreca: null }),
      membreDeProva({ nom: "Jordi Ballart", carrec: "President", municipi: { slug: "terrassa", nom: "Terrassa" } }),
    ],
    subvencions: {
      anys: [2024, 2025],
      perMunicipi: [{ slug: "sabadell", nom: "Sabadell", poblacio: 200_000, imports: [100_000, 250_000] }],
      convocatories: [],
      agenciesExcloses: [],
      concessionsEns: null,
      noPublicable: null,
      font: { nom: "RAISC (s9xt-n979)", url: "https://analisi.transparenciacatalunya.cat/d/s9xt-n979", llicencia: null, consultat: null },
    },
  });
  const diputacio = ensDeProva({
    tipus: "diputacio",
    seients: 51,
    municipis: [municipiEns("sabadell", "Sabadell")],
    subvencions: {
      anys: [2024, 2025],
      perMunicipi: [{ slug: "sabadell", nom: "Sabadell", poblacio: 200_000, imports: [3_000_000, null] }],
      convocatories: [],
      agenciesExcloses: [],
      concessionsEns: null,
      noPublicable: null,
      font: { nom: "RAISC (s9xt-n979)", url: "https://analisi.transparenciacatalunya.cat/d/s9xt-n979", llicencia: null, consultat: null },
    },
  });

  it("sense ens, la fitxa queda exactament com era, índex inclòs", () => {
    const sense = renderRadiografia(fitxa());
    expect(renderRadiografia(fitxa(), [], new Map(), undefined, undefined, undefined, undefined)).toBe(sense);
    expect(renderRadiografia(fitxa(), [], new Map(), undefined, undefined, undefined, [])).toBe(sense);
    expect(sense).not.toContain('id="per-sobre"');
  });

  it("amb ens, és una secció de l'índex just després de «Qui mana»", () => {
    const html = renderRadiografia(fitxa(), [], new Map(), undefined, undefined, undefined, [consell, diputacio]);
    expect(html).toContain('<a href="#per-sobre">Diputació i consell</a>');
    expect(html).toContain('id="per-sobre"');
    const ple = html.indexOf('<section class="bloc" id="ple"');
    if (ple !== -1) expect(html.indexOf('id="per-sobre"')).toBeGreaterThan(ple);
  });

  it("enllaça les dues fitxes i diu qui del ple hi seu, amb fitxa només si és única", () => {
    const html = renderPerSobre([consell, diputacio], { slug: "sabadell", name: "Sabadell", comarca: "Vallès Occidental", population: 216_000 });
    expect(html).toContain('href="../../c/valles-occidental/consell/"');
    expect(html).toContain('href="../../diputacio/barcelona/"');
    expect(html).toContain("Hi seuen 2 persones del ple de Sabadell");
    expect(html).toContain('<a href="regidor/marta-farres/">Marta Farrés</a>');
    expect(html).toContain("<li>Pere Soler <span");
    // El de Terrassa no és d'aquest ple.
    expect(html).not.toContain("Jordi Ballart");
  });

  it("cada ens diu el seu import amb l'any i la font, i no se sumen mai", () => {
    const html = renderPerSobre([consell, diputacio], { slug: "sabadell", name: "Sabadell", comarca: "Vallès Occidental", population: 216_000 });
    expect(html).toContain("El Consell li va concedir <b>250.000 €</b> el 2025 (1,3 €/hab.)");
    // La Diputació no té dada del 2025: es diu la del 2024, amb el seu any.
    expect(html).toContain("La Diputació li va concedir <b>3.000.000 €</b> el 2024 (15 €/hab.)");
    expect(html).toContain("concessions a l'ajuntament el 2025");
    expect(html).toContain("RAISC (s9xt-n979)");
    expect(html).not.toContain("3.250.000");
    expect(html).not.toContain("3.100.000");
  });

  it("al Barcelonès diu que no hi ha consell comarcal, i la diputació hi continua", () => {
    const html = renderPerSobre(
      [{ ...diputacio, municipis: [municipiEns("badalona", "Badalona")] }],
      { slug: "badalona", name: "Badalona", comarca: "Barcelonès", population: 225_000 },
    );
    expect(html).toContain("no té consell comarcal des del 2019");
    expect(html).toContain('href="../../diputacio/barcelona/"');
  });

  it("sense cap ens que el contingui, no hi ha secció", () => {
    expect(renderPerSobre([consell], { slug: "alins", name: "Alins", comarca: "Pallars Sobirà", population: 280 })).toBe("");
    expect(renderPerSobre(undefined, { slug: "sabadell", name: "Sabadell", comarca: null, population: null })).toBe("");
  });

  it("«ningú d'aquí no hi seu» només quan el recompte és un 0 de debò, no quan és un buit", () => {
    const sabadell = { slug: "sabadell", name: "Sabadell", comarca: "Vallès Occidental", population: 216_000 };
    const senseNingu = { ...consell, membres: consell.membres.filter((m) => m.municipi?.slug !== "sabadell") };
    // Recompte 0: tots els membres de l'ens tenen municipi i cap no és d'aquí.
    expect(renderPerSobre([senseNingu], sabadell)).toContain("Cap regidor ni regidora de Sabadell no hi seu.");
    // Recompte null: algun membre no té municipi conegut, i potser és d'aquí.
    const buit = { ...senseNingu, municipis: senseNingu.municipis.map((m) => ({ ...m, membres: null })) };
    expect(renderPerSobre([buit], sabadell)).not.toContain("no hi seu");
  });

  it("un import 0 diu que concessions i reintegraments s'anul·len, mai «no li va concedir res»", () => {
    const zero = {
      ...consell,
      subvencions: { ...consell.subvencions!, perMunicipi: [{ slug: "sabadell", nom: "Sabadell", poblacio: 200_000, imports: [100_000, 0] }] },
    };
    const html = renderPerSobre([zero], { slug: "sabadell", name: "Sabadell", comarca: "Vallès Occidental", population: 216_000 });
    expect(html).toContain("<b>0 €</b> el 2025");
    expect(html).toContain("concessions i els reintegraments");
    expect(html).not.toContain("no li va concedir");
  });

  it("al Lluçanès diu que els seus regidors van entrar al Consell Comarcal d'Osona, i l'enllaça si el té", () => {
    const osona = ensDeProva({
      nom: "Consell Comarcal d'Osona", slug: "osona", comarca: { slug: "osona", nom: "Osona" }, seients: 33,
      municipis: [municipiEns("vic", "Vic")], membres: [],
    });
    const prats = { slug: "prats-de-llucanes", name: "Prats de Lluçanès", comarca: "Lluçanès", population: 2_700 };
    const amb = renderPerSobre([osona, { ...diputacio, municipis: [municipiEns("prats-de-llucanes", "Prats de Lluçanès")] }], prats);
    expect(amb).toContain("El Lluçanès encara no té consell comarcal propi");
    expect(amb).toContain("van entrar al <a href=\"../../c/osona/consell/\">Consell Comarcal d'Osona</a>");
    expect(amb).not.toContain("una mancomunitat");
    const sense = renderPerSobre([{ ...diputacio, municipis: [municipiEns("prats-de-llucanes", "Prats de Lluçanès")] }], prats);
    expect(sense).toContain("van entrar al Consell Comarcal d'Osona");
  });
});

describe("la fitxa en curt: «En 30 segons», la barra «Ets a» i els «Més detall»", () => {
  const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
  const medianes = {
    participacio: { M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] } },
    donesAlPle: null,
  };
  const ratxa = (desDeAny: number, legislatures: number) => ({
    desDeLegislatura: `${desDeAny}-${desDeAny + 4}`, desDeAny, desDe: null, anys: 2026 - desDeAny, legislatures,
    aproximat: false, ininterromput: false, forats: [] as string[], aturadaPerDesconegut: false,
  });
  const continuitat = {
    partit: { ...ratxa(2011, 4), sigles: "PSC-CP", familia: "psc" },
    persona: { ...ratxa(2019, 2), nom: "MARTA FARRÉS FALGUERAS" },
    personesDiferents: 6, forcesDiferents: 3, legislatures: 12, primeraLegislatura: "1979-1983", alternances: 2, alternancesDetall: [],
    volatilitat: { font: "", serie: [], ultima: null, mitjana: null, trams: 0, tramsFiables: 0, comparacio: null },
  } as unknown as RadiografiaData["continuitat"];
  const frases = (html: string): string[] => {
    const on = html.indexOf('<section class="fx-30"');
    if (on < 0) return [];
    const bloc = html.slice(on, html.indexOf("</section>", on));
    return [...bloc.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]!);
  };
  const alcaldia = { nom: "Marta Farrés Falgueras" };

  it("amb totes les dades, cinc frases: qui mana i des de quan, la majoria, el deute, la despesa i el vot", () => {
    const html = renderEn30Segons(
      fitxa({ finances: finances(), government: govern(), participation: participacio, continuitat }),
      { alcaldia, medianes },
    );
    const f = frases(html);
    expect(f).toHaveLength(5);
    expect(f[0]).toContain("<b>Marta Farrés Falgueras</b> té l'alcaldia des del 2019");
    expect(f[0]).toContain("i el seu partit hi mana des del 2011");
    expect(f[1]).toContain("<b>14 de les 27</b> regidories i majoria absoluta");
    expect(f[2]).toBe("L'ajuntament deu <b>450 €</b> per habitant (2025). La mediana dels 23 municipis de mida similar és de 520 €.");
    expect(f[3]).toMatch(/^El \d{4} va gastar <b>[\d.]+ €<\/b> per habitant/);
    expect(f[4]).toBe("A les municipals del 2023 va votar el <b>60,0 %</b> del cens (mediana del grup, 51,5 %).");
    // La mediana identifica la referència de cada grup sense fer-ne un veredicte.
    expect(html).not.toMatch(/millor|pitjor/);
  });

  it("cada frase cau sencera quan li falta la dada, i no se n'inventa cap tros", () => {
    // Sense ratxes: el nom sense «des del».
    const senseRatxa = frases(renderEn30Segons(fitxa({ government: govern(), participation: participacio }), { alcaldia }));
    expect(senseRatxa[0]).toContain("té l'alcaldia, amb");
    expect(senseRatxa.join(" ")).not.toContain("des del");
    // Sense mediana de participació: la xifra sola, sense «municipi del mig».
    expect(senseRatxa.at(-1)).toBe("A les municipals del 2023 va votar el <b>60,0 %</b> del cens.");
    // Sense comptes no hi ha frase del deute.
    expect(senseRatxa.join(" ")).not.toContain("deu");
    // Una ratxa amb legislatures sense alcalde registrat no diu des de quan.
    const ambForats = {
      ...continuitat!,
      partit: { ...continuitat!.partit!, forats: ["1995-1999"] },
      persona: { ...continuitat!.persona!, forats: ["1995-1999"] },
    } as RadiografiaData["continuitat"];
    expect(frases(renderEn30Segons(fitxa({ government: govern(), continuitat: ambForats, participation: participacio }), { alcaldia }))[0])
      .not.toContain("des del");
    // Sense alcaldia ni govern, no hi ha cap frase de qui mana.
    const nomesXifres = frases(renderEn30Segons(fitxa({ finances: finances(), participation: participacio })));
    expect(nomesXifres.join(" ")).not.toContain("alcaldia");
    expect(nomesXifres.join(" ")).not.toContain("regidories");
  });

  it("amb menys de dues frases no hi ha bloc, i a la fitxa va just sota la portada", () => {
    expect(renderEn30Segons(fitxa())).toBe("");
    expect(renderEn30Segons(fitxa({ despesaProgrames: null }))).toBe("");
    const html = renderRadiografia(fitxa({ finances: finances(), government: govern(), participation: participacio }));
    const portada = html.indexOf("</section>", html.indexOf('<section class="portada"'));
    const bloc = html.indexOf('<section class="fx-30"');
    expect(bloc).toBeGreaterThan(portada);
    expect(bloc).toBeLessThan(html.indexOf('<section class="ullada'));
    expect(html).toContain('<summary><h2 id="fx-30-titol">Resum en 30 segons</h2></summary>');
  });

  it("sense majoria, diu les regidories, la majoria que cal i amb qui governa quan la seu ho diu sencer", () => {
    const carrec = (nom: string, carrec: string, grup: string, equipGovern: boolean) => ({ nom, carrec, grup, equipGovern, foto: null, fotoPetita: null, fitxa: null });
    const carrecs = {
      font: "seu-e", url: "https://seu-e.cat", slug: "sabadell", descarregat: "29 d'agost del 2026", totalCarrecs: 4, ambFoto: 0, cobertura: "completa",
      carrecs: [
        carrec("Marta Farrés Falgueras", "Alcaldessa", "Grup Municipal del PSC", true),
        carrec("Pol Gibert Horcas", "Primer tinent d'alcalde", "Grup Municipal del PSC", true),
        carrec("Lluís Matas Ferrer", "Segon tinent d'alcalde", "Grup Municipal d'ERC", true),
        carrec("Anna Roca Vidal", "Regidora", "Grup Municipal de Junts", false),
      ],
    } as unknown as RadiografiaData["carrecs"];
    const g = govern({ mayorSeats: 2, winnerSeats: 2, winnerHasMajority: false });
    const f = frases(renderEn30Segons(fitxa({ government: g, carrecs }), {
      alcaldia,
      siglesDelGrup: (grup) => (/PSC/.test(grup) ? "PSC-CP" : /ERC/.test(grup) ? "ERC-AM" : null),
    }));
    expect(f[1]).toContain("<b>2 de les 27</b> regidories. La majoria absoluta és de 14: governa en coalició amb");
    expect(f[1]).toContain("ERC-AM");
    // Si un grup no es pot posar amb sigles, es diu quants són, no quins.
    const f2 = frases(renderEn30Segons(fitxa({ government: g, carrecs }), { alcaldia }));
    expect(f2[1]).toContain("governa en coalició de 2 grups");
  });

  it("en un relleu pren la data de possessió i no el primer any del mandat", () => {
    const mayors = {
      history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2024-10-02" }],
      changes: [], currentTermChange: { term: "2023-2027", mayors: [] }, distinctPeople: 2,
    } as unknown as RadiografiaData["mayors"];
    const html = renderEn30Segons(fitxa({ government: govern(), mayors, continuitat }), { alcaldia });
    expect(frases(html)[0]).toContain("té l'alcaldia des del 2024");
    expect(frases(html)[0]).not.toContain("des del 2019");
  });

  it("permet saltar al comparador des de dalt i desplegar el resum sense JavaScript", () => {
    const html = renderRadiografia(fitxa({ government: govern(), finances: finances() }));
    const accions = html.slice(html.indexOf('<div class="fx-accions">'), html.indexOf('<section class="ullada'));
    expect(accions).toContain('class="fx-compara" href="../../comparador/?m=sabadell"');
    expect(accions).toMatch(/<details>\s*<summary><h2 id="fx-30-titol">/);
    expect(accions).not.toContain("<details open");
  });

  it("la barra «Ets a» del mòbil: un botó amb la llista plegada, que sense guió no existeix", () => {
    const html = renderRadiografia(fitxa({ finances: finances() }));
    expect(html).toContain('<div class="fx-ets" data-fx-ets>');
    expect(html).toContain('<button type="button" class="fx-ets-boto" aria-expanded="false" aria-controls="fx-ets-llista">');
    expect(html).toContain('<nav class="fx-ets-llista" id="fx-ets-llista" aria-label="Salta a una secció" hidden></nav>');
    // Va just després de l'índex de pastilles, que continua sent el de sempre.
    expect(html.indexOf("data-fx-ets")).toBeGreaterThan(html.indexOf('<nav class="index"'));
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    // Amagada per defecte; només la mostra el guió (fx-viu), i només per sota del rail.
    expect(css).toContain(".fx-ets{display:none}");
    expect(css).toContain("@media (max-width:1179px){");
    expect(css).toContain(".fx-ets.fx-viu{display:block;position:fixed");
    expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.fx-ets\.fx-viu,\.fx-ets\.fx-viu\.fx-avall\{transition:none\}\}/);
    // El mateix seguidor de l'índex la manté: copia els enllaços i hi posa el nom.
    expect(html).toContain('querySelector("[data-fx-ets]")');
    expect(html).toContain('barra.classList.add("fx-viu")');
    expect(html).toContain('e.key === "Escape"');
  });

  it("les alcaldies es veuen d’entrada i els enllaços obren el detall si el lector l’ha plegat", () => {
    const mayors: NonNullable<RadiografiaData["mayors"]> = {
      history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" }],
      changes: [], currentTermChange: null, distinctPeople: 1,
    };
    const html = renderRadiografia(
      fitxa({
        government: govern(), mayors,
        results: { M20231: { totalVotes: 90_000, seats: 27, candidatures: [{ sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 }] } },
      }),
    );
    const on = html.indexOf('id="ple"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    const plegat = bloc.indexOf('<details class="fx-mes" open>');
    expect(plegat).toBeGreaterThan(0);
    // L’hemicicle i les alcaldies es veuen d’entrada. La nota de mètode queda al final.
    expect(bloc.indexOf('class="hemicicle"')).toBeLessThan(plegat);
    expect(bloc.indexOf('id="alcaldies"')).toBeGreaterThan(plegat);
    expect(bloc.slice(0, plegat)).not.toContain("La lletra petita");
    expect(bloc).toContain('<span class="fx-mes-que">les alcaldies des del 1979 · la lletra petita</span>');
    // L'àncora plegada s'obre sola en arribar-hi.
    expect(html).toContain('desti.closest("details:not([open])")');
    expect(html).toContain('window.addEventListener("hashchange", obre)');
  });

  it("els diners: les tres respostes a la vista i la lletra petita plegada al final", () => {
    const html = renderRadiografia(fitxa({ spending: gasta() }));
    const on = html.indexOf('id="diners"');
    const bloc = html.slice(on, html.indexOf("<section", on));
    const plegat = bloc.indexOf('<details class="fx-mes" open>');
    expect(plegat).toBeGreaterThan(bloc.indexOf("Quant gasta en total"));
    expect(plegat).toBeGreaterThan(bloc.indexOf("On van"));
    expect(bloc.slice(0, plegat)).not.toContain("La lletra petita");
    expect(bloc.slice(plegat)).toContain("La lletra petita");
  });
});

describe("comparació entre municipis de mida similar", () => {
  it("mostra els deu indicadors seguits, amb les files comparables primer", () => {
    const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
    const b = renderComparat(fitxa({ finances: finances(), participation: participacio }), {
      participacio: { M20231: { mediana: 51.5, quants: 24, etiqueta: "de més de 50.000 habitants", percentil: 88, valors: [] } },
      donesAlPle: null,
    });
    expect(b).not.toContain("<details");
    const primeres = b.split("<li").slice(1, 5);
    expect(primeres.every(f => f.includes('<b class="punt"'))).toBe(true);
    expect(b.match(/<li[ >]/g)).toHaveLength(10);
    // El denominador, un sol cop, a l'entrada.
    expect(b).toContain("Comparem <b>23 municipis</b>");
    expect(b).toContain('<span>el del mig</span>');
  });
});

describe("el ple compacte: el nom a la vista i el càrrec només de qui mana", () => {
  const carrec = (nom: string, c: string, grup: string, fotoPetita: string | null = null) =>
    ({ nom, carrec: c, grup, equipGovern: true, foto: null, fotoPetita, fitxa: null });
  const html = renderRadiografia(fitxa({
    government: govern({ mayorSeats: 1 }),
    carrecs: {
      font: "seu-e", url: "https://seu-e.cat", slug: "sabadell", descarregat: "29 d'agost del 2026", totalCarrecs: 4, ambFoto: 1, cobertura: "completa",
      carrecs: [
        carrec("Marta Farrés Falgueras", "Alcaldessa", "Grup Municipal del PSC", "https://seu-e.cat/foto.jpg"),
        carrec("Pol Gibert Horcas", "Quart Tinent d'Alcalde i regidor de Cultura", "Grup Municipal del PSC"),
        carrec("Joan Tinença Curta", "5aTta.Alcaldessa", "Grup Municipal del PSC"),
        carrec("Josep Maria Pérez Garcia", "Regidor de l'àrea de Promoció Econòmica", "Grup Municipal del PSC"),
        carrec("Joan Pérez i Soler", "Regidor d'Esports", "Grup Municipal del PSC"),
        carrec("Víctor Martí de la Rosa", "Regidor d'Hisenda", "Grup Municipal del PSC"),
      ],
    } as unknown as RadiografiaData["carrecs"],
  }));
  const on = html.indexOf('<div class="ple-compacte">');
  const ple = html.slice(on, html.indexOf("</ul>", on));

  it("cada cara porta el nom i el primer cognom a sota", () => {
    expect(ple).toContain('<span class="fx-nom" aria-hidden="true">Marta Farrés</span>');
    // El mateix nom curt que les fitxes de regidor (`nomCurt()` de regidor.ts):
    // el nom de pila i el primer cognom.
    expect(ple).toContain('<span class="fx-nom" aria-hidden="true">Josep Pérez</span>');
    // El nom sencer continua a l'enllaç, per a qui llegeix amb veu.
    expect(ple).toContain('aria-label="Marta Farrés Falgueras · Alcaldessa"');
  });

  it("les partícules van amb el cognom: mai «Joan Pérez i» ni «Víctor Martí de»", () => {
    expect(ple).toContain('<span class="fx-nom" aria-hidden="true">Joan Pérez</span>');
    expect(ple).toContain('<span class="fx-nom" aria-hidden="true">Víctor Martí</span>');
    expect(ple).not.toMatch(/class="fx-nom"[^>]*>[^<]*\s(i|de|del|de la|y)<\/span>/);
  });

  it("el càrrec només de l'alcaldia i de les tinences, en curt", () => {
    expect(ple).toContain('<span class="carrec">Alcaldessa</span>');
    expect(ple).toContain('<span class="carrec">4a tinença</span>');
    expect(ple).toContain('<span class="carrec">5a tinença</span>');
    expect(ple).not.toContain('<span class="carrec">Regidor');
  });

  it("mentre la foto es carrega, les inicials sobre el paper", () => {
    expect(ple).toContain('<span class="fx-cara" data-ini="MF"><img class="retrat" src="https://seu-e.cat/foto.jpg"');
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    expect(css).toContain(".fx-cara{position:relative;display:inline-block;border-radius:50%;background:var(--paper-2)");
    expect(css).toContain(".fx-cara::before{content:attr(data-ini)");
  });
});

describe("la portada: la tira del poble, el mapa petit i el text planer", () => {
  it("la tira surt amb l'historial d'alcaldies, i no surt sense", () => {
    const mayors: NonNullable<RadiografiaData["mayors"]> = {
      history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" }],
      changes: [], currentTermChange: null, distinctPeople: 1,
    };
    const amb = renderRadiografia(fitxa({ mayors }));
    const portada = amb.slice(amb.indexOf('<section class="portada"'), amb.indexOf("</section>", amb.indexOf('<section class="portada"')));
    expect(portada).toContain('<figure class="tp tp-gran">');
    expect(portada).toContain('<a href="#alcaldies">Qui ha tingut l\'alcaldia</a>');
    expect(amb).toContain(".tp-gran .tp-franja{");
    expect(renderRadiografia(fitxa())).not.toContain('class="tp tp-gran"');
  });

  it("al mòbil el mapa és una miniatura de fins a 120 px al costat de la línia de dades", () => {
    const html = renderRadiografia(fitxa());
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    expect(css).toContain("@media (max-width:819px){");
    expect(css).toContain("grid-template-columns:minmax(0,1fr) min(29%,120px)");
    expect(css).toContain(".portada.amb-mapa > .on-es{grid-column:2;grid-row:3;margin:0;width:100%;align-self:center;max-width:88px;");
    // Sense mapa, la portada no es parteix en dues columnes.
    expect(html).toContain('<section class="portada">');
    const ambMapa = renderRadiografia(fitxa(), [{ slug: "sabadell", nom: "Sabadell", lat: 41.548, lon: 2.107 }, { slug: "vic", nom: "Vic", lat: 41.93, lon: 2.254 }]);
    expect(ambMapa).toContain('<section class="portada amb-mapa">');
  });

  it("«llistes tancades» es diu en planer, i les regidories es voten el maig del 2027", () => {
    const html = renderRadiografia(fitxa({ government: govern() }), [], new Map(), undefined);
    const entrada = html.slice(html.indexOf('<p class="entrada">'), html.indexOf("</p>", html.indexOf('<p class="entrada">')));
    expect(entrada).toContain("es vota una llista sencera, no persones");
    expect(entrada).not.toContain("llistes tancades");
    expect(html).not.toContain("en joc el 23-M");
  });

  it("les espurnes porten el primer any, l'últim i la xifra a què arriben", () => {
    const html = renderQuantGasta(despesa(), null);
    expect(html).toMatch(/<i aria-hidden="true"><b>\d{4}<\/b><b>\d{4}: [\d.]+ €<\/b><\/i>/);
  });
});

describe("la papereta, una vegada per bloc com a molt", () => {
  it("tanca la fitxa amb el comparador, i explica el buit a «Què en sabem»", () => {
    const html = renderRadiografia(fitxa());
    expect(html).toContain('<div class="pap-vinyeta pap-v-final" role="note">');
    expect(html).toContain('<a href="../../comparador/?m=sabadell">El comparem amb un altre poble?</a>');
    expect(html.indexOf("pap-v-final")).toBeLessThan(html.indexOf("</main>"));
    const on = html.indexOf('id="dades"');
    const dades = html.slice(on, html.indexOf("</section>", on));
    expect(dades).toContain('<div class="pap-vinyeta pap-v-noConsta" role="note">');
    expect(dades).toContain("«No consta» vol dir que la font no publica la dada");
    expect(html).toContain(".pap-vinyeta{");
  });

  it("el relleu a mig mandat el diu a «En 30 segons», i només si n'hi ha", () => {
    const participacio = [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"];
    const mayors = {
      history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2025-02-01" }],
      changes: [], currentTermChange: { term: "2023-2027", mayors: [] }, distinctPeople: 2,
    } as unknown as RadiografiaData["mayors"];
    const amb = renderEn30Segons(fitxa({ finances: finances(), government: govern(), participation: participacio, mayors }), { alcaldia: { nom: "Marta Farrés Falgueras" } });
    expect(amb).toContain("pap-v-canviMigMandat");
    expect(amb.match(/pap-vinyeta/g)).toHaveLength(1);
    expect(renderEn30Segons(fitxa({ finances: finances(), government: govern(), participation: participacio }))).not.toContain("pap-vinyeta");
  });
});

describe("els teus veïns", () => {
  const veinsSabadell = adjacenciaMunicipal().get("sabadell") ?? [];
  const fila = (s: string, n: string, p: number, d: number | null, ibi: number | null, pt: number | null) =>
    ({ s, n, p, d, ibi, ibia: ibi === null ? null : 2025, pt }) as unknown as Els947Row;
  const files947 = [
    fila("sabadell", "Sabadell", 220_000, 450, 362, 55.3),
    ...veinsSabadell.map((s, i) => fila(s, `Veí ${i + 1}`, i === 0 ? 99_999 : 10_000 + i, i === 0 ? null : 300 + i, 300 + i, 50 + i)),
  ];

  it("mostra els tres indicadors i tots els veïns en una sola taula", () => {
    const html = renderVeinsTria("sabadell", "Sabadell", files947);
    expect(html.match(/<table /g)).toHaveLength(1);
    expect(html).not.toContain('type="radio"');
    for (const id of ["deute", "ibi", "participacio"]) {
      expect(html).toContain(`id="fx-veins-${id}"`);
      expect(html).toContain(`id="vn-${id}"`);
    }
    for (const vei of veinsSabadell) expect(html).toContain(`href="../${vei}/"`);
    expect(html).toContain('scope="row">Sabadell</th><td role="cell">450 €</td>');
    expect(html).toContain("362 € <small>(2025)</small>");
    expect(html).toContain("55,3 %");
    expect(html).toContain("Participació<br>2023");
    expect(html).toContain("No consta");
  });

  it("manté cada any d'IBI i distingeix zero de dada absent", () => {
    const html = renderVeinsTria("sabadell", "Sabadell", [
      files947[0]!,
      { ...fila(veinsSabadell[0]!, "Veí A", 5, null, 288, 0), ibia: 2022 },
      fila(veinsSabadell[1]!, "Veí B", 10, 0, null, 59.2),
    ]);
    expect(html).toContain("288 € <small>(2022)</small>");
    expect(html).toContain("362 € <small>(2025)</small>");
    expect(html).toContain("0,0 %");
    expect(html).toContain(">0 €</td>");
    expect(html.match(/No consta/g)).toHaveLength(2);
  });

  it("els veïns tenen enllaç propi a l’índex si hi ha dades", () => {
    expect(renderVeinsTria("sabadell", "Sabadell", undefined)).toBe("");
    expect(renderVeinsTria("sabadell", "Sabadell", [])).toBe("");
    expect(renderVeinsTria("no-existeix", "Enlloc", files947)).toBe("");
    const html = renderRadiografia(fitxa(), [], new Map(), undefined, undefined, undefined, undefined, files947);
    expect(html).toContain('<a href="#veins">Municipis veïns</a>');
    expect(html).toContain('<section class="bloc fx-veins" id="veins">');
    expect(html).toContain(".fx-veins table{");
    expect(renderRadiografia(fitxa())).not.toContain('href="#veins"');
  });
});

describe("els blocs nous de la casa i de la Generalitat", () => {
  it("surten sempre, a l'índex i després de «Què paga la gent» i dels diners, i sense dades diuen el buit", () => {
    const html = renderRadiografia(fitxa({ spending: gasta() }));
    expect(html).toContain('<a href="#urbanisme">La casa</a>');
    expect(html).toContain('<a href="#diners-generalitat">La Generalitat</a>');
    const diners = html.indexOf('<section class="bloc" id="diners"');
    const generalitat = html.indexOf('id="diners-generalitat"');
    const quePaga = html.indexOf('id="que-paga"');
    const urbanisme = html.indexOf('id="urbanisme"');
    expect(generalitat).toBeGreaterThan(diners);
    expect(quePaga).toBeGreaterThan(generalitat);
    expect(urbanisme).toBeGreaterThan(quePaga);
    expect(html.slice(urbanisme, html.indexOf("</section>", urbanisme))).toContain("No consta cap dada d'urbanisme");
    expect(html.slice(generalitat, html.indexOf("</section>", generalitat))).toContain("No consta, que no vol dir zero.");
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    expect(css).toContain(".urb-apartats{");
    expect(css).not.toContain("/*");
  });
});

/**
 * Els quatre capítols de la fitxa: cada bloc a un de sol, l'índex agrupat igual
 * que el cos, i els ids de sempre perquè cap enllaç vell no es trenqui.
 */
describe("els capítols: qui mana, els diners, com és el poble i d'on surt", () => {
  // On va cada bloc. És la decisió que es prova: si algú en mou un, aquesta
  // llista l'ha de moure amb ell, i el canvi es veu a la revisió.
  const ON_VA: Record<string, string> = {
    ple: "qui-mana", "per-sobre": "qui-mana", mandat: "qui-mana", historia: "qui-mana",
    "llistes-obertes": "qui-mana", "dones-i-homes": "qui-mana", participacio: "qui-mana", cens: "qui-mana",
    "preguntes-rapides": "qui-mana", gaip: "qui-mana", "altres-eleccions": "qui-mana", "ultim-regidor": "qui-mana",
    comptes: "diners", diners: "diners", "diners-generalitat": "diners", "que-paga": "diners",
    sous: "diners", contractacio: "diners", escombraries: "diners",
    "qui-hi-viu": "poble", "feina-i-renda": "poble", urbanisme: "poble", "serveis-socials": "poble", seguretat: "poble",
    vehicles: "poble", agermanaments: "poble", nascuts: "poble",
    dades: "fonts", fonts: "fonts",
  };
  const serveis: ServeisSocialsDesats = {
    codiEns: "0818740009", nom: "Sabadell",
    anys: [2022, 2023, 2024].map((any, i) => ({
      any, persones: 9_000 + i * 500, sadSocial: { persones: null, hores: null }, sadDependencia: { persones: null, hores: null },
      gestor: null, zeroLlegitComBuit: false, codiNoQuadra: false,
    })),
    fonts: [{ ...FONT_SSB_PERSONES, consultat: "2026-10-27" }],
  };
  const mayors: NonNullable<RadiografiaData["mayors"]> = {
    history: [{ term: "2023-2027", name: "MARTA FARRÉS FALGUERAS", partyRaw: "PSC-CP", tookOfficeOn: "2023-06-17" }],
    changes: [], currentTermChange: null, distinctPeople: 1,
  };
  const consell = ensDeProva({
    nom: "Consell Comarcal del Vallès Occidental", slug: "valles-occidental",
    comarca: { slug: "valles-occidental", nom: "Vallès Occidental" },
    municipis: [{ slug: "sabadell", nom: "Sabadell", comarca: null, poblacio: null, membres: 0 }],
  });
  const plena = () =>
    renderRadiografia(
      fitxa({
        finances: finances(), government: govern(), mayors, spending: gasta(), taxes: taxes(), serveisSocials: serveis,
        generatedAt: "2026-10-27",
        results: { M20231: { totalVotes: 90_000, seats: 27, candidatures: [{ sigles: "PSC-CP", brandId: "psc", color: null, votes: 40_000, seats: 14, share: 44.4 }] } },
        participation: [{ electionId: "M20231", censusSize: 1000, voters: 600, blankVotes: 5 }] as unknown as RadiografiaData["participation"],
        parity: { candidates: 297, womenCandidates: 144, womenCandidatesPct: 48, elected: 27, womenElected: 14, womenElectedPct: 52, heads: 11, womenHeads: 5, expectedElected: 27, complet: true },
      }),
      [], new Map(), undefined, undefined, undefined, [consell],
    );

  /** El cos de després de l'índex, llegit en ordre: cada franja obre un capítol i els blocs hi van a dins. */
  const cos = (html: string) => {
    const on = html.indexOf('<nav class="index"');
    const resta = html.slice(html.indexOf("</nav>", on));
    const capitols: string[] = [];
    const dels = new Map<string, string>();
    const repetits: string[] = [];
    const orfes: string[] = [];
    let capitol: string | null = null;
    for (const p of resta.matchAll(/<div class="fx-cap fx-cap-([a-z-]+)[^"]*" id="cap-([a-z-]+)">|<section class="bloc[^"]*" id="([^"]+)"/g)) {
      if (p[1]) {
        expect(p[2]).toBe(p[1]);
        capitol = p[1];
        capitols.push(p[1]);
      } else if (capitol === null) orfes.push(p[3]!);
      else if (dels.has(p[3]!)) repetits.push(p[3]!);
      else dels.set(p[3]!, capitol);
    }
    return { capitols, dels, repetits, orfes };
  };
  /** Els grups de l'índex: el nom del capítol i els blocs que hi porta. */
  const grups = (html: string) => {
    const on = html.indexOf('<nav class="index"');
    const nav = html.slice(on, html.indexOf("</nav>", on));
    return {
      nav,
      grups: [...nav.matchAll(/<div class="fx-idx-grup" data-fx-capitol="([^"]+)">([\s\S]*?)<\/div>\s*<\/div>/g)].map((g) => ({
        nom: g[1]!,
        ids: [...g[2]!.matchAll(/href="#([^"]+)"/g)].map((a) => a[1]!),
      })),
    };
  };

  it("cada bloc és a un sol capítol, i els capítols van en ordre i sencers", () => {
    const { capitols, dels, repetits, orfes } = cos(plena());
    expect(capitols).toEqual(["qui-mana", "diners", "poble", "fonts"]);
    expect(repetits).toEqual([]);
    // Cap bloc de després de l'índex no queda fora de capítol.
    expect(orfes).toEqual([]);
    for (const [id, capitol] of dels) expect(capitol, id).toBe(ON_VA[id]);
    // La fitxa de prova té prou blocs perquè la prova digui alguna cosa.
    expect(dels.size).toBeGreaterThanOrEqual(19);
  });

  it("els ids de sempre no canvien, i les franges no en roben cap", () => {
    const html = plena();
    const ids = [...html.matchAll(/<section class="bloc[^"]*" id="([^"]+)"/g)].map((m) => m[1]!);
    for (const id of [
      "ple", "per-sobre", "mandat", "participacio", "cens", "preguntes-rapides", "dones-i-homes", "comptes", "diners", "diners-generalitat",
      "que-paga", "escombraries", "qui-hi-viu", "urbanisme", "serveis-socials", "seguretat", "vehicles", "dades", "fonts",
    ]) expect(ids, id).toContain(id);
    // Les franges porten el seu propi id, que no és el de cap bloc.
    for (const c of CAPITOLS_FITXA) expect(ids).not.toContain(`cap-${c.id}`);
    expect(html).toContain('<div class="fx-cap fx-cap-qui-mana fx-cap-primer" id="cap-qui-mana">');
  });

  it("l'índex va agrupat per capítols, amb els mateixos blocs que el cos i els noms sense enllaç", () => {
    const html = plena();
    const { dels } = cos(html);
    const { nav, grups: g } = grups(html);
    expect(g.map((x) => x.nom)).toEqual(CAPITOLS_FITXA.map((c) => c.nom));
    for (const [i, grup] of g.entries()) {
      const delCapitol = [...dels].filter(([, c]) => c === CAPITOLS_FITXA[i]!.id).map(([id]) => id);
      expect(grup.ids, grup.nom).toEqual(delCapitol);
    }
    // El nom del capítol és text, no un enllaç: res de l'índex porta a una franja.
    expect(nav).not.toContain('href="#cap-');
    expect(nav).toContain('<p class="fx-idx-nom">Qui mana</p>');
    // «Qui mana» i «Els diners» són capítols, i els blocs ja no es diuen igual.
    expect(nav).toContain('<a href="#ple">El ple</a>');
    expect(nav).toContain('<a href="#diners">Quant gasta</a>');
    expect(nav).not.toContain(">Qui mana</a>");
    expect(nav).not.toContain(">Els diners</a>");
  });

  /*
   * La franja «Qui mana» va just a sobre del primer bloc: si el títol del bloc
   * també comença per «Qui mana», la frase surt dues vegades seguides. I les
   * etiquetes de l'índex s'han d'entendre soles, fora del bloc.
   */
  it("el primer bloc no repeteix el nom del capítol, i les etiquetes de l'índex diuen de què parlen", () => {
    const html = plena();
    const on = html.indexOf('id="cap-qui-mana"');
    const primerTitol = html.slice(html.indexOf("<h2", on), html.indexOf("</h2>", on));
    expect(primerTitol).toContain("Com es reparteix el ple");
    expect(primerTitol).not.toContain("Qui mana");
    const { nav } = grups(html);
    expect(nav).toContain('<a href="#mandat">El mandat</a>');
    expect(nav).not.toContain(">Com ha anat</a>");
    expect(nav).not.toContain(">Per sobre</a>");
    expect(html).toContain("Què ha canviat durant el mandat");
  });

  it("la franja de cada capítol porta als seus blocs, sense ser un h2 ni repetir l'índex al mòbil", () => {
    const html = plena();
    const { dels } = cos(html);
    for (const c of CAPITOLS_FITXA) {
      const on = html.indexOf(`id="cap-${c.id}"`);
      const franja = html.slice(on, html.indexOf("</div>", on));
      expect(franja).toContain(`<p class="fx-cap-nom">${c.nom}</p>`);
      expect(franja).not.toMatch(/<h[1-6]/);
      const enllacos = [...franja.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!);
      // Aquí sí que hi ha les fonts: la franja diu tot el que té el capítol.
      expect(enllacos, c.id).toEqual([...dels].filter(([, k]) => k === c.id).map(([id]) => id));
    }
    expect(html).toContain('<a href="#fonts">Les fonts</a>');
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    // La primera franja va just sota l'índex: al mòbil, la seva llista no surt.
    expect(css).toContain("@media (max-width:1179px){.fx-cap-primer .fx-cap-blocs{display:none}}");
    expect(css).toContain(".fx-cap + .bloc{border-top:0}");
    // L'índex del mòbil, una fila per capítol que es desplaça de costat sense moure la pàgina.
    expect(css).toMatch(/nav\.index \.fx-idx-blocs\{display:flex;gap:0 18px;overflow-x:auto/);
    expect(css).toContain("nav.index .fx-idx-grup{flex:1 1 100%;margin-top:var(--e1)}");
  });

  it("la barra «Ets a» copia l'índex amb els capítols i diu el capítol davant del bloc", () => {
    const html = plena();
    expect(html).toContain("indexNav.firstElementChild");
    expect(html).toContain('a.closest("[data-fx-capitol]")');
    expect(html).toContain('grup.getAttribute("data-fx-capitol") + " · "');
    // El rail es desplaça ell sol, mai la pàgina.
    expect(html).toContain("indexNav.scrollTop");
    const seguidor = html.slice(html.indexOf("var enllacos = document.querySelectorAll"));
    expect(seguidor.slice(0, seguidor.indexOf("</script>"))).not.toContain(".scrollIntoView(");
    const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
    expect(css).toContain(".fx-ets-llista .fx-idx-nom{");
    // Amb alçada màxima, la columna no es pot partir en dues (el `flex-wrap` de la filera del mòbil).
    expect(css).toContain("nav.index{flex-wrap:nowrap;max-height:calc(100vh - 2 * var(--e3));overflow-y:auto");
  });

  it("una fitxa amb pocs blocs només mostra els capítols que en tenen", () => {
    // La fitxa mínima: sense ple, sense comptes; «Qui mana» encara hi és pel cens.
    const html = renderRadiografia(fitxa({ poblacio: null, residus: null, preuAigua: null, rebutIbi: null, despesaProgrames: null }));
    const { capitols, orfes } = cos(html);
    expect(orfes).toEqual([]);
    expect(capitols[0]).toBe("qui-mana");
    expect(capitols.at(-1)).toBe("fonts");
    expect(new Set(capitols).size).toBe(capitols.length);
  });
});

describe("quanta gent atenen els serveis socials (J42)", () => {
  const serveis = (persones: (number | null)[]): ServeisSocialsDesats => ({
    codiEns: "0818740009", nom: "Sabadell",
    anys: persones.map((p, i) => ({
      any: 2018 + i, persones: p, sadSocial: { persones: 120, hores: 4_000 }, sadDependencia: { persones: 300, hores: 9_000 },
      gestor: null, zeroLlegitComBuit: false, codiNoQuadra: false,
    })),
    fonts: [{ ...FONT_SSB_PERSONES, consultat: "2026-10-27" }],
  });
  const bloc = (html: string): string => {
    const on = html.indexOf('id="serveis-socials"');
    return on < 0 ? "" : html.slice(on, html.indexOf("</section>", on));
  };

  it("sense fila no hi ha bloc, ni entrada a l'índex, ni el seu CSS", () => {
    const html = renderRadiografia(fitxa());
    expect(html).not.toContain('id="serveis-socials"');
    expect(html).not.toContain('href="#serveis-socials"');
    expect(html).not.toContain(".srv-taula{");
    expect(html).not.toContain("Serveis socials bàsics:");
  });

  it("amb fila, és un bloc de «Com és el poble» amb la xifra de l'últim any i la proporció del padró", () => {
    const html = renderRadiografia(fitxa({ serveisSocials: serveis([8_000, null, 9_100, 10_097, 10_200, 11_000, null]) }));
    expect(html).toContain('<a href="#serveis-socials">Serveis socials</a>');
    const b = bloc(html);
    expect(b).toContain("<h2>Quanta gent atenen els serveis socials</h2>");
    // El títol, un sol cop: el subtítol del tros de la J42 se li treu.
    expect(b.split("Quanta gent atenen els serveis socials").length - 1).toBe(1);
    // I cap secció dins de la secció.
    expect(b.slice(b.indexOf("</h2>"))).not.toContain("<section");
    expect(b).toContain('<div class="srv fx-srv">');
    // L'últim any amb persones és el 2023 (el 2024 no consta, i no és un zero).
    expect(b).toContain("El 2023 hi");
    expect(b).toContain("<b>11.000 persones</b>");
    expect(b).toContain("Són unes 5 de cada 100 habitants");
    expect(b).toContain("no consta");
    // Va al capítol del poble, després de la casa i abans de la seguretat.
    const urbanisme = html.indexOf('id="urbanisme"');
    const ss = html.indexOf('id="serveis-socials"');
    expect(ss).toBeGreaterThan(urbanisme);
    expect(ss).toBeLessThan(html.indexOf('id="seguretat"'));
    expect(ss).toBeGreaterThan(html.indexOf('id="cap-poble"'));
    // El seu CSS i la seva font, a la pàgina.
    expect(html).toContain(".srv-taula{");
    const fonts = html.slice(html.indexOf('id="fonts"'));
    expect(fonts).toContain("Serveis socials bàsics:");
    expect(fonts).toContain("https://analisi.transparenciacatalunya.cat/d/fvnd-jbxf");
  });

  it("sense cap any amb persones, o amb una fila d'una altra forma, no hi ha bloc", () => {
    expect(renderRadiografia(fitxa({ serveisSocials: serveis([null, null]) }))).not.toContain('id="serveis-socials"');
    const vella = { codiEns: "0818740009", nom: "Sabadell", persones: 10_000 } as unknown as ServeisSocialsDesats;
    expect(renderRadiografia(fitxa({ serveisSocials: vella }))).not.toContain('id="serveis-socials"');
  });
});

describe("el graf i les preguntes ràpides (seo-ld)", () => {
  const jsonLd = (html: string): Record<string, unknown>[] =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as Record<string, unknown>);
  const amb = (over: Partial<RadiografiaData> = {}) => {
    const base = fitxa();
    return renderRadiografia(
      fitxa({
        generatedAt: "2026-10-27", government: govern(),
        municipality: { ...base.municipality, ine5: "08187", populationYear: 2025 } as RadiografiaData["municipality"],
        participation: [{ electionId: "M20231", censusSize: 170_000, voters: 94_000, blankVotes: 1_000 }] as unknown as RadiografiaData["participation"],
        ...over,
      }),
    );
  };

  it("el municipi porta el codi INE i, amb la J20, Wikidata i la Viquipèdia com a sameAs", () => {
    const ciutat = jsonLd(amb({ wikidata: { qid: "Q15495", url: "https://www.wikidata.org/wiki/Q15495", viquipedia: "https://ca.wikipedia.org/wiki/Sabadell" } }))
      .find((o) => o["@type"] === "City")!;
    expect(ciutat.sameAs).toEqual(["https://www.wikidata.org/wiki/Q15495", "https://ca.wikipedia.org/wiki/Sabadell"]);
    expect(ciutat.identifier).toEqual({ "@type": "PropertyValue", propertyID: "INE", value: "08187" });
    // Sense fila de la J20, cap sameAs inventat.
    expect(jsonLd(amb()).find((o) => o["@type"] === "City")).not.toHaveProperty("sameAs");
  });

  it("les preguntes ràpides tanquen «Qui mana», amb el seu FAQPage i el seu CSS", () => {
    const html = amb();
    expect(html).toContain('<section class="bloc geo-preguntes" id="preguntes-rapides">');
    expect(html).toContain('<a href="#preguntes-rapides">Preguntes ràpides</a>');
    const on = html.indexOf('id="preguntes-rapides"');
    expect(on).toBeGreaterThan(html.indexOf('id="cens"'));
    expect(on).toBeLessThan(html.indexOf('id="cap-diners"'));
    expect(html).toContain("<dt class=\"geo-pregunta\">Quin partit governa Sabadell?</dt>");
    expect(html).toContain("hi van votar 94.000 de les 170.000 persones del cens electoral");
    const faq = jsonLd(html).find((o) => o["@type"] === "FAQPage")!;
    const preguntes = (faq.mainEntity as { name: string }[]).map((q) => q.name);
    expect(preguntes).toContain("Quin partit governa Sabadell?");
    // Cada pregunta del JSON-LD és a la pàgina.
    for (const p of preguntes) expect(html).toContain(`<dt class="geo-pregunta">${p}</dt>`);
    expect(html.slice(html.indexOf("<style>"), html.indexOf("</style>"))).toContain(".geo-llista .geo-parell{");
    // La data de generació no va al cap: no és la de les dades, i cap mètrica
    // d'aquesta fitxa no porta el dia que es va consultar la font.
    expect(html).not.toContain("article:modified_time");
  });

  it("sense una data ISO no hi ha preguntes (ni FAQPage, ni CSS, ni data de modificació)", () => {
    const html = renderRadiografia(fitxa({ government: govern() }));
    expect(html).not.toContain('id="preguntes-rapides"');
    expect(jsonLd(html).some((o) => o["@type"] === "FAQPage")).toBe(false);
    expect(html).not.toContain(".geo-llista");
    expect(html).not.toContain("article:modified_time");
  });

  /*
   * La data de modificació és la de les dades, no la de la publicació (vegeu
   * `dataModificacio` a seo.ts): la més nova de les consultes a les fonts que
   * porta la fitxa. La de generació només surt al peu.
   */
  it("la data de modificació és la consulta més nova d'una font de la fitxa, no la publicació", () => {
    const ambConsulta = amb({
      serveisSocials: {
        codiEns: "0818740009", nom: "Sabadell",
        anys: [2023, 2024].map((any) => ({
          any, persones: 9_000, sadSocial: { persones: null, hores: null }, sadDependencia: { persones: null, hores: null },
          gestor: null, zeroLlegitComBuit: false, codiNoQuadra: false,
        })),
        fonts: [{ ...FONT_SSB_PERSONES, consultat: "2026-09-14" }],
      },
    });
    expect(ambConsulta).toContain('<meta property="article:modified_time" content="2026-09-14">');
    expect(ambConsulta).toContain('"dateModified":"2026-09-14"');
    expect(ambConsulta).not.toContain('content="2026-10-27">');
  });

  it("dataDeLesDades pren la més nova, a qualsevol fondària, i només si és una data ISO", () => {
    const dades = fitxa({
      generatedAt: "2026-10-27",
      sousConsells: { catalunya: { consultat: "2026-08-31" }, persones: [{ consell: { font: { consultat: "2026-09-02T08:00:00Z" } } }] },
      territori: { consultat: "27 d'octubre del 2026" },
    } as unknown as Partial<RadiografiaData>);
    expect(dataDeLesDades(dades)).toBe("2026-09-02");
    expect(dataDeLesDades(fitxa({ generatedAt: "2026-10-27" }))).toBeNull();
  });

  it("en un consell obert no es pregunta quants regidors té el ple", () => {
    const base = fitxa();
    const html = amb({ municipality: { ...base.municipality, electoralSystem: "consell obert", populationYear: 2025 } as RadiografiaData["municipality"] });
    expect(html).toContain('id="preguntes-rapides"');
    expect(html).not.toContain("Quants regidors té l'Ajuntament");
  });
});
