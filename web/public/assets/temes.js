/* La fitxa sencera continua al document. L'índex, la cerca i els enllaços
   externs mantenen els mateixos ids amb la vista per temes i sense. */
(function () {
  'use strict';
  const main = document.querySelector('main');
  const index = main && main.querySelector(':scope > nav.index');
  if (!index || !main.querySelector('.fx-cap')) return;

  const noms = {resum:'Resum', govern:'Govern i ple', vot:'Eleccions', diners:'Diners', poble:'Població i serveis', fonts:'Fonts', tot:'Fitxa completa'};
  const vots = new Set(['historia','llistes-obertes','ultim-regidor','dones-i-homes','participacio','cens','altres-eleccions','vot-seccions']);
  const temes = new Map();
  let capitol = 'resum';
  for (const bloc of main.children) {
    if (bloc.classList.contains('fx-cap')) {
      capitol = bloc.id.slice(4);
      temes.set(bloc, 'tot');
    } else if (bloc.matches('.bloc, #joc, .joc-banda')) {
      const tema = bloc.id === 'preguntes-rapides' ? 'resum' :
        vots.has(bloc.id) ? 'vot' : capitol === 'qui-mana' ? 'govern' : capitol;
      temes.set(bloc, tema);
    }
  }

  const opcions = document.createElement('div');
  opcions.className = 'temes';
  opcions.setAttribute('role', 'group');
  opcions.setAttribute('aria-label', 'Què vols consultar?');
  const tria = new Map();
  const selector = document.createElement('select');
  selector.id = 'temes-tria';
  const etiqueta = document.createElement('label');
  etiqueta.htmlFor = selector.id;
  etiqueta.textContent = 'Què vols consultar?';
  selector.addEventListener('change', () => tria.get(selector.value).click());
  for (const [clau, nom] of Object.entries(noms)) {
    if (![...temes.values()].includes(clau)) continue;
    const boto = document.createElement('button');
    boto.type = 'button';
    boto.textContent = nom;
    boto.id = 'tema-' + clau;
    boto.addEventListener('click', () => {
      if (location.hash !== '#' + boto.id) history.pushState(null, '', '#' + boto.id);
      aplica(clau);
      centra();
    });
    selector.appendChild(new Option(nom, clau));
    tria.set(clau, boto);
    opcions.appendChild(boto);
  }
  if (tria.size < 3) return;
  const enllacos = Array.from(index.querySelectorAll('a[href^="#"]'));
  const grups = Array.from(index.querySelectorAll('.fx-idx-grup'));
  const normalitza = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // L'índex diu «Qui hi viu», però algú pot buscar «habitants» o «població».
  const paraulesClau = {
    comparat:'comparació veïns', joc:'brúixola preguntes calendari eleccions municipals 2027',
    ple:'alcalde alcaldessa alcaldies regidors regidores govern partits candidatures escons qui mana',
    historia:'històric eleccions municipals resultats vots guanyadors escons',
    participacio:'abstenció votants', 'vot-seccions':'barris seccions censals',
    'dones-i-homes':'paritat gènere', gaip:'transparència reclamacions',
    comptes:'pressupost deute estalvi pagaments', diners:'pressupost despesa despeses',
    'que-paga':'impostos tributs taxes', sous:'sou salaris retribucions regidors regidores alcalde alcaldessa',
    contractacio:'contractes públics', escombraries:'residus reciclatge',
    'qui-hi-viu':'població habitants demografia padró edats', 'feina-i-renda':'atur treball ocupació',
    urbanisme:'habitatge pisos', nascuts:'origen població', seguretat:'delictes criminalitat',
    dades:'transparència descàrrega CSV JSON indicadors', fonts:'origen de les dades metodologia'
  };
  const entrades = enllacos.map(a => {
    const id = a.hash.slice(1);
    const bloc = document.getElementById(id);
    const titols = bloc ? Array.from(bloc.querySelectorAll('h2,h3,h4,summary'), e => e.textContent.trim()) : [];
    return {a, bloc, text:normalitza([a.textContent, id, paraulesClau[id], ...titols].join(' '))};
  });
  const drecera = document.createElement('button');
  drecera.type = 'button';
  drecera.className = 'temes-drecera';
  drecera.addEventListener('click', () => tria.get(main.dataset.tema === 'tot' ? 'resum' : 'tot').click());
  const eines = document.createElement('div');
  eines.className = 'temes-eines';
  const filtre = document.createElement('input');
  filtre.type = 'search';
  filtre.placeholder = 'Cerca un apartat';
  filtre.setAttribute('aria-label', 'Filtra els apartats de la fitxa');
  filtre.setAttribute('autocomplete','off');
  filtre.addEventListener('input', filtra);
  const estat = document.createElement('span');
  estat.setAttribute('role','status');
  const desplega = document.createElement('button');
  desplega.type = 'button';
  const detalls = [...main.querySelectorAll('details')];
  function etiquetaDetalls() {
    desplega.textContent = detalls.every(d => d.open) ? 'Plega els detalls' : 'Desplega els detalls';
  }
  desplega.addEventListener('click', () => {
    const obre = !detalls.every(d => d.open);
    detalls.forEach(d => { d.open = obre; });
  });
  detalls.forEach(d => d.addEventListener('toggle', etiquetaDetalls));
  etiquetaDetalls();
  eines.append(filtre, estat, desplega);
  const baixades = main.querySelectorAll('#dades .baixa a[href$=".csv"], #dades .baixa a[href$=".json"]');
  if (baixades.length) {
    const grup = document.createElement('div');
    grup.className = 'temes-baixades';
    grup.append('Dades');
    baixades.forEach(a => grup.appendChild(a.cloneNode(true)));
    eines.append(grup);
  }
  const primer = temes.keys().next().value;
  main.insertBefore(index, main.querySelector(':scope > .ullada') || primer);
  index.prepend(drecera, etiqueta, selector, opcions, eines);
  main.classList.add('per-temes');
  const tornar = document.createElement('button');
  tornar.type = 'button';
  tornar.className = 'torna-temes';
  tornar.textContent = 'Tria un altre tema';
  tornar.addEventListener('click', tornaIndex);
  main.appendChild(tornar);

  function tornaIndex() {
    selector.focus({preventScroll:true});
    centra();
  }

  // La barra de lectura ja segueix l'apartat visible i desapareix quan
  // l'índex entra a la pantalla. Compartim la barra i el seu observador.
  const barra = main.querySelector('[data-fx-ets].fx-viu');
  const obreIndex = barra?.querySelector('.fx-ets-boto');
  const llista = barra?.querySelector('.fx-ets-llista');
  const rapid = selector.cloneNode(true);
  rapid.id = 'temes-rapid';
  rapid.setAttribute('aria-label', 'Canvia de tema');
  if (obreIndex && llista) {
    const fila = document.createElement('div');
    fila.className = 'temes-barra';
    const camp = document.createElement('div');
    camp.className = 'temes-camp';
    camp.append(rapid);
    barra.prepend(fila);
    fila.append(obreIndex, camp);
    const nomIndex = document.createElement('span');
    nomIndex.hidden = true;
    nomIndex.textContent = 'Índex de la fitxa';
    nomIndex.id = 'temes-index';
    obreIndex.append(nomIndex);
    obreIndex.querySelector('[data-fx-ets-on]').id = 'temes-apartat';
    obreIndex.setAttribute('aria-labelledby', 'temes-apartat temes-index');

    // El botó original gestiona el menú, el focus i la tecla Esc.
    function tancaIndex() {
      if (!llista.hidden) obreIndex.click();
    }
    rapid.addEventListener('focus', tancaIndex);
    rapid.addEventListener('change', () => {
      tria.get(rapid.value).click();
      selector.focus({preventScroll:true});
    });
    barra.addEventListener('focusout', e => {
      if (e.relatedTarget && !barra.contains(e.relatedTarget)) tancaIndex();
    });
    document.addEventListener('pointerdown', e => {
      if (!llista.hidden && !barra.contains(e.target)) tancaIndex();
    });
    const inici = document.createElement('button');
    inici.type = 'button';
    inici.className = 'temes-inici';
    inici.textContent = 'Torna a l’índex';
    inici.addEventListener('click', () => {
      tancaIndex();
      tornaIndex();
    });
    llista.prepend(inici);
  }

  function centra() {
    const desti = matchMedia('(min-width:1180px)').matches ?
      (main.dataset.tema === 'resum' ? main : primerVisible()) : index;
    if (desti) desti.scrollIntoView({block:'start', behavior:'instant'});
  }

  function primerVisible() {
    return [...temes.keys()].find(b => !b.classList.contains('tema-ocult'));
  }

  function aplica(tema) {
    if (!tria.has(tema)) tema = 'tot';
    main.dataset.tema = tema;
    selector.value = tema;
    rapid.value = tema;
    tria.forEach((b, clau) => b.setAttribute('aria-pressed', String(clau === tema)));
    temes.forEach((clau, bloc) => bloc.classList.toggle('tema-ocult', tema !== 'tot' && tema !== clau));
    drecera.textContent = tema === 'tot' ? 'Torna al resum' : 'Fitxa completa';
    filtre.value = '';
    filtra();
    index.scrollTop = 0;
  }

  function filtra() {
    const tot = main.dataset.tema === 'tot';
    const paraules = normalitza(filtre.value).split(' ');
    let n = 0;
    for (const {a, bloc, text} of entrades) {
      const visible = tot ? paraules.every(p => text.includes(p)) : temes.get(bloc) === main.dataset.tema;
      a.classList.toggle('tema-ocult', !visible);
      if (visible) n++;
    }
    estat.textContent = n === 0 ? 'Cap apartat coincideix' : n === 1 ? '1 apartat' : n + ' apartats';
    for (const grup of grups) {
      grup.classList.toggle('tema-ocult', !grup.querySelector('a:not(.tema-ocult)'));
    }
  }

  function segueix() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { id = ''; }
    if (!id) { aplica('resum'); return; }
    if (id.startsWith('tema-') && tria.has(id.slice(5))) {
      aplica(id.slice(5));
      centra();
      return;
    }
    const desti = document.getElementById(id);
    if (!desti) return;
    const bloc = desti.closest('main > .bloc, main > .fx-cap, main > #joc');
    if (!bloc) return;
    if (main.dataset.tema !== 'tot') aplica(temes.get(bloc));
    for (let d = desti.parentElement; d; d = d.parentElement) {
      if (d.tagName === 'DETAILS') d.open = true;
    }
    desti.scrollIntoView({block:'start', behavior:'instant'});
  }
  // Les cerques dins el document i la impressió sempre abasten tota la fitxa.
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') aplica('tot');
  });
  window.addEventListener('hashchange', segueix);
  aplica('resum');
  segueix();
  // El navegador pot desplaçar-se fins al botó o restaurar la posició antiga
  // després d'haver recalculat l'alçada de la fitxa. Respectem la memòria cau.
  const inicial = location.hash;
  if (inicial) window.addEventListener('pageshow', event => {
    if (!event.persisted) requestAnimationFrame(() => {
      if (location.hash === inicial) segueix();
    });
  }, {once:true});
})();
