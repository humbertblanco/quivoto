/* generat per packages/pipeline/src/publish/cercador.ts: no editar a mà */
(function(){
  var dialeg = document.querySelector(".cercador");
  if (!dialeg || typeof dialeg.showModal !== "function") return;
  var camp = dialeg.querySelector("#cerca-camp");
  var caixa = dialeg.querySelector(".cerca-resultats");
  var tanca = dialeg.querySelector(".cerca-tanca");
  var estat = dialeg.querySelector("[role=status]");
  var accio = dialeg.querySelector(".cerca-accio");
  var es = document.documentElement.lang === "es";
  if (es) {
    dialeg.setAttribute("aria-label", "Buscar en el Observatorio");
    camp.setAttribute("aria-label", "Buscar");
    camp.setAttribute("placeholder", "Municipio o nombre");
    caixa.setAttribute("aria-label", "Resultados");
    tanca.setAttribute("aria-label", "Cerrar la búsqueda");
    tanca.textContent = "Cerrar";
  }
  // El camí fins a /observatori/ el porta el diàleg, no el guió: així el mateix
  // fitxer serveix des d'una fitxa («../../») i des de la landing («/observatori/»).
  var BASE = dialeg.getAttribute("data-base") || "/observatori/";

  // El botó el posa el guió: sense ell seria un control que no fa res. Va a la
  // ranura que la capçalera li deixa, i si aquella pàgina encara no en té, al
  // final de la capçalera.
  var boto = document.createElement("button");
  boto.type = "button";
  boto.className = "obre-cerca";
  boto.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 L21 21"/></svg><span>' + (es ? "Buscar" : "Cerca") + '</span>';
  boto.setAttribute("aria-label", dialeg.getAttribute("aria-label"));
  boto.setAttribute("aria-haspopup", "dialog");
  boto.setAttribute("aria-keyshortcuts", "/ Control+k Meta+k");
  var ranura = document.querySelector(".capcalera .ranura-cerca");
  var capcalera = document.querySelector(".capcalera");
  if (ranura) ranura.appendChild(boto);
  else if (capcalera) capcalera.appendChild(boto);

  // Les funcions del generador, serialitzades i no copiades: la normalització,
  // el slug, la preposició («d'Alcanar», «del Prat», «de l'Hospitalet») i **el
  // rànquing sencer**, que així es pot provar amb vitest en comptes de viure
  // dins d'una cadena que no mira ningú. «slugify» crida «normalize» i
  // «classifica» crida «qualitat» i «TIPUS»: per això tots hi són amb el seu nom.
  var clau = function clauCerca(text){return text.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/['’]/g," ").replace(/^(l|el|la|els|les|es|sa)\s+/,"").replace(/\s+/g," ").trim()};
  var normalize = function normalize(text){return text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\u00b7'\u2019`]/g," ").replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim()};
  var slugify = function slugify(text){return normalize(text).replace(/\s+/g,"-").replace(/-+/g,"-")};
  var de = function de(nom){if(/^l['’]/i.test(nom))return`de ${nom}`;if(/^els\s/i.test(nom))return`dels ${nom.slice(4)}`;if(/^el\s/i.test(nom))return`del ${nom.slice(3)}`;if(/^(la|les|sa|ses)\s/i.test(nom)||/^s['’]/i.test(nom))return`de ${nom}`;if(/^[aeiouàèéíòóúüh]/i.test(nom))return`d'${nom}`;return`de ${nom}`};
  var TIPUS = {"Bloc":6,"Municipi":5,"Alcaldia":4,"Comarca":3,"Ens":3,"Partit":3,"Candidatura":2,"Regidor":1,"Exalcaldia":0};
  var qualitat = function qualitat(k,q){var p=k.indexOf(q);if(p<0)return 0;if(p===0)return 3;while(p>0){var abans=k.charAt(p-1);if(abans===" "||abans==="-")return 2;p=k.indexOf(q,p+1)}return 1};
  var classifica = function classifica(q,tots,quants){var puntuats=[];for(var i=0;i<tots.length;i++){var qual=qualitat(tots[i].k,q);if(qual>0)puntuats.push({c:tots[i],p:qual*8+TIPUS[tots[i].m]})}puntuats.sort(function(a,b){return b.p-a.p||b.c.w-a.c.w||a.c.t.localeCompare(b.c.t,"ca")});var triats=[];var vistos={};for(var j=0;j<puntuats.length&&triats.length<quants;j++){var seu=puntuats[j].c;var id=seu.m+" "+seu.i;if(vistos[id])continue;vistos[id]=true;triats.push(seu)}return triats};
  var adrecaEns = function adrecaEns(tipus,slug){return tipus==="diputacio"?`diputacio/${slug}/`:`c/${slug}/consell/`};

  var blocs = [];
  var dades = null, electes = null, alcaldies = null;
  var baixant = false;
  var comarques = [], tots = [];

  /**
   * La llista de candidats es fa **un sol cop**, quan arriben les dades, i no a
   * cada pulsació: són 9.400 files entre municipis, alcaldies, comarques,
   * partits, candidatures i regidors, i derivar-ne la clau a cada lletra
   * escrita serien 9.400 normalitzacions per tecla. Res d'això depèn del que
   * s'escriu; només la puntuació en depèn.
   */
  function refes(){
    tots = [];
    var i, n;
    for (i = 0; i < blocs.length; i++) {
      tots.push({ m: "Bloc", k: blocs[i].k, t: blocs[i].text, w: 0, i: i });
    }
    if (dades) {
      var m = dades.mun;
      for (i = 0, n = m.length; i < n; i++) {
        // La clau del municipi ja ve feta del generador; la de l'alcaldia no,
        // perquè el nom de la persona hi va tal com el publica la font.
        tots.push({ m: "Municipi", k: m[i].k, t: m[i].n, w: m[i].h, i: i });
        if (m[i].a) tots.push({ m: "Alcaldia", k: clau(m[i].a), t: m[i].a, w: m[i].h, i: i, lloc: m[i].k });
      }
      comarques = [];
      var perComarca = {};
      for (i = 0, n = m.length; i < n; i++) {
        if (!m[i].c) continue;
        var e = perComarca[m[i].c];
        if (!e) {
          e = perComarca[m[i].c] = { nom: m[i].c, quants: 0, pes: 0 };
          comarques.push(e);
        }
        e.quants += 1;
        e.pes += m[i].h;
      }
      for (i = 0; i < comarques.length; i++) {
        tots.push({ m: "Comarca", k: clau(comarques[i].nom), t: comarques[i].nom,
                    w: comarques[i].pes, i: i });
      }
      // Un partit es busca pel nom sencer i per la sigla curta, i per això hi
      // entra dues vegades: «Esquerra Republicana de Catalunya» no conté «erc»
      // enlloc, i ningú no n'escriu el nom sencer.
      for (i = 0; i < dades.par.length; i++) {
        tots.push({ m: "Partit", k: clau(dades.par[i][0]), t: dades.par[i][0], w: dades.par[i][3], i: i });
        tots.push({ m: "Partit", k: clau(dades.par[i][1]), t: dades.par[i][0], w: dades.par[i][3], i: i });
      }
      // Les diputacions i els consells, si l'índex en porta: un cerca.json
      // d'abans no té la clau i la cerca ha de continuar igual.
      if (dades.ens) {
        for (i = 0; i < dades.ens.length; i++) {
          tots.push({ m: "Ens", k: clau(dades.ens[i][0]), t: dades.ens[i][0], w: dades.ens[i][3], i: i });
        }
      }
      if (electes) {
        for (i = 0, n = electes.cand.length; i < n; i++) {
          var sigles = electes.sig[electes.cand[i][0]];
          tots.push({ m: "Candidatura", k: clau(sigles), t: sigles,
                      w: m[electes.cand[i][1]].h, i: i, lloc: m[electes.cand[i][1]].k });
        }
        for (i = 0, n = electes.reg.length; i < n; i++) {
          tots.push({ m: "Regidor", k: clau(electes.reg[i][0]), t: electes.reg[i][0],
                      w: m[electes.reg[i][1]].h, i: i, lloc: m[electes.reg[i][1]].k });
        }
      }
      if (alcaldies) {
        for (i = 0, n = alcaldies.alc.length; i < n; i++) {
          tots.push({ m: "Exalcaldia", k: clau(alcaldies.alc[i][0]), t: alcaldies.alc[i][0],
                      w: m[alcaldies.alc[i][1]].h, i: i, lloc: m[alcaldies.alc[i][1]].k });
        }
      }
    }
  }

  // Una baixada fallida no equival a un índex buit. En reintentar només
  // demanem els índexs que falten i mantenim disponibles els que ja tenim.
  async function llegeix(url, claus){
    try {
      var resposta = await fetch(url);
      if (!resposta.ok) return null;
      var index = await resposta.json();
      return Array.isArray(index.sig) && claus.every(function(k){ return Array.isArray(index[k]); }) ? index : null;
    } catch (e) { return null; }
  }
  async function baixa(){
    if (baixant || (dades && electes && alcaldies)) return;
    baixant = true;
    if (!dades) {
      dades = await llegeix(BASE + "cerca.json", ["mun", "par"]);
      refes(); pinta();
    }
    if (dades && !electes) {
      electes = await llegeix(BASE + "cerca-electes.json", ["reg", "cand"]);
      refes(); pinta();
    }
    if (dades && !alcaldies) {
      alcaldies = await llegeix(BASE + "cerca-alcaldies.json", ["alc"]);
      refes();
    }
    baixant = false;
    pinta();
  }

  // Els noms venen de dades obertes i no d'aquí: escapar-los és el que impedeix
  // que un nom amb un signe rar es converteixi en marques dins de la llista.
  function net(t){
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function municipis(n){
    return n + (es ? (n === 1 ? " municipio" : " municipios") : (n === 1 ? " municipi" : " municipis"));
  }

  /** D'un candidat a la fila que es veu: mena, títol, context i on va. */
  function fila(f){
    var m;
    if (f.m === "Bloc") {
      return { mena: es ? "Sección" : "Secció", text: f.t, sub: es ? "En esta página" : "En aquesta pàgina", on: blocs[f.i].on };
    }
    if (f.m === "Municipi") {
      m = dades.mun[f.i];
      return { mena: es ? "Municipio" : "Municipi", text: m.n, on: BASE + "m/" + m.s + "/",
               sub: m.c + " · " + m.h.toLocaleString("ca-ES") + (es ? " habitantes" : " habitants") };
    }
    if (f.m === "Alcaldia") {
      m = dades.mun[f.i];
      // El camí de la fitxa de la persona el porta l'índex d'electes, decidit
      // per la mateixa regla que la llista dels 947; si no en té cap de
      // regidor, l'índex d'alcaldies li sap la pàgina d'alcaldia. Mentre no
      // han arribat, o quan l'alcaldia no té pàgina, es va a l'apartat
      // d'alcaldies del seu municipi, que és on hi ha el que en sabem.
      var propia = (electes && electes.alc[f.i]) || (alcaldies && alcaldies.act[f.i]) || null;
      return { mena: es ? "Alcaldía" : "Alcaldia", text: m.a,
               sub: m.n + (m.g === null ? "" : " · " + dades.sig[m.g]),
               on: BASE + "m/" + m.s + "/" + (propia || "#alcaldies") };
    }
    if (f.m === "Comarca") {
      var c = comarques[f.i];
      return { mena: "Comarca", text: c.nom,
               sub: municipis(c.quants),
               on: BASE + "c/" + slugify(c.nom) + "/" };
    }
    if (f.m === "Partit") {
      var p = dades.par[f.i];
      return { mena: es ? "Partido" : "Partit", text: p[0],
               sub: p[2] + (es ? (p[2] === 1 ? " alcaldía" : " alcaldías") : (p[2] === 1 ? " alcaldia" : " alcaldies")),
               on: BASE + "partit/" + p[1] + "/" };
    }
    if (f.m === "Ens") {
      var en = dades.ens[f.i];
      return { mena: en[1] === "diputacio" ? (es ? "Diputación" : "Diputació") : (es ? "Consejo" : "Consell"), text: en[0],
               sub: municipis(en[4]),
               on: BASE + adrecaEns(en[1], en[2]) };
    }
    if (f.m === "Candidatura") {
      var cc = electes.cand[f.i];
      m = dades.mun[cc[1]];
      var sigles = electes.sig[cc[0]];
      return { mena: "Candidatura", text: sigles, sub: m.n,
               on: BASE + "m/" + m.s + "/" + (electes.exc[f.i] || slugify(sigles)) + "/" };
    }
    if (f.m === "Exalcaldia") {
      var x = alcaldies.alc[f.i];
      m = dades.mun[x[1]];
      // «alcalde», «alcaldessa» o, quan cap font ho diu, «a l'alcaldia»: la
      // mateixa regla que el títol de la seva fitxa. Els anys i les sigles del
      // mandat més recent vénen escrits de l'índex.
      var carrec = x[4] === 2 ? "alcaldessa " : x[4] === 1 ? "alcalde " : "a l'alcaldia ";
      return { mena: es ? "Alcaldía" : "Alcaldia", text: x[0],
               sub: (es ? m.n : carrec + de(m.n)) + " · " + x[2] + (x[3] < 0 ? "" : " · " + alcaldies.sig[x[3]]),
               on: BASE + "m/" + m.s + "/" + (alcaldies.exa[f.i] || "alcaldia/" + slugify(x[0]) + "/") };
    }
    var r = electes.reg[f.i];
    m = dades.mun[r[1]];
    return { mena: es ? "Concejal" : "Regidor", text: r[0],
             sub: m.n + (r[2] < 0 ? "" : " · " + electes.sig[r[2]]),
             on: BASE + "m/" + m.s + "/regidor/" + (electes.exr[f.i] || slugify(r[0])) + "/" };
  }

  // «Martí Girona» o «ERC Badalona»: donem prioritat als noms complets i
  // després busquem les sigles o el nom dins el municipi. El lloc pot tenir
  // més d'un mot i, com en la cerca normal, admet un prefix i un article.
  function resultats(q){
    if (!q) return [];
    var llista = classifica(q, tots, 24);
    for (var i = q.indexOf(" "); i > 0 && llista.length < 24; i = q.indexOf(" ", i + 1)) {
      var lloc = clau(q.slice(i + 1));
      if (lloc.length < 2) continue;
      var locals = tots.filter(function(f){ return f.lloc && f.lloc.startsWith(lloc); });
      var nom = q.slice(0, i);
      var coincidencies = classifica(nom, locals, 24);
      // Dins del municipi, «Martí» sencer precedeix «Martínez».
      function sencer(f){ return (" " + f.k + " ").includes(" " + nom + " "); }
      coincidencies.sort(function(a,b){ return Number(sencer(b)) - Number(sencer(a)); });
      llista = llista.concat(coincidencies);
    }
    // Qui té l'alcaldia pot sortir també com a regidor. Conservem només
    // el primer resultat si totes dues files obren exactament la mateixa fitxa.
    var vistos = new Set(), sortida = [];
    for (var j = 0; j < llista.length && sortida.length < 13; j++) {
      var f = fila(llista[j]);
      if (vistos.has(f.on)) continue;
      vistos.add(f.on);
      sortida.push(f);
    }
    return sortida;
  }

  var tria = -1, files = [], triat = false;
  function pinta(){
    if (!dialeg.open) return;
    var q = clau(camp.value.slice(0, 120));
    var error = !baixant && (!dades || !electes || !alcaldies);
    var missatge = "";
    // Si l'usuari ja es mou amb les fletxes, no li canviem la llista sota
    // els dits en arribar més dades. La següent pulsació de text la refarà.
    if (!triat) {
      files = resultats(q);
      tria = files.length > 0 ? 0 : -1;
      caixa.hidden = !files.length;
      camp.setAttribute("aria-expanded", files.length ? "true" : "false");
      caixa.innerHTML = files.slice(0, 12).map(function(f, i){
        return '<a class="cerca-fila' + (i === 0 ? " tria" : "") + '" tabindex="-1" role="option" id="cerca-op-' + i +
          '" aria-selected="' + (i === 0 ? "true" : "false") + '" href="' + net(f.on) + '">' +
          '<span class="mena">' + net(f.mena) + '</span>' +
          '<span class="qui"><b>' + net(f.text) + '</b><span>' + net(f.sub) + '</span></span></a>';
      }).join("");
      caixa.scrollTop = 0;
      if (files.length) camp.setAttribute("aria-activedescendant", "cerca-op-0");
      else camp.removeAttribute("aria-activedescendant");
    }
    if (error) {
      missatge = dades ? (es ? "Faltan resultados." : "Falten resultats.")
                       : (es ? "No se ha podido cargar el buscador." : "No s’ha pogut carregar el cercador.");
    } else if (!q) {
      missatge = es ? "Prueba con apellido y municipio" : "Prova amb el cognom i el municipi";
    } else if (baixant) {
      missatge = es ? "Buscando…" : "Cercant…";
    } else if (!files.length) {
      missatge = es ? "Sin resultados. Prueba con menos palabras." : "Cap resultat. Prova amb menys paraules.";
    } else if (files.length > 12) {
      missatge = es ? "Primeros 12 resultados. Añade el municipio." : "Primers 12 resultats. Afegeix el municipi.";
    } else {
      missatge = files.length + (es ? (files.length === 1 ? " resultado" : " resultados")
                                    : (files.length === 1 ? " resultat" : " resultats"));
    }
    estat.textContent = missatge;
    accio.hidden = !error && !!q;
    accio.textContent = error ? (es ? "Reintentar" : "Torna-ho a provar") : "Martí Girona";
  }
  function mou(d){
    var nodes = caixa.querySelectorAll(".cerca-fila");
    if (!nodes.length) return;
    triat = true;
    if (nodes[tria]) { nodes[tria].classList.remove("tria"); nodes[tria].setAttribute("aria-selected", "false"); }
    tria = (tria + d + nodes.length) % nodes.length;
    nodes[tria].classList.add("tria");
    nodes[tria].setAttribute("aria-selected", "true");
    camp.setAttribute("aria-activedescendant", nodes[tria].id);
    nodes[tria].scrollIntoView({ block: "nearest" });
  }

  /**
   * Obre el diàleg, buit o amb un text ja escrit: el que s'ha teclejat a una
   * casella de fora o el que porta l'adreça a «?q=». El cursor va al final,
   * que és on continua escrivint qui ja havia començat.
   */
  function obre(text){
    if (!dialeg.open) dialeg.showModal();
    camp.value = typeof text === "string" ? text : "";
    triat = false;
    baixa(); pinta(); camp.focus();
    if (camp.value && camp.setSelectionRange) camp.setSelectionRange(camp.value.length, camp.value.length);
  }
  boto.addEventListener("click", obre);
  tanca.addEventListener("click", function(){ dialeg.close(); });
  dialeg.addEventListener("click", function(e){
    if (e.target === dialeg) dialeg.close();
  });
  accio.addEventListener("click", function(){
    if (!baixant && (!dades || !electes || !alcaldies)) obre(camp.value);
    else obre("Martí Girona");
  });
  // Un enllaç a una secció no canvia de document. Cal tancar el diàleg
  // per deixar a la vista i accessible l'apartat de destinació.
  caixa.addEventListener("click", function(e){
    if (e.target.closest('a[href^="#"]') && !e.metaKey && !e.ctrlKey && !e.shiftKey) dialeg.close();
  });
  // Les caselles que una pàgina posa al seu contingut —la landing en té una de
  // gran al primer bloc— són camps de debò dins d'un formulari: sense guió
  // porten a la portada de l'Observatori amb «?q=» i el que s'hi ha escrit;
  // amb guió, el primer clic o la primera lletra obren el diàleg amb aquest
  // text. No s'obre en rebre el focus perquè, en tancar el diàleg, el focus hi
  // torna i el tornaria a obrir.
  // El guió va just després de la capçalera, abans que el contingut de la
  // pàgina existeixi: les caselles i els botons propis es lliguen quan el
  // document ja és sencer, o tots els de dins del <main> es quedarien amagats.
  function lligaPropis(){
    // A les fitxes el guió va abans de l'índex. Fins que el document no
    // està sencer, encara no es poden trobar els enllaços a les seccions.
    blocs = [].map.call(document.querySelectorAll(".index a[href^='#'], main h3.subtitol[id]"), function(a){
      var t = a.textContent.trim();
      return { text: t, k: clau(t), on: a.getAttribute("href") || "#" + a.id };
    });
    refes(); pinta();
    var camps = document.querySelectorAll("[data-cerca-camp]");
    for (var c = 0; c < camps.length; c++) {
      (function(extern){
        extern.addEventListener("click", function(){ obre(extern.value); });
        extern.addEventListener("input", function(){ obre(extern.value); });
        if (extern.form) extern.form.addEventListener("submit", function(e){ e.preventDefault(); obre(extern.value); });
      })(camps[c]);
    }
    // Els botons que una pàgina posa dins del seu contingut —la portada en té
    // un a la targeta de la fitxa: «Escriu el nom del teu poble»— neixen amb
    // «hidden» i s'ensenyen aquí, per la mateixa regla que el de dalt: sense
    // guió no hi ha cap control que no faci res.
    var propis = document.querySelectorAll("[data-obre-cerca]");
    for (var p = 0; p < propis.length; p++) {
      propis[p].hidden = false;
      propis[p].addEventListener("click", obre);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lligaPropis);
  else lligaPropis();
  camp.addEventListener("input", function(){ triat = false; pinta(); });
  camp.addEventListener("keydown", function(e){
    if (e.isComposing) return;
    if (e.key === "ArrowDown") { e.preventDefault(); mou(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); mou(-1); }
    else if (e.key === "Enter") {
      e.preventDefault();
      var n = caixa.querySelectorAll(".cerca-fila")[tria];
      if (n) n.click();
    }
  });
  // La barra inclinada obre la cerca, com a tot arreu; no si s'està escrivint.
  document.addEventListener("keydown", function(e){
    var dins = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "");
    if (!dialeg.open && !dins && !e.defaultPrevented && !e.target.isContentEditable && (e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey)))) {
      e.preventDefault(); obre();
    }
  });
  // Qui arriba amb «?q=» a l'adreça ve del formulari d'una pàgina sense guió:
  // se li obre el diàleg amb el que hi havia escrit, com si l'hagués obert aquí.
  var q = window.location && /[?&]q=([^&]*)/.exec(window.location.search || "");
  if (q && q[1]) {
    try { obre(decodeURIComponent(q[1].replace(/\+/g, " "))); } catch (err) { /* una adreça mal escrita no és cosa nostra */ }
  }
})();
