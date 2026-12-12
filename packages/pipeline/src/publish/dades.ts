import { mkdir, writeFile } from "node:fs/promises";
import { asc, eq, sql } from "drizzle-orm";
import { dataIssues, electionParticipation, municipalities, municipalityMetrics, type Db } from "@quivoto/db";
import { buildPeerGroups, percentileOf } from "../derive/peers";
import type { RadiografiaData } from "./radiografia";
import { pleHistoric } from "./ple-historic";
import { capcalera, tipografia } from "./capcalera";
import { cercador } from "./cercador";
import { peu } from "./peu";
import { RADIOGRAFIA_CSS } from "./estil";
import { SITE } from "./config";
import { ARREL_OBSERVATORI, capSeo, filAriadna, FITXER_OG, imatgeOg, ORGANITZACIO } from "./seo";
import { catalegDeDades, conjuntDeDades } from "./seo-ld";
import { SOURCES, type SourceKey } from "./source-registry";
import { FONTS_CSS, renderSourcesList, writeSourceCatalogue, type PublishedField } from "./source-catalogue";
import {
  antiguitatDelPla, aturDarrerMes, censDeLesMunicipals, hutRegistrats, indicadorSocioeconomic, lloguerMitja,
  margeUltimEsco, participacioAltraEleccio, pisosTuristicsPer100, reclamacionsGaip, taxaAturAproximada,
  unaSolaOferta, veinsQuePodenVotar,
} from "./contracte-metriques";

/**
 * La descàrrega de dades.
 *
 * Això **no és un portal de dades obertes ni una API**. És un grapat de fitxers
 * estàtics perquè un periodista local ens pugui comprovar i reutilitzar sense
 * demanar-nos permís ni esperar cap resposta. No prometem estabilitat de les
 * claus més enllà del que puguem sostenir, i per això tot va datat.
 *
 * Regla que ordena el mòdul: **el que es publica aquí és exactament el que
 * mostra la fitxa del municipi**. Per això els indicadors surten de
 * `RadiografiaData`, el mateix tipus que fa servir `radiografia.ts`: si demà la
 * fitxa canvia, aquest fitxer deixa de compilar i algú se n'ha d'adonar.
 */

// El catàleg complet viu en un sol mòdul; aquí només en conservem els noms
// curts perquè formen part del CSV públic des de la primera versió.
const FONTS = SOURCES;
type ClauFont = SourceKey;

// ------------------------------------------------------------------- camps

type Camp = {
  /** Nom de columna al fitxer global i clau al JSON. */
  clau: string;
  /** Nom llegible: és el que va a la columna `indicador` del CSV per municipi. */
  etiqueta: string;
  unitat: string;
  font: ClauFont;
  descripcio: string;
  /** Surt al fitxer de tot Catalunya, que és d'una fila per municipi. */
  global?: boolean;
  /** El valor el calculem nosaltres a partir de la font indicada. */
  propi?: boolean;
};

type Bloc = {
  titol: string;
  nota: string;
  camps: readonly Camp[];
  /**
   * Bloc afegit després de la primera versió del fitxer global. Les seves
   * columnes van **al final** de `catalunya.csv`, darrere dels percentils, i
   * no enmig: qui llegeix el fitxer per posició —un full de càlcul amb
   * fórmules, un script que fa `fila[42]`— no ha de veure moure's res.
   */
  cua?: boolean;
};

/**
 * El catàleg de camps mana sobre tot: d'aquí surten les columnes del fitxer
 * global, les files del fitxer per municipi i les taules de l'`ESQUEMA.md`.
 * Afegir un indicador vol dir afegir-hi una fila, i queda documentat sol.
 */
const BLOCS: readonly Bloc[] = [
  {
    titol: "El municipi",
    nota: "Identificació i mida. El padró és el vigent al portal el dia de la generació.",
    camps: [
      { clau: "poblacio", etiqueta: "Població", unitat: "habitants", font: "ensLocals", global: true,
        descripcio: "Padró municipal d'habitants. L'any és el de la revisió que consta a la font." },
      { clau: "regidories", etiqueta: "Regidories al ple", unitat: "regidories", font: "ensLocals", global: true, propi: true,
        descripcio: "Escons del ple del mandat 2023-2027. Calculat pel tram de població de la LOREG (art. 179) i contrastat amb els resultats." },
      { clau: "sistema_electoral", etiqueta: "Sistema electoral", unitat: "", font: "ensLocals", global: true, propi: true,
        descripcio: "`llistes tancades`, `llistes obertes` o `consell obert`, sempre en minúscules perquè s'hi pugui agrupar. 178 municipis catalans no reparteixen els escons per la llei d'Hondt (LOREG art. 179.2 i 184)." },
      { clau: "grup_comparacio", etiqueta: "Grup de comparació", unitat: "", font: "ensLocals", global: true, propi: true,
        descripcio: "Municipis de la mateixa mida amb qui és honest comparar-lo. El criteri és el tram de població de la LOREG, i els trams amb menys de 12 municipis s'ajunten amb el veí." },
      { clau: "grup_mida", etiqueta: "Municipis del grup de comparació", unitat: "municipis", font: "ensLocals", global: true, propi: true,
        descripcio: "Quants municipis hi ha al grup. Un percentil sobre quatre municipis és soroll, i cal poder-ho veure." },
      { clau: "poblacio_estrangera_pct", etiqueta: "Població de nacionalitat estrangera", unitat: "%", font: "idescatPoblacio", global: true,
        descripcio: "Persones sense nacionalitat espanyola sobre el total de població censada. No és el mateix que «nascuts a l'estranger». Res d'això no ho decideix l'ajuntament: és el context en què governa." },
      { clau: "renda_neta_persona", etiqueta: "Renda neta mitjana per persona", unitat: "€/any", font: "ineAdrh", global: true,
        descripcio: "Renda de la llar després d'impostos i cotitzacions, repartida entre tots els seus membres. L'INE tapa per secret estadístic els municipis més petits: un municipi sense xifra no és un municipi sense renda." },
      { clau: "renda_any", etiqueta: "Any de la renda", unitat: "any", font: "ineAdrh", global: true,
        descripcio: "L'any a què es refereix la renda, repetit al fitxer global perquè hi càpiga: la sèrie de l'INE arriba amb dos o tres anys de retard i sovint acaba abans de les eleccions del 2023." },
    ],
  },
  {
    titol: "Qui governa",
    nota: "El mandat 2023-2027, tal com està avui. Res d'això és una valoració: són els fets que consten a les fonts.",
    camps: [
      { clau: "alcaldia", etiqueta: "Alcaldia", unitat: "", font: "ensLocals", global: true,
        descripcio: "Nom de l'alcalde o alcaldessa en actiu. És un càrrec electe: publiquem nom, càrrec i candidatura, mai dades de contacte." },
      { clau: "alcaldia_sigles", etiqueta: "Candidatura de l'alcaldia", unitat: "", font: "resultats", global: true, propi: true,
        descripcio: "Sigles de la llista amb què va concórrer. Lligar el partit que declara la font amb una llista del 2023 és un aparellament nostre i pot fallar." },
      { clau: "alcaldia_presa_possessio", etiqueta: "Presa de possessió de l'alcaldia", unitat: "data", font: "alcaldies",
        descripcio: "Data en què va prendre possessió la persona que ocupa l'alcaldia ara." },
      { clau: "alcaldia_canvi_mandat", etiqueta: "Canvi d'alcaldia a mig mandat", unitat: "sí/no", font: "alcaldies", global: true, propi: true,
        descripcio: "Cert si l'alcaldia ha canviat de mans després de la constitució del ple del 2023. La font no en diu el motiu." },
      { clau: "alcaldies_persones", etiqueta: "Persones que han ocupat l'alcaldia des del 1979", unitat: "persones", font: "alcaldies", global: true, propi: true,
        descripcio: "Noms diferents a l'historial d'alcaldies. La font escriu el mateix nom de maneres diferents segons l'any: normalitzem accents i majúscules abans de comptar." },
      { clau: "llista_mes_votada", etiqueta: "Llista més votada el 2023", unitat: "", font: "resultats", global: true,
        descripcio: "Sigles de la candidatura amb més vots a les municipals del 2023." },
      { clau: "regidories_mes_votada", etiqueta: "Regidories de la llista més votada", unitat: "regidories", font: "resultats", global: true,
        descripcio: "Escons que va obtenir la llista més votada." },
      { clau: "regidories_alcaldia", etiqueta: "Regidories de la candidatura de l'alcaldia", unitat: "regidories", font: "resultats", global: true, propi: true,
        descripcio: "Escons de la llista que ocupa l'alcaldia. Buit quan no hem pogut aparellar l'alcaldia amb cap llista." },
      { clau: "governa_mes_votat", etiqueta: "Governa la llista més votada", unitat: "sí/no", font: "resultats", global: true, propi: true,
        descripcio: "Cert quan l'alcaldia és de la llista que va guanyar. Fals vol dir que hi va haver pacte. Buit quan l'aparellament no és fiable." },
      { clau: "majoria_absoluta", etiqueta: "Majoria absoluta d'una sola llista", unitat: "sí/no", font: "resultats", global: true, propi: true,
        descripcio: "Cert quan la llista més votada té prou escons per governar sola." },
      { clau: "regidories_per_governar", etiqueta: "Regidories per a la majoria absoluta", unitat: "regidories", font: "resultats", propi: true,
        descripcio: "La meitat més un dels escons del ple." },
      { clau: "partits_efectius", etiqueta: "Partits efectius al ple", unitat: "índex", font: "resultats", global: true, propi: true,
        descripcio: "Índex de Laakso-Taagepera sobre els escons: 1 és un ple d'un sol color i, com més alt, més repartit. Mesura la fragmentació, no la qualitat del govern." },
      { clau: "sense_oposicio", etiqueta: "Ple sense oposició", unitat: "sí/no", font: "sindic", global: true,
        descripcio: "Cert quan el Síndic de Greuges compta aquest ajuntament entre els que només tenen una candidatura al ple." },
      { clau: "substitucions_ple", etiqueta: "Persones que han entrat al ple després de la constitució", unitat: "persones", font: "plens", propi: true,
        descripcio: "Regidors que seuen al ple i no eren a la llista d'elegits del 2023: algú va plegar i el va rellevar el següent de la seva llista. No en publiquem el motiu perquè cap font el dona, ni els canvis de grup, perquè les sigles s'escriuen de massa maneres per afirmar-ho sense equivocar-nos." },
    ],
  },
  {
    titol: "Les eleccions",
    nota: "Una fila per any electoral. Del 1979 al 2011 la font és el recull històric de l'AOC; del 2015 al 2023, el conjunt de la Generalitat.",
    camps: [
      { clau: "guanyador", etiqueta: "Llista més votada", unitat: "", font: "historic",
        descripcio: "Sigles de la llista guanyadora de cada convocatòria, del 1979 al 2023." },
      { clau: "guanyador_regidories", etiqueta: "Regidories de la llista més votada", unitat: "regidories", font: "historic",
        descripcio: "Escons de la llista guanyadora aquell any." },
      { clau: "regidories_ple", etiqueta: "Regidories del ple", unitat: "regidories", font: "historic",
        descripcio: "Mida del ple sortit de cada elecció. Canvia quan canvia el padró." },
      { clau: "candidatures", etiqueta: "Candidatures presentades", unitat: "candidatures", font: "historic",
        descripcio: "Llistes que van concórrer aquell any, amb escons o sense." },
      { clau: "vots_valids", etiqueta: "Vots a candidatures", unitat: "vots", font: "historic",
        descripcio: "Suma dels vots de totes les candidatures. No hi entren els blancs ni els nuls." },
      { clau: "alternances", etiqueta: "Canvis de força més votada des del 1979", unitat: "vegades", font: "historic", global: true, propi: true,
        descripcio: "Cops que la força guanyadora ha canviat entre dues eleccions seguides. Zero vol dir que sempre ha guanyat la mateixa. Comparem per força i no per sigles, perquè les coalicions locals es rebategen sovint." },
      { clau: "eleccions_comptades", etiqueta: "Eleccions amb dada", unitat: "eleccions", font: "historic", global: true,
        descripcio: "De les dotze convocatòries del 1979 al 2023, quantes en tenim. Els municipis creats després del 1979 en tenen menys." },
    ],
  },
  {
    titol: "Participació",
    nota: "Les tres últimes municipals. Els vots en blanc compten per a la barrera del 5 % (LOREG art. 180), i per això els donem a part.",
    camps: [
      { clau: "cens", etiqueta: "Cens electoral", unitat: "persones", font: "participacio",
        descripcio: "Persones amb dret a vot." },
      { clau: "votants", etiqueta: "Votants", unitat: "persones", font: "participacio",
        descripcio: "Persones que hi van votar." },
      { clau: "participacio", etiqueta: "Participació", unitat: "%", font: "participacio", propi: true,
        descripcio: "Votants dividit pel cens. El càlcul és nostre; la font dona els dos comptatges." },
      { clau: "vots_blancs", etiqueta: "Vots en blanc", unitat: "vots", font: "participacio",
        descripcio: "Vots en blanc emesos." },
      { clau: "vots_nuls", etiqueta: "Vots nuls", unitat: "vots", font: "participacio",
        descripcio: "Vots nuls emesos." },
      { clau: "participacio_2023", etiqueta: "Participació del 2023", unitat: "%", font: "participacio", global: true, propi: true,
        descripcio: "La participació de la convocatòria del 2023, repetida al fitxer global perquè hi càpiga en una sola columna." },
    ],
  },
  {
    titol: "Els comptes",
    nota: "L'últim exercici liquidat que consta. Els indicadors són nostres, calculats sobre els capítols en brut: si demà canviem una fórmula, no cal tornar a baixar res. **No són una nota al govern**: diuen com estan els comptes.",
    camps: [
      { clau: "estalvi_net", etiqueta: "Estalvi net", unitat: "%", font: "liquidacio", global: true, propi: true,
        descripcio: "El que sobra dels ingressos corrents un cop pagat el dia a dia i l'amortització del deute. Negatiu obliga a aprovar un pla de sanejament (TRLRHL art. 193)." },
      { clau: "estalvi_brut", etiqueta: "Estalvi brut", unitat: "%", font: "liquidacio", global: true, propi: true,
        descripcio: "El que sobra dels ingressos corrents un cop pagat el funcionament ordinari, sense descomptar-hi el deute." },
      { clau: "deute_habitant", etiqueta: "Deute per habitant", unitat: "€/habitant", font: "deute", global: true, propi: true,
        descripcio: "Deute viu a 31 de desembre dividit pel padró. Quatre-cents municipis catalans no en tenen gens: la mediana és molt baixa i els percentils s'hi empaten." },
      { clau: "deute_ingressos", etiqueta: "Deute sobre ingressos corrents", unitat: "%", font: "deute", global: true, propi: true,
        descripcio: "Per sobre del 110 % la llei no permet endeutar-se més sense autorització (TRLRHL art. 53)." },
      { clau: "saldo_no_financer", etiqueta: "Saldo no financer", unitat: "%", font: "liquidacio", global: true, propi: true,
        descripcio: "Tots els ingressos menys totes les despeses, sense comptar-hi el deute, sobre els ingressos corrents." },
      { clau: "carrega_financera", etiqueta: "Càrrega financera", unitat: "%", font: "liquidacio", global: true, propi: true,
        descripcio: "Part dels ingressos corrents que se'n va en interessos i en tornar deute." },
      { clau: "execucio_inversions", etiqueta: "Execució d'inversions", unitat: "%", font: "liquidacio", global: true, propi: true,
        descripcio: "Inversió liquidada sobre la pressupostada. Diu quant del que es va prometre s'ha arribat a fer." },
      { clau: "pmp", etiqueta: "Període mitjà de pagament a proveïdors", unitat: "dies", font: "pmp", global: true,
        descripcio: "Dies que triga a pagar. Per sobre de 60 la llei el considera incompliment (LO 2/2012 i RD 635/2014)." },
      { clau: "deute_habitant_serie", etiqueta: "Deute per habitant", unitat: "€/habitant", font: "deute", propi: true,
        descripcio: "El mateix indicador any a any des del 2015, per veure si el deute puja o baixa dins del mandat." },
    ],
  },
  {
    titol: "D'on surten els diners",
    nota: "Recaptació liquidada per concepte, en euros per habitant. Una xifra per habitant només informa si es compara amb municipis de la mateixa mida.",
    camps: [
      { clau: "ingressos_ibi", etiqueta: "IBI", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Impost sobre béns immobles recaptat, per habitant." },
      { clau: "ingressos_taxes", etiqueta: "Taxes", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Taxes municipals recaptades, per habitant." },
      { clau: "ingressos_plusvalua", etiqueta: "Plusvàlua", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Impost sobre l'increment de valor dels terrenys, per habitant." },
      { clau: "ingressos_vehicles", etiqueta: "Vehicles", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Impost sobre vehicles de tracció mecànica recaptat, per habitant." },
      { clau: "ingressos_activitats", etiqueta: "Activitats econòmiques", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "IAE recaptat, per habitant." },
      { clau: "ingressos_preus_publics", etiqueta: "Preus públics", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Preus públics recaptats, per habitant." },
      { clau: "ingressos_obres", etiqueta: "Obres", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Impost sobre construccions, instal·lacions i obres, per habitant. Molts municipis no el declaren." },
    ],
  },
  {
    titol: "On van els diners",
    nota: "Despesa liquidada per àrea de la classificació per programes, igual per a tots els ajuntaments.",
    camps: [
      { clau: "despesa_total", etiqueta: "Despesa total", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Tot el que s'ha liquidat, per habitant." },
      { clau: "despesa_serveis_basics", etiqueta: "Serveis públics bàsics", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Seguretat, mobilitat, habitatge, urbanisme, aigua, residus i enllumenat." },
      { clau: "despesa_educacio_cultura_esport", etiqueta: "Educació, cultura i esport", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Escoles bressol, equipaments culturals i esportius." },
      { clau: "despesa_administracio", etiqueta: "Administració general", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Òrgans de govern i serveis generals de l'ajuntament." },
      { clau: "despesa_proteccio_social", etiqueta: "Protecció i promoció social", unitat: "€/habitant", font: "liquidacionsGencat", global: true,
        descripcio: "Serveis socials i promoció social." },
      { clau: "despesa_deute", etiqueta: "Deute públic", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Interessos i amortització." },
      { clau: "despesa_actuacions_economiques", etiqueta: "Actuacions econòmiques", unitat: "€/habitant", font: "liquidacionsGencat",
        descripcio: "Comerç, turisme, ocupació i altres actuacions de caràcter econòmic." },
      { clau: "cost_govern_habitant", etiqueta: "Cost dels òrgans de govern", unitat: "€/habitant", font: "liquidacioEconomica", global: true, propi: true,
        descripcio: "Retribucions dels membres dels òrgans de govern (concepte 1000 de la liquidació) dividides pel padró, de l'últim exercici complet. És el que costa el govern en conjunt, no el que cobra cap regidor. Euros corrents, sense descomptar la inflació." },
    ],
  },
  {
    titol: "Què costa cada servei",
    nota: "Cost efectiu calculat amb el mateix criteri del Ministeri d'Hisenda per a tots els ajuntaments d'Espanya. És el que costa prestar el servei, no el que es cobra per ell. La forma de gestió ve en castellà a l'origen i la traduïm.",
    camps: [
      { clau: "servei_aigua", etiqueta: "Aigua potable", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del subministrament d'aigua potable, per habitant." },
      { clau: "servei_escombraries", etiqueta: "Recollida d'escombraries", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu de la recollida de residus, per habitant." },
      { clau: "servei_neteja_viaria", etiqueta: "Neteja viària", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu de la neteja dels carrers, per habitant." },
      { clau: "servei_clavegueram", etiqueta: "Clavegueram", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del clavegueram, per habitant." },
      { clau: "servei_enllumenat", etiqueta: "Enllumenat públic", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu de l'enllumenat públic, per habitant." },
      { clau: "servei_parcs", etiqueta: "Parcs i jardins", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del manteniment de parcs i jardins, per habitant." },
      { clau: "servei_tractament_residus", etiqueta: "Tractament de residus", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del tractament de residus, per habitant. És una partida diferent de la recollida." },
      { clau: "servei_atencio_social", etiqueta: "Atenció social", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu dels serveis socials, per habitant." },
      { clau: "servei_biblioteca", etiqueta: "Biblioteca", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del servei de biblioteca, per habitant." },
      { clau: "servei_esports", etiqueta: "Instal·lacions esportives", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu de les instal·lacions esportives, per habitant." },
      { clau: "servei_cementiri", etiqueta: "Cementiri", unitat: "€/habitant", font: "costEfectiu", descripcio: "Cost efectiu del cementiri, per habitant." },
      { clau: "gestio_servei", etiqueta: "Gestió del servei", unitat: "", font: "costEfectiu", propi: true,
        descripcio: "Com es presta cada servei: gestió directa, contractat, mancomunat o no es presta. Va una fila per servei, amb el nom del servei entre parèntesis." },
    ],
  },
  {
    titol: "Què es paga aquí",
    nota: "Tipus vigents declarats per cada ajuntament al mateix formulari, per això són comparables. Un tipus no és el rebut: el rebut depèn del valor cadastral, i la data de l'última revisió cadastral hi pesa tant com el tipus.",
    camps: [
      { clau: "ibi_urba", etiqueta: "IBI urbà", unitat: "%", font: "impostos", global: true,
        descripcio: "Tipus de gravamen de l'IBI de béns urbans." },
      { clau: "ivtm_12_16cv", etiqueta: "Cotxe de 12-16 CV", unitat: "€", font: "impostos", global: true,
        descripcio: "Quota anual de l'impost de vehicles per a un turisme de 12 a 16 cavalls fiscals. És el tram més comú i el fem servir com a referència comparable." },
      { clau: "iae_maxim", etiqueta: "Activitats (IAE), coeficient màxim", unitat: "coeficient", font: "impostos",
        descripcio: "Coeficient de situació màxim de l'IAE." },
      { clau: "revisio_cadastral", etiqueta: "Última revisió cadastral", unitat: "any", font: "impostos", global: true,
        descripcio: "Any de l'última ponència de valors. Com més antiga, més desajustada està la base sobre la qual s'aplica el tipus de l'IBI." },
      { clau: "preu_aigua_subministrament", etiqueta: "Preu de l'aigua (subministrament)", unitat: "€/m³", font: "aca", global: true,
        descripcio: "El tram de subministrament del preu de l'aigua per a un consum domèstic de 12 m³ al mes, que és l'únic tram comparable entre municipis. No hi entren el cànon ni el clavegueram: el rebut sencer és més alt." },
      { clau: "rebut_ibi_mitja", etiqueta: "Rebut mitjà d'IBI urbà", unitat: "€", font: "idescatIbi", global: true,
        descripcio: "Quota íntegra dividida pels rebuts. No és el tipus impositiu. Només es publica quan la variació és atribuïble al ple i no a una revisió cadastral; als altres municipis la fila no hi és." },
    ],
  },
  {
    titol: "Com es governa",
    nota: "El que es veu del govern més enllà dels comptes: què fa amb els residus, què costa viure-hi, si una part del que paga no ho decideix el ple, quant fa que mana la mateixa força i quants vots no van arribar a cap regidoria. Els residus i el lloguer són context —l'ajuntament hi pesa, no els decideix sol— i les files de despesa per programa van una per programa.",
    camps: [
      { clau: "residus_selectiva_pct", etiqueta: "Recollida selectiva", unitat: "%", font: "arc", global: true,
        descripcio: "Part dels residus municipals que es recullen separats, l'últim any amb dada de l'Agència de Residus." },
      { clau: "residus_kg_habitant", etiqueta: "Residus generats", unitat: "kg/habitant", font: "arc", global: true,
        descripcio: "Quilos de residus municipals per habitant i any." },
      { clau: "lloguer_mitja", etiqueta: "Lloguer mitjà", unitat: "€/mes", font: "fiances", global: true,
        descripcio: "Preu mitjà dels contractes de lloguer amb fiança dipositada a l'Incasòl, l'últim any amb dada. Als municipis amb pocs contractes la font no en publica." },
      { clau: "amb_membre", etiqueta: "Membre de l'Àrea Metropolitana de Barcelona", unitat: "sí/no", font: "ambEns", global: true,
        descripcio: "Cert als 36 municipis que la Llei 31/2010 posa dins de l'AMB. Allà el transport, l'aigua i el tractament de residus no els decideix el ple, sinó un consell que no vota ningú en una papereta." },
      { clau: "alcaldia_forca_anys", etiqueta: "Anys de la mateixa força a l'alcaldia", unitat: "anys", font: "alcaldies", global: true, propi: true,
        descripcio: "Anys sencers que la força política de l'alcaldia actual porta al càrrec sense interrupció. Es compta per força i no per sigles, perquè les coalicions locals es rebategen. Quan la font no dona data de presa de possessió, s'aproxima per la legislatura." },
      { clau: "alcaldia_forca_des_de", etiqueta: "La força de l'alcaldia hi és des de", unitat: "any", font: "alcaldies", propi: true,
        descripcio: "Any de la legislatura en què va començar la ratxa de la força que ocupa l'alcaldia." },
      { clau: "alcaldia_persona_anys", etiqueta: "Anys de la mateixa persona a l'alcaldia", unitat: "anys", font: "alcaldies", global: true, propi: true,
        descripcio: "Anys sencers que la persona que ocupa l'alcaldia hi és sense interrupció." },
      { clau: "alcaldia_forces", etiqueta: "Forces diferents a l'alcaldia des del 1979", unitat: "forces", font: "alcaldies", propi: true,
        descripcio: "Quantes forces polítiques diferents han ocupat l'alcaldia a l'historial." },
      { clau: "alcaldia_alternances", etiqueta: "Canvis de força a l'alcaldia des del 1979", unitat: "vegades", font: "alcaldies", global: true, propi: true,
        descripcio: "Cops que l'alcaldia ha passat d'una força a una altra. No és el mateix que `alternances`, que compta canvis de llista més votada: es pot guanyar i no governar." },
      { clau: "volatilitat_ultima", etiqueta: "Volatilitat electoral", unitat: "índex", font: "historic", global: true, propi: true,
        descripcio: "Índex de Pedersen entre les dues últimes eleccions amb càlcul fiable, sobre quotes d'escons: 0 és un ple calcat i 100, cap resta del repartiment anterior. L'any és el de la segona elecció del parell." },
      { clau: "volatilitat_mitjana", etiqueta: "Volatilitat electoral mitjana", unitat: "índex", font: "historic", global: true, propi: true,
        descripcio: "Mitjana de l'índex de Pedersen als trams fiables des del 1979. Els trams amb massa escons de llistes locals no hi compten." },
      { clau: "vot_perdut_pct", etiqueta: "Vot sense representació", unitat: "%", font: "resultats", propi: true,
        descripcio: "Part dels vots emesos que no va arribar a cap regidoria: llistes sense escó, més nuls, més blancs. Una fila per convocatòria. Només quan els vots per candidatura de la font quadren amb els que ella mateixa declara; als 178 municipis de llistes obertes no quadren mai." },
      { clau: "vot_sense_esco_pct", etiqueta: "Vot a llistes sense escó", unitat: "%", font: "resultats", propi: true,
        descripcio: "Part dels vots emesos que va anar a candidatures que no van treure cap regidor. Una fila per convocatòria." },
      { clau: "vot_perdut_2023_pct", etiqueta: "Vot sense representació el 2023", unitat: "%", font: "resultats", global: true, propi: true,
        descripcio: "El mateix indicador de la convocatòria del 2023, repetit al fitxer global perquè hi càpiga en una sola columna." },
      { clau: "vot_perdut_regidories", etiqueta: "Regidories que valdria el vot sense representació", unitat: "regidories", font: "resultats", global: true, propi: true,
        descripcio: "Quants escons del ple representaria el vot sense representació del 2023 si hagués tingut traducció. És la manera més entenedora de dir què val." },
      { clau: "despesa_programa", etiqueta: "Despesa del programa", unitat: "€/habitant", font: "liquidacioProgrames",
        descripcio: "Despesa liquidada d'un grup de programa de la classificació funcional, per habitant, l'últim exercici liquidat. Una fila per programa, amb el codi i el nom entre parèntesis. Un exercici sense liquidació no és un zero: la fila no hi és." },
      { clau: "despesa_programa_mandat", etiqueta: "Variació al mandat del programa", unitat: "%", font: "liquidacioProgrames", propi: true,
        descripcio: "Com ha canviat la despesa per habitant del programa des del primer exercici del mandat fins a l'últim liquidat. Una fila per programa. Euros corrents." },
    ],
  },
  {
    titol: "La seguretat",
    nota:
      "Fets penals coneguts, del Balanç de criminalitat del Ministeri de l'Interior. Només hi són els " +
      "municipis de més de 20.000 habitants: el fitxer diu el buit, no l'amaga. I res d'això no ho " +
      "decideix l'ajuntament: la seguretat és sobretot dels Mossos d'Esquadra.",
    camps: [
      { clau: "fets_penals", etiqueta: "Fets penals coneguts", unitat: "fets", font: "interiorBalanc", global: true,
        descripcio: "Total d'infraccions penals conegudes el darrer any sencer publicat. Fets coneguts, no comesos: una pujada pot ser més fets o més denúncies." },
      { clau: "fets_penals_any", etiqueta: "Any dels fets penals", unitat: "any", font: "interiorBalanc", global: true,
        descripcio: "L'any a què es refereixen les xifres de fets penals, repetit al fitxer global perquè hi càpiga." },
      { clau: "fets_penals_per_mil", etiqueta: "Fets penals per 1.000 habitants", unitat: "per 1.000 hab.", font: "interiorBalanc", global: true, propi: true,
        descripcio: "El total de fets coneguts dividit pel padró de l'any corresponent, per mil." },
      { clau: "fets_penals_canvi_mandat_pct", etiqueta: "Canvi de fets penals des del 2023", unitat: "%", font: "interiorBalanc", global: true, propi: true,
        descripcio: "Variació del total de fets coneguts entre el 2023 i el darrer any publicat. Buida quan el 2023 no és a la sèrie del municipi." },
      { clau: "fets_penals_posicio", etiqueta: "Posició en fets per 1.000 habitants", unitat: "posició", font: "interiorBalanc", global: true, propi: true,
        descripcio: "1 vol dir el municipi amb més fets per 1.000 habitants d'entre els que tenen dada. No es publica mai sense la columna de quants en tenen." },
      { clau: "fets_penals_municipis_amb_dada", etiqueta: "Municipis amb dada de fets penals", unitat: "municipis", font: "interiorBalanc", global: true, propi: true,
        descripcio: "El denominador de la posició: quants municipis catalans surten al balanç." },
    ],
  },
  {
    titol: "Transparència",
    nota: "Emplenament del portal de transparència, tal com el mesura l'AOC. Mesura si els apartats estan plens, no si el que hi ha és bo.",
    camps: [
      { clau: "transparencia_pct", etiqueta: "Emplenament del portal de transparència", unitat: "%", font: "transparencia", global: true,
        descripcio: "Percentatge dels apartats obligatoris que el portal té publicats." },
      { clau: "transparencia_apartats", etiqueta: "Apartats que li toquen", unitat: "apartats", font: "transparencia",
        descripcio: "Apartats exigibles a aquest ens." },
      { clau: "transparencia_publicats", etiqueta: "Apartats publicats", unitat: "apartats", font: "transparencia",
        descripcio: "Apartats que consten publicats." },
    ],
  },
  {
    titol: "Dones i homes",
    nota: "Sexe tal com el declara el conjunt de persones candidates. No en fem cap altra inferència.",
    camps: [
      { clau: "dones_ple_pct", etiqueta: "Dones al ple", unitat: "%", font: "candidats", global: true, propi: true,
        descripcio: "Percentatge de dones entre les persones elegides el 2023." },
      { clau: "dones_ple", etiqueta: "Dones elegides", unitat: "persones", font: "candidats",
        descripcio: "Dones entre les persones elegides el 2023." },
      { clau: "elegides_total", etiqueta: "Persones elegides", unitat: "persones", font: "candidats",
        descripcio: "Total de persones elegides el 2023." },
      { clau: "dones_llistes_pct", etiqueta: "Dones a les llistes", unitat: "%", font: "candidats", global: true, propi: true,
        descripcio: "Percentatge de dones entre totes les persones candidates del 2023." },
      { clau: "dones_llistes", etiqueta: "Dones candidates", unitat: "persones", font: "candidats",
        descripcio: "Dones entre les persones candidates del 2023." },
      { clau: "candidates_total", etiqueta: "Persones candidates", unitat: "persones", font: "candidats",
        descripcio: "Total de persones candidates del 2023, de totes les llistes." },
      { clau: "caps_llista_dones", etiqueta: "Caps de llista dones", unitat: "persones", font: "candidats", global: true,
        descripcio: "Dones que encapçalaven una candidatura el 2023." },
      { clau: "caps_llista", etiqueta: "Caps de llista", unitat: "persones", font: "candidats",
        descripcio: "Candidatures presentades, i per tant caps de llista, el 2023." },
    ],
  },
  {
    titol: "Què en sabem",
    nota: "Fins on arriba la nostra cobertura d'aquest municipi. Publicar el forat val tant com publicar la dada.",
    camps: [
      { clau: "actes_indexades", etiqueta: "Actes de ple indexades", unitat: "actes", font: "actes", global: true,
        descripcio: "Actes de sessions al feed obert de l'AOC des del juny del 2023. Indexades per a tots; llegides i buidades punt per punt només als municipis de més de 20.000 habitants, que és on J12 arriba." },
      { clau: "acta_ultima", etiqueta: "Última acta indexada", unitat: "data", font: "actes",
        descripcio: "Data de l'última acta que consta al feed." },
      { clau: "cobertura_pct", etiqueta: "Cobertura d'indicadors", unitat: "%", font: "ensLocals", global: true, propi: true,
        descripcio: "Quants dels indicadors del fitxer global tenim per a aquest municipi. Sota el 60 % vol dir que la fitxa va coixa i cal dir-ho." },
    ],
  },
  {
    titol: "Altres eleccions i el darrer escó",
    nota: "Com vota el municipi quan no tria el ple, per quants vots es va decidir l'última regidoria del 2023 i quina part dels veïns hi podia votar. Les tres xifres són context: cap no la decideix l'ajuntament.",
    cua: true,
    camps: [
      { clau: "participacio_parlament_2024", etiqueta: "Participació al Parlament 2024", unitat: "%", font: "altresEleccions", global: true, propi: true,
        descripcio: "Votants sobre cens a les eleccions al Parlament de Catalunya del 12 de maig del 2024, al municipi." },
      { clau: "participacio_generals_2023", etiqueta: "Participació a les generals 2023", unitat: "%", font: "altresEleccions", global: true, propi: true,
        descripcio: "Votants sobre cens a les eleccions al Congrés del 23 de juliol del 2023, al municipi." },
      { clau: "participacio_europees_2024", etiqueta: "Participació a les europees 2024", unitat: "%", font: "altresEleccions", global: true, propi: true,
        descripcio: "Votants sobre cens a les eleccions al Parlament Europeu del 9 de juny del 2024, al municipi." },
      { clau: "marge_ultim_esco_vots", etiqueta: "Vots que van decidir l'última regidoria", unitat: "vots", font: "resultats", global: true, propi: true,
        descripcio: "Els vots que li faltaven el 2023 a la llista —o, en llista oberta, a la persona— que tenia més a tocar l'última regidoria. És aritmètica sobre els resultats oficials amb tota la resta igual, no una predicció. Buit quan el recompte no reprodueix l'oficial o depèn d'un sorteig." },
      { clau: "veins_poden_votar_pct", etiqueta: "Veïns que podien votar a les municipals", unitat: "%", font: "censElectoral", global: true, propi: true,
        descripcio: "Cens electoral de les municipals del 2023 sobre els habitants del padró del 2023. Hi voten les persones de nacionalitat espanyola i de la UE inscrites; no hi voten els menors ni la resta de residents estrangers. Pot passar del 100 %: el padró és a 1 de gener i el cens es tanca uns mesos després." },
    ],
  },
  {
    titol: "Feina, renda i habitatge",
    nota: "El context econòmic del municipi i el que passa amb l'habitatge. Cap d'aquestes xifres no és bona ni dolenta per a l'ajuntament: l'atur i la renda depenen sobretot de fora del ple, i els pisos turístics els regulen alhora la Generalitat i l'ajuntament.",
    cua: true,
    camps: [
      { clau: "atur_registrat", etiqueta: "Atur registrat", unitat: "persones", font: "sepeAtur", global: true,
        descripcio: "Persones inscrites com a demandants d'ocupació a l'atur el darrer mes que publica el SEPE. Un mes amb menys de cinc el SEPE no el dona, i aquí queda buit, no a zero. Origen de les dades: SEPE." },
      { clau: "atur_registrat_mes", etiqueta: "Mes de l'atur registrat", unitat: "mes", font: "sepeAtur", global: true,
        descripcio: "El mes a què es refereix l'atur registrat (`AAAA-MM`). És la data d'actualització que l'avís legal del SEPE obliga a citar amb la xifra." },
      { clau: "taxa_atur_aproximada", etiqueta: "Taxa d'atur aproximada", unitat: "%", font: "sepeAtur", global: true, propi: true,
        descripcio: "Atur registrat sobre atur registrat més afiliats a la Seguretat Social per residència, el mateix mes. **No és la taxa d'atur de l'EPA**, que no es publica per municipi: és una aproximació, i qui la publiqui ho ha de dir." },
      { clau: "ist", etiqueta: "Índex socioeconòmic territorial", unitat: "índex Catalunya=100", font: "idescatSocioeconomia", global: true,
        descripcio: "L'IST de l'Idescat, que combina ocupació, estudis, renda i immigració: 100 és la mitjana de Catalunya. L'any és el del període que declara l'Idescat. Si el torneu a publicar, porteu-vos l'enllaç `idescat_socioeconomia` de la capçalera del JSON." },
      { clau: "irpf_base_declarant", etiqueta: "Base imposable de l'IRPF per declarant", unitat: "€", font: "idescatSocioeconomia", global: true,
        descripcio: "Base imposable general i de l'estalvi de l'IRPF per declarant, segons l'Idescat a partir de l'Agència Tributària. Compta qui declara, no tothom qui hi viu." },
      { clau: "hut", etiqueta: "Habitatges d'ús turístic", unitat: "habitatges", font: "registreTurisme", global: true,
        descripcio: "Habitatges d'ús turístic (HUT) en alta al Registre de Turisme de Catalunya el dia de la consulta. Compta els inscrits, no els que funcionen sense registre. L'any és el de la consulta." },
      { clau: "hut_per_100_hab", etiqueta: "Habitatges d'ús turístic per 100 habitants", unitat: "per 100 hab.", font: "registreTurisme", global: true, propi: true,
        descripcio: "Els HUT en alta al registre el dia de la consulta, per cada 100 habitants del padró. Als municipis sense la dada del registre, el recompte del 2024 de l'Observatori del Territori, amb el seu any i la seva font a la fila. Als pobles petits pocs pisos mouen molt la taxa." },
      { clau: "lloguer_canvi_mandat_pct", etiqueta: "Canvi del lloguer mitjà des del 2023", unitat: "%", font: "fiances", global: true, propi: true,
        descripcio: "Variació del preu mitjà del lloguer entre el 2023 i el darrer any publicat. Depèn del mercat de la zona més que de cap decisió municipal." },
      { clau: "pla_urbanistic_anys", etiqueta: "Antiguitat del pla urbanístic general", unitat: "anys", font: "observatoriTerritori", global: true,
        descripcio: "Anys que fa que es va aprovar el pla urbanístic general vigent, tal com ho calcula l'Observatori del Territori. Diu quan es va aprovar, no si el pla és bo." },
      { clau: "pla_urbanistic_figura", etiqueta: "Figura del pla urbanístic general", unitat: "", font: "observatoriTerritori",
        descripcio: "La sigla de la figura: unes normes subsidiàries (`NNSS`) són la figura d'abans de la Llei d'urbanisme del 2002; un `POUM`, la d'ara." },
      { clau: "una_sola_oferta_pct", etiqueta: "Licitacions amb una sola oferta", unitat: "%", font: "activitatAoc", global: true, propi: true,
        descripcio: "Part de les licitacions del mandat a què només es va presentar una empresa. Només amb cinc licitacions amb ofertes o més: un 100 % sobre dues és una anècdota. L'any és el darrer de la finestra." },
      { clau: "una_sola_oferta_licitacions", etiqueta: "Licitacions amb ofertes del mandat", unitat: "licitacions", font: "activitatAoc", global: true,
        descripcio: "El denominador del percentatge anterior: quantes licitacions amb ofertes hi ha a la finestra." },
    ],
  },
  {
    titol: "Accés a la informació",
    nota: "Les reclamacions que la Comissió de Garantia del Dret d'Accés a la Informació Pública (GAIP) ha resolt contra l'ajuntament. Una reclamació no és una sanció: és un veí que va demanar una informació i no la va tenir com volia. Zero és una dada.",
    cua: true,
    camps: [
      { clau: "gaip_reclamacions_mandat", etiqueta: "Reclamacions a la GAIP aquest mandat", unitat: "reclamacions", font: "gaipResolucions", global: true,
        descripcio: "Reclamacions contra l'ajuntament resoltes per la GAIP, presentades des del 17 de juny del 2023. Una ciutat rep moltes més sol·licituds que un poble: compareu-ho dins del grup." },
      { clau: "gaip_estimades_mandat", etiqueta: "Reclamacions estimades aquest mandat", unitat: "reclamacions", font: "gaipResolucions", global: true,
        descripcio: "De les d'aquest mandat, les que la GAIP va estimar del tot o en part: li va donar la raó, totalment o parcialment, a qui reclamava." },
      { clau: "gaip_incompliments", etiqueta: "Incompliments de resolucions de la GAIP", unitat: "resolucions", font: "gaipIncompliments", global: true,
        descripcio: "Resolucions de la GAIP que l'ajuntament no va complir després del requeriment, segons el registre d'incompliments que publica la GAIP. Són de tots els anys, no només d'aquest mandat." },
    ],
  },
];

const CAMPS: readonly Camp[] = BLOCS.flatMap((bloc) => bloc.camps);
const CAMP_PER_CLAU = new Map(CAMPS.map((camp) => [camp.clau, camp]));

/** Columnes d'identificació del fitxer global. No són indicadors: són el municipi. */
const IDENTITAT = [
  { clau: "municipi", descripcio: "Nom oficial del municipi, sense l'article invertit («Els Hostalets», no «Hostalets, Els»)." },
  { clau: "slug", descripcio: "Identificador que fem servir a les adreces: `quivoto.cat/observatori/m/<slug>/`." },
  { clau: "codi_ine", descripcio: "Codi INE de 5 xifres. És el codi electoral i el que fa servir tothom per creuar dades." },
  { clau: "codi_ens", descripcio: "Codi d'ens de 10 caràcters de la Generalitat i l'AOC. Les primeres 5 xifres són l'INE." },
  { clau: "comarca", descripcio: "Comarca." },
  { clau: "provincia", descripcio: "Província." },
] as const;

/**
 * Percentils dins del grup de comparació. Només d'un grapat de xifres: són les
 * que un mitjà voldrà ordenar, i ordenar-les contra tot Catalunya és el que fa
 * que un poble de 300 habitants surti a la mateixa taula que Barcelona.
 */
const PERCENTILS: readonly { clau: string; sobre: string; descripcio: string }[] = [
  { clau: "percentil_deute_habitant", sobre: "deute_habitant", descripcio: "Percentil del deute per habitant dins del grup de comparació. 100 és el més endeutat del grup." },
  { clau: "percentil_despesa_total", sobre: "despesa_total", descripcio: "Percentil de la despesa total per habitant dins del grup." },
  { clau: "percentil_transparencia", sobre: "transparencia_pct", descripcio: "Percentil d'emplenament del portal de transparència dins del grup." },
  { clau: "percentil_dones_ple", sobre: "dones_ple_pct", descripcio: "Percentil de dones al ple dins del grup." },
  { clau: "percentil_participacio_2023", sobre: "participacio_2023", descripcio: "Percentil de participació del 2023 dins del grup." },
];

const CAMPS_GLOBALS: readonly Camp[] = CAMPS.filter((camp) => camp.global);

/**
 * L'ordre de les columnes de `catalunya.csv`: la identitat, els indicadors de
 * la primera versió, els percentils i, al final, els dels blocs afegits
 * després (`Bloc.cua`). Un indicador nou s'hi afegeix sempre per la cua.
 */
const CLAUS_CUA = new Set(BLOCS.filter((bloc) => bloc.cua).flatMap((bloc) => bloc.camps.map((camp) => camp.clau)));
const GLOBALS_INICIALS: readonly Camp[] = CAMPS_GLOBALS.filter((camp) => !CLAUS_CUA.has(camp.clau));
const GLOBALS_CUA: readonly Camp[] = CAMPS_GLOBALS.filter((camp) => CLAUS_CUA.has(camp.clau));

/** Columnes de `catalunya.csv`, perquè qui cridi `renderDadesIndex` pugui dir-ne el nombre. */
export const CAMPS_CATALUNYA = IDENTITAT.length + CAMPS_GLOBALS.length + PERCENTILS.length;

// -------------------------------------------------------------------- files

type Valor = number | string | boolean;

type Fila = {
  clau: string;
  indicador: string;
  valor: Valor;
  unitat: string;
  any: number | null;
  font: string;
};

/**
 * El que ens cal de la fitxa. Es tria camp a camp i no amb `RadiografiaData`
 * sencer perquè la fitxa hi pot afegir coses que no són indicadors del municipi
 * i que no han d'anar a la descàrrega. Si hi apareix un bloc nou de dades, la
 * llista s'ha d'ampliar aquí a mà: és la contrapartida d'aquesta tria.
 */
type Fitxa = Pick<
  RadiografiaData,
  | "municipality" | "results" | "government" | "parity" | "mayors" | "finances"
  | "history" | "taxes" | "transparency" | "singleList" | "revenue" | "spending"
  | "services" | "councilChanges" | "participation" | "issues"
  | "residus" | "habitatge" | "preuAigua" | "rebutIbi" | "costGovern" | "continuitat" | "votPerdut"
> & {
  grup: { label: string; size: number } | null;
  /**
   * `null` quan no sabem res de l'AMB (la feina no ha desat cap municipi);
   * `member: false` quan sí que ho sabem i aquest no hi és. La diferència
   * importa: un «no» en un fitxer de dades és una afirmació.
   */
  amb: { member: boolean } | null;
  poblacio: PoblacioResum | null;
  riquesa: RiquesaResum | null;
  criminalitat: CriminalitatResum | null;
  despesaProgrames: ProgramesResum | null;
  /**
   * Les mètriques que es llegeixen amb els lectors de `contracte-metriques.ts`
   * —els mateixos del rànquing, el mapa i el comparador— tal com les desen els
   * jobs: «altresEleccions», «socioeconomia», «gaip», «establimentsTuristics»,
   * «marges», «urbanismeHabitatge», «censElectoral» i «contractacio». Van per
   * `kind` i sense tipus perquè els lectors ja llegeixen a la defensiva.
   */
  metriques: ReadonlyMap<string, unknown>;
};

/*
 * Tres `kind` es carreguen retallats i no sencers. Els documents de població i
 * de renda porten sèries de catorze i sis indicadors per municipi —3,4 MB per
 * `kind`— i el de programes, una sèrie per programa; d'aquí només en surt el
 * que publiquem, projectat amb `jsonb` a la mateixa consulta, com fa
 * `comarques.ts`. Els tipus són els d'aquesta projecció, no els de la fitxa.
 */

/** L'indicador de nacionalitat estrangera de J18, amb l'enllaç que l'Idescat obliga a mostrar. */
type PoblacioResum = {
  estrangera: { valor: number | null; darrerAny: number | null; enllac: { href: string } | null } | null;
  /** El primer enllaç del municipi que l'API de l'Idescat ha donat, per si l'indicador no en porta. */
  enllacIdescat: string | null;
  /** Els habitants del padró del 2023, el denominador dels veïns que podien votar a les municipals. */
  padro2023: number | null;
};

/** La renda neta per persona de J23 i la taula provincial de l'INE d'on surt, amb la seva data. */
type RiquesaResum = {
  valor: number | null;
  any: number | null;
  taules: { provincia: string; urlTaula: string; actualitzada: string | null }[];
};

/** El total i el rànquing de J29: el que publiquem, projectat del JSON amb `jsonb`. */
type CriminalitatResum = {
  fets: number | null;
  perMil: number | null;
  any: number | null;
  canviMandatPct: number | null;
  posicio: number | null;
  de: number | null;
};

/** Els programes de J15, cadascun amb només l'últim exercici i la variació al mandat. */
type ProgramesResum = {
  programes: {
    codi: string;
    nom: string;
    darrer: { any: number; liquidacio: boolean; perHabitant: number | null } | null;
    mandat: { fins: number; percentual: number | null } | null;
  }[];
};

/** Etiqueta d'una sèrie: l'indicador amb el detall entre parèntesis. */
const amb = (etiqueta: string, detall: string): string => `${etiqueta} (${detall})`;

function afegeix(
  files: Fila[],
  clau: string,
  valor: Valor | null | undefined,
  any: number | null,
  etiqueta?: string,
  /** La font de la fila quan no és la del camp: una xifra amb dues fonts possibles diu quina és. */
  font?: ClauFont,
): void {
  if (valor === null || valor === undefined) return;
  if (typeof valor === "number" && !Number.isFinite(valor)) return;
  if (typeof valor === "string" && valor.trim() === "") return;
  const camp = CAMP_PER_CLAU.get(clau);
  if (!camp) return;
  files.push({
    clau,
    indicador: etiqueta ?? camp.etiqueta,
    valor: typeof valor === "number" ? Number(valor.toFixed(4)) : valor,
    unitat: camp.unitat,
    any,
    font: FONTS[font ?? camp.font].id,
  });
}

/** Any electoral d'un identificador de convocatòria: `M20231` → 2023. */
const anyElectoral = (electionId: string): number => Number(electionId.slice(1, 5));

/**
 * Tots els indicadors d'un municipi, en l'ordre del catàleg. És la font única
 * del CSV llarg, del JSON del municipi i de la fila del fitxer global: els tres
 * fitxers no poden dir coses diferents perquè surten d'aquesta llista.
 */
function indicadorsDe(fitxa: Fitxa): Fila[] {
  const files: Fila[] = [];
  const m = fitxa.municipality;
  const g = fitxa.government;
  const mandat = 2023;

  // --- el municipi
  afegeix(files, "poblacio", m.population, m.populationYear);
  afegeix(files, "regidories", g?.totalSeats ?? m.councilSeats, mandat);
  // El camp arriba amb majúscula o sense segons per quina banda hagi entrat
  // («llistes tancades» és el valor per defecte de l'esquema i «Llistes obertes»
  // el que escriu J1). En un fitxer de dades això és una categoria trencada:
  // qui hi agrupi n'obtindria dos grups per a la mateixa cosa.
  afegeix(files, "sistema_electoral", m.electoralSystem.toLowerCase(), mandat);
  afegeix(files, "grup_comparacio", fitxa.grup?.label, null);
  afegeix(files, "grup_mida", fitxa.grup?.size, null);

  // --- qui governa
  afegeix(files, "alcaldia", m.mayorName, mandat);
  afegeix(files, "alcaldia_sigles", g?.mayorSigles, mandat);
  const alcaldiaActual = [...(fitxa.mayors?.history ?? [])]
    .filter((h) => h.term === "2023-2027" && h.tookOfficeOn)
    .sort((a, b) => (a.tookOfficeOn ?? "").localeCompare(b.tookOfficeOn ?? ""))
    .pop();
  afegeix(files, "alcaldia_presa_possessio", alcaldiaActual?.tookOfficeOn, mandat);
  afegeix(files, "alcaldia_canvi_mandat", Boolean(fitxa.mayors?.currentTermChange), mandat);
  afegeix(files, "alcaldies_persones", fitxa.mayors?.distinctPeople, null);
  afegeix(files, "llista_mes_votada", g?.winnerSigles, mandat);
  afegeix(files, "regidories_mes_votada", g?.winnerSeats, mandat);
  afegeix(files, "regidories_alcaldia", g?.mayorSeats, mandat);
  // `winnerGoverns` a null vol dir que no hem sabut lligar l'alcaldia amb cap
  // llista. Publicar-hi un «no» seria afirmar que hi va haver pacte sense saber-ho.
  afegeix(files, "governa_mes_votat", g?.winnerGoverns ?? null, mandat);
  afegeix(files, "majoria_absoluta", g?.winnerHasMajority, mandat);
  afegeix(files, "regidories_per_governar", g?.majority, mandat);
  afegeix(files, "partits_efectius", g?.effectiveParties, mandat);
  afegeix(files, "sense_oposicio", fitxa.singleList, mandat);
  afegeix(files, "substitucions_ple", fitxa.councilChanges?.substitutions, mandat);

  // --- les eleccions, una fila per any
  for (const punt of fitxa.history?.series ?? []) {
    afegeix(files, "guanyador", punt.winner?.sigles, punt.year);
    afegeix(files, "guanyador_regidories", punt.winner?.seats, punt.year);
    afegeix(files, "regidories_ple", punt.seats, punt.year);
    afegeix(files, "candidatures", punt.candidatures, punt.year);
    afegeix(files, "vots_valids", punt.totalVotes, punt.year);
  }
  afegeix(files, "alternances", fitxa.history?.alternances, null);
  afegeix(files, "eleccions_comptades", fitxa.history?.elections, null);

  // --- participació, una fila per convocatòria
  for (const p of fitxa.participation) {
    const any = anyElectoral(p.electionId);
    afegeix(files, "cens", p.censusSize, any);
    afegeix(files, "votants", p.voters, any);
    const participacio = p.censusSize && p.voters ? (100 * p.voters) / p.censusSize : null;
    afegeix(files, "participacio", participacio, any);
    afegeix(files, "vots_blancs", p.blankVotes, any);
    afegeix(files, "vots_nuls", p.nullVotes, any);
    if (any === 2023) afegeix(files, "participacio_2023", participacio, any);
  }

  // --- els comptes
  const comptes = fitxa.finances;
  if (comptes) {
    const per = new Map(comptes.indicators.map((i) => [i.key, i]));
    const claus: readonly [string, string][] = [
      ["estalvi_net", "estalvi-net"], ["estalvi_brut", "estalvi-brut"],
      ["deute_habitant", "deute-habitant"], ["deute_ingressos", "deute-ingressos"],
      ["saldo_no_financer", "saldo-no-financer"], ["carrega_financera", "carrega-financera"],
      ["execucio_inversions", "execucio-inversions"], ["pmp", "pmp"],
    ];
    for (const [clau, key] of claus) afegeix(files, clau, per.get(key)?.value ?? null, comptes.year);
    for (const punt of comptes.debtSeries) {
      if (punt.year >= 2015) afegeix(files, "deute_habitant_serie", punt.perHead, punt.year);
    }
  }

  // --- d'on surten els diners
  const ingressos: Record<string, string> = {
    IBI: "ingressos_ibi", Taxes: "ingressos_taxes", Plusvàlua: "ingressos_plusvalua",
    Vehicles: "ingressos_vehicles", "Activitats econòmiques": "ingressos_activitats",
    "Preus públics": "ingressos_preus_publics", Obres: "ingressos_obres",
  };
  for (const figura of fitxa.revenue?.figures ?? []) {
    afegeix(files, ingressos[figura.label] ?? "", figura.perHead, fitxa.revenue!.year);
  }

  // --- on van els diners
  const despeses: Record<string, string> = {
    "Serveis públics bàsics": "despesa_serveis_basics",
    "Educació, cultura i esport": "despesa_educacio_cultura_esport",
    "Administració general": "despesa_administracio",
    "Protecció i promoció social": "despesa_proteccio_social",
    "Deute públic": "despesa_deute",
    "Actuacions econòmiques": "despesa_actuacions_economiques",
  };
  if (fitxa.spending) {
    afegeix(files, "despesa_total", fitxa.spending.totalPerHead, fitxa.spending.year);
    for (const area of fitxa.spending.areas) {
      afegeix(files, despeses[area.label] ?? "", area.perHead, fitxa.spending.year);
    }
  }

  // --- què costa cada servei
  const serveis: Record<string, string> = {
    "Aigua potable": "servei_aigua", "Recollida d'escombraries": "servei_escombraries",
    "Tractament de residus": "servei_tractament_residus",
    "Neteja viària": "servei_neteja_viaria", Clavegueram: "servei_clavegueram",
    "Enllumenat públic": "servei_enllumenat", "Parcs i jardins": "servei_parcs",
    "Atenció social": "servei_atencio_social", Biblioteca: "servei_biblioteca",
    "Instal·lacions esportives": "servei_esports", Cementiri: "servei_cementiri",
  };
  for (const servei of fitxa.services?.services ?? []) {
    afegeix(files, serveis[servei.label] ?? "", servei.perHead, fitxa.services!.year);
    afegeix(files, "gestio_servei", gestio(servei.management), fitxa.services!.year,
      amb("Gestió del servei", servei.label));
  }

  // --- què es paga aquí
  const impostos = fitxa.taxes;
  if (impostos) {
    afegeix(files, "ibi_urba", impostos.taxes.ibi?.value, impostos.year);
    afegeix(files, "ivtm_12_16cv", impostos.taxes.ivtm?.value, impostos.year);
    afegeix(files, "iae_maxim", impostos.taxes.iae?.value, impostos.year);
    // La revisió cadastral ve com a any dins d'un camp de valor: aquí és la dada,
    // no la data de la dada, i per això no li posem `any`.
    afegeix(files, "revisio_cadastral", impostos.taxes.cadastre?.value, null);
  }

  // --- transparència
  afegeix(files, "transparencia_pct", fitxa.transparency?.pct, null);
  afegeix(files, "transparencia_apartats", fitxa.transparency?.items, null);
  afegeix(files, "transparencia_publicats", fitxa.transparency?.published, null);

  // --- dones i homes
  const paritat = fitxa.parity;
  if (paritat) {
    // Només quan la llista d'electes quadra amb les regidories del ple: a 213
    // municipis la font en dona menys, i el percentatge no és el del ple.
    afegeix(
      files,
      "dones_ple_pct",
      (paritat as { complet?: boolean }).complet === false ? null : paritat.womenElectedPct,
      mandat,
    );
    afegeix(files, "dones_ple", paritat.womenElected, mandat);
    afegeix(files, "elegides_total", paritat.elected, mandat);
    afegeix(files, "dones_llistes_pct", paritat.womenCandidatesPct, mandat);
    afegeix(files, "dones_llistes", paritat.womenCandidates, mandat);
    afegeix(files, "candidates_total", paritat.candidates, mandat);
    afegeix(files, "caps_llista_dones", paritat.womenHeads, mandat);
    afegeix(files, "caps_llista", paritat.heads, mandat);
  }

  // --- el municipi, segona part: el context que l'ajuntament no decideix
  afegeix(files, "poblacio_estrangera_pct", fitxa.poblacio?.estrangera?.valor, fitxa.poblacio?.estrangera?.darrerAny ?? null);
  if (fitxa.riquesa?.any != null) {
    afegeix(files, "renda_neta_persona", fitxa.riquesa.valor, fitxa.riquesa.any);
    if (fitxa.riquesa.valor != null) afegeix(files, "renda_any", fitxa.riquesa.any, null);
  }

  // --- la seguretat: fets coneguts, no comesos, i mai la posició sense el denominador
  const crim = fitxa.criminalitat;
  if (crim) {
    afegeix(files, "fets_penals", crim.fets, crim.any);
    if (crim.fets != null && crim.any != null) afegeix(files, "fets_penals_any", crim.any, null);
    afegeix(files, "fets_penals_per_mil", crim.perMil, crim.any);
    afegeix(files, "fets_penals_canvi_mandat_pct", crim.canviMandatPct, crim.any);
    if (crim.posicio != null && crim.de != null) {
      afegeix(files, "fets_penals_posicio", crim.posicio, crim.any);
      afegeix(files, "fets_penals_municipis_amb_dada", crim.de, crim.any);
    }
  }

  // --- què es paga aquí, segona part
  afegeix(files, "preu_aigua_subministrament", fitxa.preuAigua?.preu.subministrament, fitxa.preuAigua?.darrerAny ?? null);
  // El rebut mitjà només quan J19 el dona per publicable: si ha pujat perquè
  // el cadastre ha revalorat, no és una decisió del ple i publicar-lo sense
  // el context de la fitxa seria atribuir-l'hi.
  if (fitxa.rebutIbi?.publicable) afegeix(files, "rebut_ibi_mitja", fitxa.rebutIbi.rebutMitja, fitxa.rebutIbi.darrerAny);

  // --- on van els diners, segona part
  const govern = fitxa.costGovern?.darrer;
  // Una xifra sospitosa (per sobre del llindar de J14) la fitxa l'ensenya amb
  // l'advertiment al costat; un fitxer no pot, i s'estima més no dur-la.
  if (govern && !govern.parcial && !govern.sospitos) {
    afegeix(files, "cost_govern_habitant", govern.organs?.perHabitant, govern.any);
  }

  // --- com es governa
  afegeix(files, "residus_selectiva_pct", fitxa.residus?.taxaSelectiva, fitxa.residus?.darrerAny ?? null);
  afegeix(files, "residus_kg_habitant", fitxa.residus?.kgHabAny, fitxa.residus?.darrerAny ?? null);
  afegeix(files, "lloguer_mitja", fitxa.habitatge?.preu, fitxa.habitatge?.darrerAny ?? null);
  afegeix(files, "amb_membre", fitxa.amb?.member, null);

  const continuitat = fitxa.continuitat;
  if (continuitat) {
    afegeix(files, "alcaldia_forca_anys", continuitat.partit?.anys, null);
    afegeix(files, "alcaldia_forca_des_de", continuitat.partit?.desDeAny, null);
    afegeix(files, "alcaldia_persona_anys", continuitat.persona?.anys, null);
    afegeix(files, "alcaldia_forces", continuitat.forcesDiferents, null);
    afegeix(files, "alcaldia_alternances", continuitat.alternances, null);
    const ultima = continuitat.volatilitat.ultima;
    afegeix(files, "volatilitat_ultima", ultima?.index, ultima?.a ?? null);
    afegeix(files, "volatilitat_mitjana", continuitat.volatilitat.mitjana, null);
  }

  const votPerdut = fitxa.votPerdut;
  if (votPerdut) {
    for (const [electionId, eleccio] of Object.entries(votPerdut.eleccions)) {
      const any = anyElectoral(electionId);
      // `total` és nul quan la font no quadra i `senseEsco` també: publicar-hi
      // només els nuls i blancs faria semblar que el vot perdut és petit.
      afegeix(files, "vot_perdut_pct", eleccio.total?.pct, any);
      afegeix(files, "vot_sense_esco_pct", eleccio.senseEsco?.pct, any);
    }
    const darrera = votPerdut.darrera ? votPerdut.eleccions[votPerdut.darrera] : null;
    if (darrera && votPerdut.darrera && anyElectoral(votPerdut.darrera) === mandat) {
      afegeix(files, "vot_perdut_2023_pct", darrera.total?.pct, mandat);
      afegeix(files, "vot_perdut_regidories", votPerdut.regidorsEquivalents, mandat);
    }
  }

  for (const programa of fitxa.despesaProgrames?.programes ?? []) {
    const nom = `${programa.codi} ${programa.nom}`;
    // Un exercici sense liquidació no és un zero: el punt no es publica.
    if (programa.darrer?.liquidacio) {
      afegeix(files, "despesa_programa", programa.darrer.perHabitant, programa.darrer.any, amb("Despesa del programa", nom));
    }
    if (programa.mandat) {
      afegeix(files, "despesa_programa_mandat", programa.mandat.percentual, programa.mandat.fins,
        amb("Variació al mandat del programa", nom));
    }
  }

  // --- què en sabem
  afegeix(files, "actes_indexades", m.minutesCount, null);
  afegeix(files, "acta_ultima", m.minutesLastDate, null);

  // --- els blocs afegits després: tot surt dels lectors de `contracte-metriques.ts`
  const llegeix = (kind: string): unknown => fitxa.metriques.get(kind) ?? null;

  // altres eleccions i el darrer escó
  const altres = llegeix("altresEleccions");
  for (const [clau, id] of [
    ["participacio_parlament_2024", "A20241"], ["participacio_generals_2023", "G20231"], ["participacio_europees_2024", "E20241"],
  ] as const) {
    const p = participacioAltraEleccio(altres, id);
    afegeix(files, clau, p?.pct, p?.any ?? null);
  }
  afegeix(files, "marge_ultim_esco_vots", margeUltimEsco(llegeix("marges"))?.vots, mandat);
  afegeix(files, "veins_poden_votar_pct",
    veinsQuePodenVotar(censDeLesMunicipals(llegeix("censElectoral")), fitxa.poblacio?.padro2023 ?? null), mandat);

  // feina, renda i habitatge
  const socio = llegeix("socioeconomia");
  const atur = aturDarrerMes(socio);
  if (atur) {
    afegeix(files, "atur_registrat", atur.persones, atur.any);
    afegeix(files, "atur_registrat_mes", atur.mes, atur.any);
  }
  const taxa = taxaAturAproximada(socio);
  afegeix(files, "taxa_atur_aproximada", taxa?.pct, taxa?.any ?? null);
  const ist = indicadorSocioeconomic(socio, "ist");
  afegeix(files, "ist", ist?.valor, ist?.any ?? null);
  const irpf = indicadorSocioeconomic(socio, "irpfBase");
  afegeix(files, "irpf_base_declarant", irpf?.valor, irpf?.any ?? null);
  const urbanisme = llegeix("urbanismeHabitatge");
  const registre = llegeix("establimentsTuristics");
  const huts = hutRegistrats(registre);
  afegeix(files, "hut", huts?.hut, huts?.any ?? null);
  // El registre (J46) mana; sense, el recompte del 2024 de l'Observatori del
  // Territori, i la fila diu de quina font surt.
  const hutRatio = pisosTuristicsPer100(urbanisme, registre);
  afegeix(files, "hut_per_100_hab", hutRatio?.valor, hutRatio?.any ?? null, undefined,
    hutRatio?.font === "urbanisme" ? "observatoriTerritori" : undefined);
  const lloguer = lloguerMitja(fitxa.habitatge);
  const lloguerFins = lloguer?.variacio ? Number(lloguer.variacio.periode.slice(-4)) : null;
  afegeix(files, "lloguer_canvi_mandat_pct", lloguer?.variacio?.pct, lloguerFins);
  const pla = antiguitatDelPla(urbanisme);
  afegeix(files, "pla_urbanistic_anys", pla?.anys, pla?.any ?? null);
  if (pla) afegeix(files, "pla_urbanistic_figura", pla.sigla, pla.any);
  const oferta = unaSolaOferta(llegeix("contractacio"));
  const ofertaFins = oferta?.periode ? Number(oferta.periode.slice(-4)) : null;
  afegeix(files, "una_sola_oferta_pct", oferta?.pct, ofertaFins);
  afegeix(files, "una_sola_oferta_licitacions", oferta?.licitacions, ofertaFins);

  // accés a la informació: zero reclamacions és una dada i es publica
  const gaip = reclamacionsGaip(llegeix("gaip"));
  if (gaip) {
    afegeix(files, "gaip_reclamacions_mandat", gaip.reclamacions, null);
    afegeix(files, "gaip_estimades_mandat", gaip.estimades, null);
    afegeix(files, "gaip_incompliments", gaip.incompliments, null);
  }

  // --- vots i regidories de cada candidatura, a les tres últimes convocatòries.
  // És el detall que sosté l'hemicicle de la fitxa, i el format llarg l'aguanta
  // sense haver d'inventar una columna per sigla.
  for (const [electionId, eleccio] of Object.entries(fitxa.results)) {
    const any = anyElectoral(electionId);
    for (const candidatura of eleccio.candidatures) {
      files.push({
        clau: "vots_candidatura", indicador: amb("Vots", candidatura.sigles),
        valor: candidatura.votes, unitat: "vots", any, font: FONTS.resultats.id,
      });
      files.push({
        clau: "regidories_candidatura", indicador: amb("Regidories", candidatura.sigles),
        valor: candidatura.seats, unitat: "regidories", any, font: FONTS.resultats.id,
      });
    }
  }

  return files;
}

/** Traducció de la forma de gestió, que la font del Ministeri dona en castellà. */
function gestio(raw: string): string {
  const key = raw.toLowerCase();
  if (key.includes("no se presta")) return "no es presta";
  if (key.includes("directa")) return "gestió directa";
  if (key.includes("indirecta") || key.includes("contrat")) return "contractat";
  if (key.includes("consorcio") || key.includes("mancomun") || key.includes("comarca")) return "mancomunat";
  return raw;
}

// ---------------------------------------------------------------------- csv

/**
 * Decisió sobre el CSV, i és la que més s'ha de justificar.
 *
 * Qui obrirà aquests fitxers és un periodista local amb un Excel en català, i
 * en català el separador decimal és la coma. Si escrivíssim `1,5` amb comes
 * també entre columnes, el fitxer es trencaria a la primera xifra amb decimals.
 * Per això el separador de columnes és el **punt i coma**, que és el que espera
 * l'Excel configurat en català, i el decimal és la **coma**. Amb el BOM d'UTF-8
 * al davant, s'obre amb doble clic i amb els accents bé.
 *
 * Qui vulgui punt decimal i coma de separador —pandas, R, `csv` de Python— té
 * el JSON al costat, amb els números en cru i sense cap format. És l'única
 * manera de servir els dos públics sense enganyar-ne cap.
 */
const BOM = "﻿";
const SEP = ";";
const FI = "\r\n";

function cella(valor: Valor | null | undefined): string {
  if (valor === null || valor === undefined) return "";
  let text: string;
  if (typeof valor === "boolean") text = valor ? "sí" : "no";
  else if (typeof valor === "number") text = String(Number(valor.toFixed(4))).replace(".", ",");
  else text = valor;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csv(capcalera: readonly string[], files: readonly (readonly (Valor | null | undefined)[])[]): string {
  const linies = [capcalera.join(SEP), ...files.map((fila) => fila.map(cella).join(SEP))];
  return BOM + linies.join(FI) + FI;
}

/**
 * JSON amb una fila per línia. Amb sagnat de dos espais, els fitxers dels 947
 * ocupen el triple i cada regeneració fa un diff il·legible al repositori; en
 * una sola línia no es poden llegir. Una fila per línia és el punt mig: es pot
 * mirar amb `grep`, es pot versionar i pesa el que ha de pesar.
 */
function jsonPerLinies(capsalera: Record<string, unknown>, clauLlista: string, files: readonly unknown[]): string {
  const dalt = Object.entries(capsalera)
    .map(([clau, valor]) => `  ${JSON.stringify(clau)}: ${JSON.stringify(valor)}`)
    .join(",\n");
  const cos = files.map((fila) => `    ${JSON.stringify(fila)}`).join(",\n");
  return `{\n${dalt},\n  ${JSON.stringify(clauLlista)}: [\n${cos}\n  ]\n}\n`;
}

// ------------------------------------------------------------------ esquema

const CAPCALERA_MUNICIPI = ["municipi", "codi_ine", "indicador", "valor", "unitat", "any", "font"] as const;

function taulaFonts(): string {
  const files = Object.values(FONTS).map(
    (font) => `| \`${font.id}\` | ${font.titol} | ${font.portal} | ${font.llicencia} | [conjunt](${font.url}) |`,
  );
  return `| Identificador | Conjunt | Portal | Llicència | Enllaç |\n|---|---|---|---|---|\n${files.join("\n")}`;
}

function taulaCamps(camps: readonly Camp[]): string {
  const files = camps.map((camp) => {
    const font = FONTS[camp.font];
    const origen = camp.propi ? `càlcul de quivoto sobre \`${font.id}\`` : `\`${font.id}\``;
    const on = camp.global ? "municipi + Catalunya" : "municipi";
    return `| \`${camp.clau}\` | ${camp.etiqueta} | ${camp.unitat || "—"} | ${origen} | ${on} | ${camp.descripcio} |`;
  });
  return `| Camp | Indicador | Unitat | Font | Fitxers | Què vol dir |\n|---|---|---|---|---|---|\n${files.join("\n")}`;
}

function esquema(
  generatedAt: string,
  municipis: number,
  files: number,
  cobertura: ReadonlyMap<string, number>,
): string {
  // La cobertura de cada bloc es compta sobre els fitxers que acabem d'escriure,
  // no es teclegeja aquí: una xifra escrita a mà a la documentació és una xifra
  // que demà serà mentida.
  const blocs = BLOCS.map((bloc) => {
    const amb = cobertura.get(bloc.titol) ?? 0;
    const quants = `**${amb} dels ${municipis} municipis** tenen almenys un indicador d'aquest bloc.`;
    return `### ${bloc.titol}\n\n${bloc.nota}\n\n${quants}\n\n${taulaCamps(bloc.camps)}`;
  }).join("\n\n");
  const identitat = IDENTITAT.map((c) => `| \`${c.clau}\` | ${c.descripcio} |`).join("\n");
  const percentils = PERCENTILS.map(
    (p) => `| \`${p.clau}\` | ${p.descripcio} Es calcula sobre \`${p.sobre}\` amb la definició de rang mitjà. |`,
  ).join("\n");

  return `# Esquema de les dades de l'Observatori de quivoto

Generat el ${generatedAt}. ${municipis} municipis, ${files} fitxers.

Aquest document és el que fa que les dades siguin **fiables i no només
descarregables**: cada camp diu què vol dir, en quines unitats va, de quin any
és i de quin conjunt obert surt, amb l'identificador per anar-lo a comprovar.

**Això no és una API.** Són fitxers estàtics que es regeneren quan regenerem
l'Observatori. No prometem que les claus no canviïn mai; prometem que, si
canvien, aquest document ho dirà.

## Què hi ha

| Fitxer | Què és |
|---|---|
| \`catalunya.csv\` · \`.json\` | Tots els municipis amb els indicadors principals. **Una fila per municipi.** És el fitxer que fareu servir. |
| \`m/<slug>.csv\` · \`.json\` | Tot el que mostra la fitxa d'un municipi. **Una fila per indicador.** |
| \`ESQUEMA.md\` | Això. |

El \`<slug>\` és el mateix de l'adreça de la fitxa: \`quivoto.cat/observatori/m/barcelona/\`
→ \`m/barcelona.csv\`.

## Per què el fitxer per municipi és llarg i el global és ample

Cada municipi té dades diferents: no tots tenen liquidació de la Generalitat, ni
cost efectiu dels serveis, ni tipus impositius declarats. Sota cada bloc
d'indicadors hi ha quants municipis en tenen. Un fitxer ample per municipi seria
una taula plena de columnes buides i diferents a cada fitxer; en format llarg
—una fila per indicador— l'indicador que no tenim **no hi és**, i això és una
informació, no un forat.

El fitxer global, en canvi, ha de ser una graella per poder ordenar i filtrar:
allà una dada que falta és una cel·la buida. Les columnes noves s'hi afegeixen
sempre **al final**, darrere dels percentils: les que ja hi eren no es mouen
de lloc, i qui llegeix el fitxer per posició no ha de tocar res.

## El format dels CSV

- **Codificació UTF-8 amb BOM.** Perquè l'Excel en català obri els accents bé amb doble clic.
- **Separador de columnes: punt i coma (\`;\`).**
- **Separador decimal: coma (\`1234,5\`).** Sense separador de milers.
- **Fi de línia CRLF**, i els valors amb \`;\`, cometes o salts de línia van entre cometes dobles.

La raó és una sola: en català el separador decimal és la coma, i un CSV amb
comes a tot arreu es trenca a la primera xifra amb decimals. Amb punt i coma,
l'Excel en català l'obre bé sense tocar res.

**Si feu servir pandas, R o qualsevol altra cosa**, useu el JSON: hi ha els
mateixos valors amb punt decimal, sense format i sense text. O bé:

\`\`\`python
pandas.read_csv("catalunya.csv", sep=";", decimal=",", encoding="utf-8-sig")
\`\`\`

## Convencions de valor

| Cosa | Com va al CSV | Com va al JSON |
|---|---|---|
| Sí / no | \`sí\` / \`no\` | \`true\` / \`false\` |
| Dada que no tenim | cel·la buida (global) o fila absent (municipi) | \`null\` (global) o fila absent (municipi) |
| Dates | \`2024-10-02\` (ISO) | igual |
| Percentatges | el número sol, sense el símbol | igual |
| Euros | el número sol, sense el símbol | igual |

La columna \`any\` és **l'any a què es refereix la dada**, no el de la descàrrega.
Quan és buida, l'indicador no té any: o és una situació actual (l'alcaldia, les
actes indexades) o és un acumulat de tota la sèrie (les alternances des del 1979).

## Identificació del municipi

| Camp | Què és |
|---|---|
${identitat}

## Els indicadors

${blocs}

## Colors i composició dels plens

El JSON de cada municipi inclou \`plens\` per any. El color de la primera
llista acompanya els indicadors \`guanyador\` i \`guanyador_regidories\`.
La clau \`altres\` recull les regidories restants. Quan la llista i el total
coincideixen amb les dades de la Generalitat (\`ntc4-rnwr\`), el detall és
per candidatures. Per a la sèrie de l'AOC (\`3539f7e6\`) és per famílies
polítiques i les llistes locals s'agrupen. Ho indica la clau \`per\`.
Els colors són els de la paleta de quivoto o els publicats per la font.
El gris indica una llista sense un color identificat.

## Vots i regidories de cada candidatura

Al fitxer per municipi, a més dels indicadors de dalt, hi ha una fila per
candidatura i convocatòria de les tres últimes eleccions (2015, 2019 i 2023).
L'indicador porta les sigles entre parèntesis:

\`\`\`
Barcelona;08019;Vots (PSC-CP);7794;vots;2023;ntc4-rnwr
Barcelona;08019;Regidories (PSC-CP);11;regidories;2023;ntc4-rnwr
\`\`\`

Al JSON, aquestes files porten \`clau\` \`vots_candidatura\` i \`regidories_candidatura\`.
Les sigles són les del conjunt oficial i **canvien entre convocatòries**: la
mateixa força hi surt com a \`PSC-PSOE\`, \`PSC-PM\` i \`PSC-CP\` segons l'any. Si
voleu seguir una força a través del temps, no us fieu de les sigles.

## El que sabem que no quadra

El JSON de cada municipi porta un camp \`incidencies\` amb el que la nostra ingesta
ha detectat que no acaba de lligar en aquell municipi: un recompte d'escons que
no quadra amb la font, una alcaldia que no hem sabut aparellar amb cap llista, un
nom que apareix escrit de dues maneres. Cada entrada té \`tipus\`, \`gravetat\`
(\`alta\`, \`mitjana\` o \`baixa\`) i \`entitat\`.

Ho publiquem perquè un fitxer de dades que amaga el que ja sabem que no quadra
val menys que un que ho diu. Si el municipi que mireu en té una de gravetat alta,
mireu-vos la xifra amb lupa abans de publicar-la.

## Els enllaços que la llicència obliga a mostrar

Dues fonts no són CC i demanen alguna cosa més que citar-les. L'Idescat obliga a
presentar cada xifra **amb l'enllaç que la seva API ha donat**, tal com l'ha
donat; l'INE obliga a citar la font amb una fórmula literal **i la data
d'actualització de la taula**. Al fitxer per municipi no hi cap una columna
més, i per això van a la capçalera del JSON:

\`\`\`json
"enllacos": {
  "idescat": "l'enllaç del municipi que ha donat l'API de l'Idescat, tal com l'ha donat",
  "idescat_ibi": "la pàgina de l'Idescat del rebut d'IBI d'aquest municipi",
  "ine": "la taula provincial de l'ADRH d'on surt la renda",
  "idescat_socioeconomia": "l'enllaç que l'API de l'Idescat ha donat per a l'IST i la base de l'IRPF"
},
"ine": { "citacio": "Elaboración propia con datos extraídos del sitio web del INE: www.ine.es", "actualitzat": "la data d'actualització de la taula, ISO" }
\`\`\`

Els enllaços van **tal com els han donat les fonts**: no en construïm cap.
Si torneu a publicar \`poblacio_estrangera_pct\`, \`rebut_ibi_mitja\`,
\`renda_neta_persona\`, \`ist\` o \`irpf_base_declarant\`, porteu-vos l'enllaç i la
citació amb la xifra. Els camps són \`null\` als municipis sense la dada.

L'atur registrat és del SEPE, que demana citar «Origen de los datos: SEPE» i
la data de l'última actualització: és la columna \`atur_registrat_mes\`, que
va sempre amb la xifra.

## Comparar sense fer trampa

Comparar un municipi amb la mediana de tot Catalunya barreja Barcelona amb un
poble de tres-cents habitants, i el resultat no vol dir res. Per això el fitxer
global porta \`grup_comparacio\` i \`grup_mida\`: el conjunt de municipis de la
mateixa mida amb qui és honest comparar-lo. El criteri és el **tram de població
de la LOREG (art. 179)**, que és la classificació oficial que decideix quants
regidors té cada ple; els trams amb menys de 12 municipis s'ajunten amb el veí,
perquè un percentil sobre quatre municipis és soroll.

Els percentils que donem ja van calculats dins del grup:

| Camp | Què és |
|---|---|
${percentils}

**Si en feu un rànquing, feu-lo dins del grup** i digueu quants municipis hi ha
amb dada. És l'única manera que la xifra vulgui dir alguna cosa.

## D'on surt cada cosa

${taulaFonts()}

Els conjunts de l'AOC que fem servir són tots CC0, comprovat amb crides al
portal. Al catàleg de l'AOC hi ha **conjunts duplicats amb el mateix títol i
llicències diferents** (\`cc-nc\`, \`cc-by\`, «no especificada»): per això a la
columna de font hi va l'identificador del recurs i no el nom, que no és unívoc.

Els conjunts de la Generalitat es publiquen sota les condicions d'ús del portal
de transparència, que permeten la reutilització citant-ne l'origen i sense
alterar el sentit de la informació (Llei 37/2007 i Llei 19/2014). El full de
l'ACA va amb la llicència oberta de gencat.cat, que demana el mateix.

L'Idescat i l'INE no són CC i demanen una cosa més cadascun: l'enllaç que dona
l'API, i la citació literal amb la data de la taula. Tots dos van a la capçalera
del JSON de cada municipi, a la secció de dalt.

## Llicència i com citar-nos

Les dades derivades —tot el que porta «càlcul de quivoto» a la columna de font—
es publiquen sota **Creative Commons BY 4.0**. Les dades d'origen mantenen la
seva llicència, que és la de la taula de dalt.

> quivoto, *Observatori municipal*, ${generatedAt}. https://quivoto.cat/observatori/dades/

## El que no hi trobareu, i per què

- **Cap dada personal** més enllà de càrrecs electes: nom, càrrec i candidatura.
  Ni correus, ni adreces, ni telèfons, encara que la font els publiqui.
- **Canvis de grup al ple.** Les fonts escriuen les mateixes sigles de maneres
  diferents i qualsevol xifra que en donéssim seria una acusació sense fonament.
- **El que cobra cada electe.** Ni les retribucions que publica cada seu
  electrònica, ni les de l'inventari del Ministeri, ni els sous de les
  diputacions, ni qui acumula un càrrec en un altre ens: són dades d'una
  persona amb nom i cognoms, cada ajuntament les publica amb un esquema
  diferent i fora de la fitxa —sense el context de la dedicació— es
  converteixen en una llista de sous. El que sí que hi ha és el cost del
  govern en conjunt (\`cost_govern_habitant\`).
- **Els càrrecs i els retrats** de la seu electrònica de cada ajuntament, el
  cartipàs, els organismes dependents i les ordenances. Són llistes amb noms i
  amb esquemes que canvien a cada seu, i no hi ha cap manera de comparar-les.
- **Les mocions** dels plens i **els contractes** de la Plataforma de serveis
  de contractació pública, un per un. Es llegeixen a la fitxa amb el context
  de cada sessió i cada expedient; sense ell, una xifra sola diu més del que
  sabem. De la contractació només hi ha la part de licitacions amb una sola
  oferta, i només on n'hi ha cinc o més.
- **Cap dada que no puguem dir d'on surt.**
`;
}

// ------------------------------------------------------------------ càrrega

/**
 * Els `kind` que es carreguen sencers. La resta no entren a la descàrrega, tret
 * dels tres que es carreguen retallats (`poblacio`, `riquesa`,
 * `despesaProgrames`) i que tenen la seva consulta més avall.
 */
const KINDS = [
  "results", "government", "parity", "mayors", "finances", "electoralHistory",
  "taxes", "transparency", "singleList", "revenue", "spending", "services", "councilChanges",
  "residus", "habitatge", "preuAigua", "rebutIbi", "costGovern", "amb", "continuitat", "votPerdut",
  // Les que llegeixen els lectors comuns (`Fitxa.metriques`). Són documents
  // petits —els mateixos que ja carreguen el rànquing i el comparador— i
  // d'aquí en surten una xifra o dues de cadascun.
  "altresEleccions", "socioeconomia", "gaip", "establimentsTuristics", "marges",
  "urbanismeHabitatge", "censElectoral", "contractacio",
] as const;

/**
 * Carrega els 947 amb poques consultes en comptes de 2.841: `loadRadiografia`
 * en fa tres per municipi, que per a una fitxa està bé i per a la descàrrega
 * sencera no.
 *
 * Les mètriques es demanen **una consulta per `kind`**. Portar-se tota la taula
 * d'un cop rebenta el WASM de PGlite amb un «memory access out of bounds»: hi ha
 * `kind` que desen llistes senceres —ordenances, contractes— i el resultat no hi
 * cap. Aquí, a més, només demanem els que publiquem, i els tres més grossos
 * arriben ja retallats des de la consulta.
 */
async function carregaFitxes(db: Db): Promise<Fitxa[]> {
  const municipis = await db.select().from(municipalities).orderBy(asc(municipalities.name));
  const participacio = await db
    .select()
    .from(electionParticipation)
    .orderBy(asc(electionParticipation.electionId));

  // Les incidències obertes: la fitxa les ensenya i la descàrrega també les ha
  // de dur. Un fitxer de dades que amaga el que sabem que no quadra val menys
  // que un que ho diu. El `detail` no surt: és el bolcat intern de la ingesta i
  // hi pot haver-hi qualsevol cosa, incloent-hi noms de persones.
  const incidencies = await db
    .select({
      municipalityId: dataIssues.municipalityId, kind: dataIssues.kind,
      severity: dataIssues.severity, entity: dataIssues.entity,
    })
    .from(dataIssues)
    .where(eq(dataIssues.resolved, false));
  const incidenciesPer = new Map<number, Fitxa["issues"]>();
  for (const fila of incidencies) {
    if (fila.municipalityId === null) continue;
    const llista = incidenciesPer.get(fila.municipalityId);
    const entrada = { kind: fila.kind, severity: fila.severity, entity: fila.entity, detail: null };
    if (llista) llista.push(entrada);
    else incidenciesPer.set(fila.municipalityId, [entrada]);
  }

  const perMunicipi = new Map<number, Map<string, unknown>>();
  for (const kind of KINDS) {
    const files = await db
      .select({ municipalityId: municipalityMetrics.municipalityId, data: municipalityMetrics.data })
      .from(municipalityMetrics)
      .where(eq(municipalityMetrics.kind, kind));
    for (const fila of files) {
      let mapa = perMunicipi.get(fila.municipalityId);
      if (!mapa) perMunicipi.set(fila.municipalityId, (mapa = new Map()));
      mapa.set(kind, fila.data);
    }
  }
  const participacioPer = new Map<number, typeof participacio>();
  for (const fila of participacio) {
    const llista = participacioPer.get(fila.municipalityId);
    if (llista) llista.push(fila);
    else participacioPer.set(fila.municipalityId, [fila]);
  }

  // Si J17 no ha desat cap municipi, no sabem qui és de l'AMB i no ho diem;
  // si n'ha desat, els que no hi són no hi són, i això sí que és una dada.
  const hiHaAmb = [...perMunicipi.values()].some((mapa) => mapa.has("amb"));

  const data = municipalityMetrics.data;
  const poblacioPer = new Map<number, PoblacioResum>();
  for (const fila of await db
    .select({
      municipalityId: municipalityMetrics.municipalityId,
      estrangera: sql<PoblacioResum["estrangera"]>`jsonb_path_query_first(${data}, '$.indicadors[*] ? (@.clau == "pctNacionalitatEstrangera")')`,
      enllacIdescat: sql<string | null>`${data}->'font'->'enllacosMunicipi'->0->>'href'`,
      // El padró del 2023, i res més de la sèrie: és el que fa servir
      // `padroDeLAny()` al rànquing, projectat aquí perquè la mètrica sencera
      // no cap a la memòria del motor.
      padro2023: sql<string | null>`jsonb_path_query_first(${data}, '$.indicadors[*] ? (@.clau == "padroHabitants").serie[*] ? (@.any == 2023).valor')#>>'{}'`,
    })
    .from(municipalityMetrics)
    .where(eq(municipalityMetrics.kind, "poblacio"))) {
    poblacioPer.set(fila.municipalityId, {
      estrangera: fila.estrangera ?? null, enllacIdescat: fila.enllacIdescat, padro2023: numero(fila.padro2023),
    });
  }

  const riquesaPer = new Map<number, RiquesaResum>();
  for (const fila of await db
    .select({
      municipalityId: municipalityMetrics.municipalityId,
      valor: sql<string | null>`(jsonb_path_query_first(${data}, '$.indicadors[*] ? (@.clau == "rendaNetaPersona")'))->>'valor'`,
      any: sql<string | null>`${data}->>'any'`,
      taules: sql<RiquesaResum["taules"] | null>`${data}->'font'->'ine'->'taules'`,
    })
    .from(municipalityMetrics)
    .where(eq(municipalityMetrics.kind, "riquesa"))) {
    riquesaPer.set(fila.municipalityId, { valor: numero(fila.valor), any: numero(fila.any), taules: fila.taules ?? [] });
  }

  const criminalitatPer = new Map<number, CriminalitatResum>();
  for (const fila of await db
    .select({
      municipalityId: municipalityMetrics.municipalityId,
      any: sql<string | null>`${data}->>'darrerAny'`,
      // La sèrie del total va ordenada per any i l'últim element és el darrerAny.
      fets: sql<string | null>`${data}->'total'->'serie'->-1->>'fets'`,
      perMil: sql<string | null>`${data}->'total'->'perMil'->-1->>'valor'`,
      canviMandatPct: sql<string | null>`${data}->'total'->'canviMandat'->>'pct'`,
      posicio: sql<string | null>`${data}->'ranquing'->>'posicio'`,
      de: sql<string | null>`${data}->'ranquing'->>'de'`,
    })
    .from(municipalityMetrics)
    .where(eq(municipalityMetrics.kind, "criminalitat"))) {
    criminalitatPer.set(fila.municipalityId, {
      fets: numero(fila.fets), perMil: numero(fila.perMil), any: numero(fila.any),
      canviMandatPct: numero(fila.canviMandatPct), posicio: numero(fila.posicio), de: numero(fila.de),
    });
  }

  const programesPer = new Map<number, ProgramesResum>();
  for (const fila of await db
    .select({
      municipalityId: municipalityMetrics.municipalityId,
      programes: sql<ProgramesResum["programes"] | null>`(SELECT jsonb_agg(jsonb_build_object(
        'codi', p->>'codi', 'nom', p->>'nom', 'darrer', p->'darrer', 'mandat', p->'mandat'))
        FROM jsonb_array_elements(${data}->'programes') AS p)`,
    })
    .from(municipalityMetrics)
    .where(eq(municipalityMetrics.kind, "despesaProgrames"))) {
    programesPer.set(fila.municipalityId, { programes: fila.programes ?? [] });
  }

  const grups = buildPeerGroups(municipis.map((m) => ({ id: m.id, population: m.population })));

  return municipis.map((municipality): Fitxa => {
    const own = perMunicipi.get(municipality.id);
    const get = <K extends keyof RadiografiaData>(kind: string): RadiografiaData[K] =>
      (own?.get(kind) ?? null) as RadiografiaData[K];
    const grup = grups.get(municipality.id);
    return {
      municipality,
      results: (own?.get("results") ?? {}) as RadiografiaData["results"],
      government: get<"government">("government"),
      parity: get<"parity">("parity"),
      mayors: get<"mayors">("mayors"),
      finances: get<"finances">("finances"),
      history: get<"history">("electoralHistory"),
      taxes: get<"taxes">("taxes"),
      transparency: get<"transparency">("transparency"),
      singleList: own?.has("singleList") ?? false,
      revenue: get<"revenue">("revenue"),
      spending: get<"spending">("spending"),
      services: get<"services">("services"),
      councilChanges: get<"councilChanges">("councilChanges"),
      residus: get<"residus">("residus"),
      habitatge: get<"habitatge">("habitatge"),
      preuAigua: get<"preuAigua">("preuAigua"),
      rebutIbi: get<"rebutIbi">("rebutIbi"),
      costGovern: get<"costGovern">("costGovern"),
      continuitat: get<"continuitat">("continuitat"),
      votPerdut: get<"votPerdut">("votPerdut"),
      amb: get<"amb">("amb") ?? (hiHaAmb ? { member: false } : null),
      poblacio: poblacioPer.get(municipality.id) ?? null,
      riquesa: riquesaPer.get(municipality.id) ?? null,
      criminalitat: criminalitatPer.get(municipality.id) ?? null,
      despesaProgrames: programesPer.get(municipality.id) ?? null,
      metriques: own ?? new Map(),
      participation: participacioPer.get(municipality.id) ?? [],
      issues: incidenciesPer.get(municipality.id) ?? [],
      grup: grup ? { label: grup.label, size: grup.size } : null,
    };
  });
}

/** Els `->>` tornen text als dos motors; el número surt d'aquí o no surt. */
function numero(text: string | null): number | null {
  if (text === null) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/**
 * Els enllaços i la citació que dues llicències obliguen a mostrar al costat de
 * la xifra. Van a la capçalera del JSON del municipi: el CSV llarg té set
 * columnes i no en guanya cap per això.
 */
function obligacions(fitxa: Fitxa): {
  enllacos: { idescat: string | null; idescat_ibi: string | null; ine: string | null; idescat_socioeconomia: string | null };
  ine: { citacio: string; actualitzat: string | null } | null;
} {
  const poblacio = fitxa.poblacio;
  const idescat = poblacio?.estrangera?.enllac?.href ?? poblacio?.enllacIdescat ?? null;
  // La taula de l'INE és provincial: la del municipi és la que comença pels
  // dos dígits de província del seu codi INE.
  const taula = fitxa.riquesa?.taules.find((t) => t.provincia === fitxa.municipality.ine5.slice(0, 2)) ?? null;
  const ambRenda = fitxa.riquesa?.valor != null;
  // L'IST i la base de l'IRPF (J44) porten cadascun l'enllaç que l'API de
  // l'Idescat va donar per al municipi; el primer que n'hi hagi, tal com ve.
  const socio = fitxa.metriques.get("socioeconomia");
  const enllacSocio = ["ist", "irpfBase"]
    .map((clau) => indicadorSocioeconomic(socio, clau))
    .find((i) => i?.enllac)?.enllac ?? null;
  return {
    enllacos: {
      idescat,
      idescat_ibi: fitxa.rebutIbi?.publicable ? fitxa.rebutIbi.font.url : null,
      ine: ambRenda ? (taula?.urlTaula ?? FONTS.ineAdrh.url) : null,
      idescat_socioeconomia: enllacSocio,
    },
    ine: ambRenda
      ? { citacio: "Elaboración propia con datos extraídos del sitio web del INE: www.ine.es", actualitzat: taula?.actualitzada ?? null }
      : null,
  };
}

// ---------------------------------------------------------------- descàrrega

/**
 * Escriu tots els fitxers de descàrrega a `outDir` i en retorna el compte.
 * `outDir` és el directori de la secció (`web/public/observatori/dades/`);
 * els fitxers per municipi van a `<outDir>/m/`.
 */
/**
 * Els fitxers de descàrrega, i **quants municipis i quants camps hi ha a dins**.
 *
 * Els dos números tornen d'aquí i no els compta qui crida perquè els fitxers
 * sempre porten els municipis sencers de la base de dades, publiqui's una fitxa
 * o les 947. Quan la pàgina de `/dades/` els comptava pel seu compte deia «6
 * municipis · 0 camps» al costat d'un CSV de 947 files i 53 columnes.
 */
export async function writeDownloads(
  db: Db,
  outDir: string,
): Promise<{ files: number; bytes: number; municipis: number; camps: number }> {
  const arrel = outDir.endsWith("/") ? outDir : `${outDir}/`;
  const generatedAt = new Date().toISOString().slice(0, 10);
  const fitxes = await carregaFitxes(db);

  await mkdir(`${arrel}m`, { recursive: true });

  let files = 0;
  let bytes = 0;
  const desa = async (ruta: string, contingut: string): Promise<void> => {
    await writeFile(ruta, contingut, "utf8");
    files += 1;
    bytes += Buffer.byteLength(contingut, "utf8");
  };

  // Els indicadors es calculen un sol cop: serveixen el fitxer del municipi i
  // la fila del global, i així els dos no poden dir coses diferents.
  const totes = fitxes.map((fitxa) => ({ fitxa, files: indicadorsDe(fitxa) }));

  // Percentils dins del grup de comparació: cal recollir abans tots els valors
  // del grup, i per això va en una passada a part.
  const valorsPerGrup = new Map<string, Map<string, number[]>>();
  for (const { fitxa, files: indicadors } of totes) {
    const clauGrup = fitxa.grup?.label ?? "";
    let delGrup = valorsPerGrup.get(clauGrup);
    if (!delGrup) valorsPerGrup.set(clauGrup, (delGrup = new Map()));
    for (const percentil of PERCENTILS) {
      const fila = indicadors.find((f) => f.clau === percentil.sobre);
      if (typeof fila?.valor !== "number") continue;
      const llista = delGrup.get(percentil.sobre);
      if (llista) llista.push(fila.valor);
      else delGrup.set(percentil.sobre, [fila.valor]);
    }
  }

  const globals: Record<string, unknown>[] = [];
  const coberturaBloc = new Map<string, number>();

  for (const { fitxa, files: indicadors } of totes) {
    const m = fitxa.municipality;

    // Cobertura: dels indicadors que surten al fitxer global, quants en tenim.
    const presents = new Set(indicadors.map((f) => f.clau));
    const cobertura = Math.round((100 * CAMPS_GLOBALS.filter((c) => presents.has(c.clau)).length) / CAMPS_GLOBALS.length);
    afegeix(indicadors, "cobertura_pct", cobertura, null);
    for (const bloc of BLOCS) {
      if (bloc.camps.some((camp) => presents.has(camp.clau))) {
        coberturaBloc.set(bloc.titol, (coberturaBloc.get(bloc.titol) ?? 0) + 1);
      }
    }

    // --- fitxer llarg del municipi
    await desa(
      `${arrel}m/${m.slug}.csv`,
      csv(CAPCALERA_MUNICIPI, indicadors.map((f) => [m.name, m.ine5, f.indicador, f.valor, f.unitat, f.any, f.font])),
    );
    await desa(
      `${arrel}m/${m.slug}.json`,
      jsonPerLinies(
        {
          municipi: {
            nom: m.name, slug: m.slug, codi_ine: m.ine5, codi_ens: m.codiEns,
            comarca: m.comarca, provincia: m.provincia,
          },
          generat: generatedAt,
          llicencia: "CC BY 4.0",
          esquema: "https://quivoto.cat/observatori/dades/ESQUEMA.md",
          fitxa: `https://quivoto.cat/observatori/m/${m.slug}/`,
          ...obligacions(fitxa),
          plens: Object.fromEntries((fitxa.history?.series ?? []).flatMap(punt => {
            const ple = pleHistoric(punt, fitxa.results[`M${punt.year}1`]);
            return ple ? [[punt.year, ple]] : [];
          })),
          incidencies: fitxa.issues.map((i) => ({ tipus: i.kind, gravetat: i.severity, entitat: i.entity })),
        },
        "indicadors",
        indicadors.map((f) => ({
          clau: f.clau, indicador: f.indicador, valor: f.valor,
          unitat: f.unitat, any: f.any, font: f.font,
        })),
      ),
    );

    // --- fila del fitxer global
    const per = new Map(indicadors.filter((f) => f.clau !== "deute_habitant_serie").map((f) => [f.clau, f.valor]));
    const fila: Record<string, unknown> = {
      municipi: m.name, slug: m.slug, codi_ine: m.ine5, codi_ens: m.codiEns,
      comarca: m.comarca, provincia: m.provincia,
    };
    for (const camp of CAMPS_GLOBALS) fila[camp.clau] = per.get(camp.clau) ?? null;
    for (const percentil of PERCENTILS) {
      const valor = per.get(percentil.sobre);
      const llista = valorsPerGrup.get(fitxa.grup?.label ?? "")?.get(percentil.sobre) ?? [];
      fila[percentil.clau] = typeof valor === "number" ? percentileOf(valor, llista) : null;
    }
    globals.push(fila);
  }

  const columnes = [
    ...IDENTITAT.map((c) => c.clau),
    ...GLOBALS_INICIALS.map((c) => c.clau),
    ...PERCENTILS.map((p) => p.clau),
    ...GLOBALS_CUA.map((c) => c.clau),
  ];
  await desa(
    `${arrel}catalunya.csv`,
    csv(columnes, globals.map((fila) => columnes.map((clau) => fila[clau] as Valor | null))),
  );
  await desa(
    `${arrel}catalunya.json`,
    jsonPerLinies(
      {
        generat: generatedAt,
        municipis: globals.length,
        llicencia: "CC BY 4.0",
        esquema: "https://quivoto.cat/observatori/dades/ESQUEMA.md",
      },
      "dades",
      globals,
    ),
  );

  // L'esquema es genera l'últim perquè hi consti el compte de fitxers real,
  // ell inclòs.
  await desa(`${arrel}ESQUEMA.md`, esquema(generatedAt, globals.length, files + 1, coberturaBloc));

  const dependencies: Partial<Record<string, readonly SourceKey[]>> = {
    deute_habitant: ["deute", "padroAoc"],
    deute_habitant_serie: ["deute", "padroAoc"],
    fets_penals_per_mil: ["interiorBalanc", "padroAoc"],
    cost_govern_habitant: ["liquidacioEconomica", "padroAoc"],
    despesa_programa: ["liquidacioProgrames", "padroAoc"],
    taxa_atur_aproximada: ["sepeAtur", "idescatSocioeconomia"],
    hut_per_100_hab: ["registreTurisme", "observatoriTerritori"],
    veins_poden_votar_pct: ["censElectoral", "idescatSeries"],
    gaip_incompliments: ["gaipIncompliments"],
  };
  const campsPublics: PublishedField[] = CAMPS.map((camp) => ({
    clau: camp.clau, etiqueta: camp.etiqueta, unitat: camp.unitat,
    sourceIds: dependencies[camp.clau] ?? [camp.font],
    derivat: camp.propi === true, descripcio: camp.descripcio,
    abast: camp.global ? "municipi_i_catalunya" : "municipi",
  }));
  await writeSourceCatalogue(arrel, generatedAt, campsPublics);

  return { files, bytes, municipis: globals.length, camps: columnes.length };
}

// -------------------------------------------------------------------- pàgina

const escapa = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * La pàgina de `/observatori/dades/`. Explica què hi ha, com es fa servir, amb
 * quina llicència i com citar-nos, i res més: no volem que sembli un portal de
 * dades obertes, perquè no ho és.
 */
/**
 * El que és propi d'aquesta pàgina, i res més.
 *
 * Aquí hi havia una còpia sencera dels tokens, de la tipografia i de la
 * capçalera, escrita a mà abans que existís la capçalera compartida. Havia
 * envellit: quan la capçalera va guanyar el menú i el cercador, aquesta pàgina
 * es va quedar amb la versió d'abans —sense embolcallar i sense cap media
 * query— i era **l'única de tot el web on la capçalera desbordava**: 228 px de
 * més a 320. Ara fa servir el full compartit, com la resta.
 */
const DADES_CSS = `${RADIOGRAFIA_CSS}
.baixades{list-style:none;padding:0;margin:var(--e3) 0 0;display:grid;gap:var(--e2)}
.baixades a{display:block;background:var(--paper-2);border:2.5px solid var(--ink);border-radius:var(--r-m);box-shadow:var(--ombra);
  padding:var(--e3);text-decoration:none;transition:transform .12s ease,box-shadow .12s ease}
.baixades a:hover{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--ink)}
.baixades b{font-family:var(--display);font-weight:900;font-size:1.35rem;letter-spacing:-.02em;display:block;margin-bottom:4px}
.baixades span{color:var(--ink-suau);font-size:.95rem}
/* Els fitxers de cada baixada («CSV», «JSON», «fonts.json»…) són enllaços i
   van com tota la navegació, subratllats («.navega», a estil.ts): abans eren
   pastilles amb vora, i al costat de la targeta semblaven botons. */
.parell{display:flex;flex-wrap:wrap;gap:0 var(--e3);margin-top:var(--e1)}
.parell a{font-size:.9rem}
/* «.xifres-dades» i no «.xifres»: el nom curt és el de les tres xifres del peu
   compartit, i la regla de les pastilles de menta («li») hi arribava. */
.xifres-dades{list-style:none;padding:0;margin:var(--e3) 0 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:var(--e2)}
.xifres-dades li{background:var(--menta);color:#1E1B2E;border:2.5px solid #1E1B2E;border-radius:var(--r-m);padding:var(--e2);box-shadow:3px 3px 0 #1E1B2E}
.xifres-dades b{display:block;font-family:var(--display);font-weight:900;font-size:2.2rem;letter-spacing:-.03em;line-height:1}
.xifres-dades span{font-size:.86rem}
pre{background:var(--paper-2);border:2.5px solid var(--ink);border-radius:var(--r-m);padding:var(--e2);overflow-x:auto;font-size:.85rem}
pre code{background:none;border:0;padding:0}
.llicencies{list-style:none;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--e2)}.llicencies li{border:2px solid var(--vora);border-radius:var(--r-m);padding:var(--e2);background:var(--paper-2)}.llicencies b{display:block;font-family:var(--display);font-size:1.05rem;margin-bottom:7px}
.cita{background:var(--lavanda);color:#1E1B2E;border:2.5px solid #1E1B2E;border-radius:var(--r-m);padding:var(--e3);box-shadow:3px 3px 0 #1E1B2E;margin-top:var(--e2)}
${FONTS_CSS}
@media(max-width:720px){.llicencies{grid-template-columns:1fr}}
`;

/**
 * Les dades enriquides de la pàgina de dades: el que fa que un cercador de
 * dades (Google Dataset Search, per exemple) trobi els fitxers sense haver de
 * llegir la pàgina. Són tres objectes lligats per l'`@id`:
 *
 *   · el `DataCatalog` «Dades obertes de l'Observatori», que és la pàgina;
 *   · el `Dataset` de Catalunya, amb `catalunya.csv` i `.json` com a
 *     `DataDownload`. Els fitxers de municipi no hi van: són 947 parells i el
 *     que es vol trobar és el conjunt, no cada tros; la pàgina explica com
 *     s'adrecen;
 *   · el `Dataset` del registre de fonts i camps (`fonts.json`, `camps.json`,
 *     `manifest.json` i l'esquema), que és el que permet reutilitzar l'altre.
 *
 * `isBasedOn` són les adreces de les fonts del registre, les mateixes que la
 * pàgina llista a «D'on surt». La llicència és la de les dades derivades, que
 * és l'única que podem donar: les d'origen conserven la seva, i la pàgina ho
 * diu. `dateModified` és la data de la publicació que ha escrit els fitxers.
 *
 * El conjunt de Catalunya diu també què mesura i de quan:
 *
 *   · `variableMeasured` són les etiquetes de les columnes de `catalunya.csv`
 *     (`CAMPS_GLOBALS`), les mateixes que `camps.json` publica per a cada
 *     clau. Google Dataset Search les ensenya a la fitxa del conjunt i són el
 *     que algú escriu quan busca («Deute per habitant», «Participació del
 *     2023»), i no se n'inventa cap: si una columna no és al fitxer, no hi és.
 *   · `temporalCoverage` va del 1979, la primera municipal que el fitxer
 *     compta (les alternances i les alcaldies «des del 1979»), a l'any de la
 *     publicació. Sense data de publicació, l'interval queda obert
 *     («1979/..», la forma ISO 8601 que schema.org admet).
 */
export function datasetCatalunya(url: string, descripcio: string, municipis: number, generatedAt?: string): Record<string, unknown>[] {
  const quants = municipis.toLocaleString("ca-ES");
  const fonts = Object.values(FONTS).map((f) => f.url);
  const cataleg = `${url}#cataleg`;
  const dataModificacio = generatedAt?.slice(0, 10) ?? null;
  const fins = generatedAt && /^\d{4}/.test(generatedAt) ? generatedAt.slice(0, 4) : "..";
  const catalunya = conjuntDeDades({
    url,
    id: "dataset",
    nom: `Observatori municipal de quivoto: indicadors dels ${quants} municipis de Catalunya`,
    descripcio,
    fitxers: [
      { url: `${url}catalunya.csv`, format: "text/csv" },
      { url: `${url}catalunya.json`, format: "application/json" },
    ],
    llicencia: "https://creativecommons.org/licenses/by/4.0/",
    fonts,
    dataModificacio,
    cataleg,
    paraulesClau: ["municipis", "Catalunya", "eleccions municipals", "ajuntaments", "pressupostos municipals", "dades obertes"],
    cobertura: `1979/${fins}`,
    variables: CAMPS_GLOBALS.map((camp) => camp.etiqueta),
  });
  const registre = conjuntDeDades({
    url: `${url}#fonts`,
    id: "registre",
    nom: "Observatori municipal de quivoto: registre de fonts i esquema dels camps",
    descripcio: `Qui publica cada dada dels ${quants} municipis, de quin període és, com la tractem i quins límits té; i cada camp dels fitxers, amb les unitats i l'any.`,
    fitxers: [
      { url: `${url}fonts.json`, format: "application/json" },
      { url: `${url}camps.json`, format: "application/json" },
      { url: `${url}manifest.json`, format: "application/json" },
      { url: `${url}ESQUEMA.md`, format: "text/markdown" },
    ],
    llicencia: "https://creativecommons.org/licenses/by/4.0/",
    dataModificacio,
    cataleg,
  });
  return [
    catalegDeDades(
      url,
      "Dades obertes de l'Observatori municipal de quivoto",
      `Els indicadors dels ${quants} municipis de Catalunya en CSV i JSON, amb l'esquema i el registre de fonts.`,
      [catalunya["@id"] as string, registre["@id"] as string],
    ),
    catalunya,
    registre,
  ];
}

export function renderDadesIndex(generatedAt: string, stats: { municipis: number; camps: number }): string {
  const municipis = stats.municipis.toLocaleString("ca-ES");
  // El cap per al cercador. Aquesta pàgina no tenia ni canònica ni `robots`:
  // era l'única de l'Observatori que s'indexava sense demanar-ho.
  const url = `${SITE}/observatori/dades/`;
  const descripcio = `Els indicadors dels ${municipis} municipis de Catalunya en CSV i JSON: ${stats.camps} camps documentats, la font de cadascun i llicència CC BY 4.0. Fitxers, no una API.`;
  const cap = capSeo({
    titol: "Dades obertes de l'Observatori",
    descripcio,
    url,
    imatge: imatgeOg(FITXER_OG.global("dades")),
    jsonLd: [
      filAriadna([...ARREL_OBSERVATORI, { nom: "Dades obertes", url }]),
      ORGANITZACIO,
      ...datasetCatalunya(url, descripcio, stats.municipis, generatedAt),
    ],
  });
  return `<!doctype html>
<html lang="ca">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cap}
${tipografia("../")}
<style>${DADES_CSS}</style>
</head>
<body>
<a class="salta" href="#contingut">Ves al contingut</a>

${capcalera("../", "dades", "dades obertes")}
${cercador("../")}

<main id="contingut">

<p class="micro">Descarrega, comprova i reutilitza</p>
<h1>Les dades de l'Observatori</h1>
<p class="entrada">Tot el que mostra l'Observatori, en fitxers que podeu obrir, comprovar i
tornar a publicar. Ho posem aquí perquè un periodista local ens pugui contrastar sense
demanar-nos permís ni esperar cap resposta.</p>

<ul class="xifres-dades">
  <li><b>${municipis}</b><span>municipis</span></li>
  <li><b>${stats.camps}</b><span>camps al fitxer de Catalunya</span></li>
  <li><b>CC BY</b><span>i cada camp amb la seva font</span></li>
</ul>

<section class="bloc">
  <h2>Què hi ha</h2>
  <ul class="baixades">
    <li><a href="catalunya.csv"><b>Tot Catalunya</b>
      <span>Els ${municipis} municipis amb els indicadors principals, una fila per municipi.
      És el fitxer que fareu servir.</span></a>
      <div class="parell"><a class="navega" href="catalunya.csv">CSV</a><a class="navega" href="catalunya.json">JSON</a></div></li>
    <li><a href="ESQUEMA.md"><b>L'esquema</b>
      <span>Cada camp: què vol dir, en quines unitats va, de quin any és i de quin conjunt
      obert surt, amb l'identificador per anar-lo a comprovar.</span></a></li>
    <li><a href="#fonts"><b>El registre de fonts</b>
      <span>Qui publica cada dada, de quin període és, com la tractem i quins límits té.</span></a>
      <div class="parell"><a class="navega" href="fonts.json">fonts.json</a><a class="navega" href="camps.json">camps.json</a><a class="navega" href="manifest.json">manifest.json</a></div></li>
  </ul>
  <h2 style="margin-top:var(--e4)">Un municipi sol</h2>
  <p>Cada fitxa té el seu parell de fitxers amb tot el que ensenya. El nom és el mateix de
  l'adreça de la fitxa:</p>
  <pre><code>quivoto.cat/observatori/m/<b>barcelona</b>/
quivoto.cat/observatori/dades/m/<b>barcelona</b>.csv
quivoto.cat/observatori/dades/m/<b>barcelona</b>.json</code></pre>
  <p class="nota">El fitxer del municipi va en format llarg —una fila per indicador— perquè
  cada municipi té dades diferents. Així l'indicador que no tenim no hi és, i això és una
  informació i no un forat en una graella.</p>
</section>

<section class="bloc" id="fonts">
  <p class="micro">Procedència</p>
  <h2>Totes les fonts de l'Observatori</h2>
  <p>Aquesta és la llista completa del registre canònic: fonts publicades, de suport, només de fitxa
  i experimentals. També es pot reutilitzar com a <a href="fonts.json">fonts.json</a>.</p>
  ${renderSourcesList()}
</section>

<section class="bloc">
  <h2>Com obrir-los</h2>
  <p>Els CSV van amb <b>UTF-8 amb BOM, punt i coma de separador i coma decimal</b>. En català
  el separador decimal és la coma, i un CSV amb comes a tot arreu es trenca a la primera
  xifra amb decimals: així l'Excel en català els obre bé amb doble clic i sense tocar res.</p>
  <p>Si treballeu amb codi, el JSON té els mateixos valors amb punt decimal i sense format.
  I si voleu el CSV igualment:</p>
  <pre><code>pandas.read_csv("catalunya.csv", sep=";", decimal=",", encoding="utf-8-sig")</code></pre>
</section>

<section class="bloc">
  <h2>Abans de fer-ne un rànquing</h2>
  <p>Comparar un municipi amb la mediana de tot Catalunya barreja Barcelona amb un poble de
  tres-cents habitants, i el resultat no vol dir res. Per això el fitxer global porta
  <code>grup_comparacio</code>: els municipis de la mateixa mida amb qui és honest comparar-lo,
  pel tram de població de la LOREG, que és la classificació oficial que decideix quants
  regidors té cada ple.</p>
  <p><b>Ordeneu dins del grup</b> i digueu quants municipis hi ha amb dada. Els percentils que
  us donem ja van calculats així.</p>
</section>

<section class="bloc">
  <h2>Llicència i com citar-nos</h2>
  <ul class="llicencies">
    <li><b>Les nostres dades derivades</b>Creative Commons BY 4.0. Feu-ne el que vulgueu, dient d'on surten.</li>
    <li><b>Les dades d'origen</b>Mantenen la seva llicència. Cada fitxer conserva l'enllaç i la citació que demana la font.</li>
    <li><b>Cap dada personal</b>Només càrrecs electes: nom, càrrec i candidatura. No publiquem correus, adreces ni telèfons.</li>
  </ul>
  <div class="cita">
    <p style="margin:0"><b>quivoto</b>, <i>Observatori municipal</i>, ${escapa(generatedAt)}.<br>
    https://quivoto.cat/observatori/dades/</p>
  </div>
</section>

<section class="bloc">
  <h2>Això no és una API</h2>
  <p>Són fitxers estàtics que es regeneren quan regenerem l'Observatori. No hi ha
  autenticació, no hi ha peticions per municipi i no prometem que les claus no canviïn mai:
  prometem que, si canvien, l'esquema ho dirà. No fem el portal de dades obertes més complet
  de Catalunya; fem que es pugui comprovar el que publiquem.</p>
</section>

</main>
${peu("../", generatedAt)}
</body>
</html>`;
}
