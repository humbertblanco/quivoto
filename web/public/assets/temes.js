/* Una sola fitxa. Les dreceres desplacen la pàgina i la cerca filtra
   els enllaços de l'índex, sense canviar mai els blocs que es poden llegir. */
(function () {
  'use strict';
  const main = document.querySelector('main');
  const index = main?.querySelector(':scope > nav.index');
  if (!index || !main.querySelector('.fx-cap')) return;

  const temes = [
    ['govern', 'ple', 'Ple'], ['vot', 'historia', 'Eleccions'],
    ['diners', 'comptes', 'Diners'], ['poble', 'qui-hi-viu', 'Població'],
    ['fonts', 'dades', 'Fonts']
  ].filter(([, id]) => document.getElementById(id));
  const mobil = matchMedia('(max-width:1179px)');
  const salts = document.createElement('div');
  salts.className = 'temes-salts';
  const rapid = document.createElement('select');
  rapid.id = 'temes-rapid';
  rapid.setAttribute('aria-label', 'Salta a un apartat');
  rapid.append(new Option('Ves a…', ''), new Option('Inici', main.id));
  for (const [id, label] of [['veins','Veïns'], ['comparat','Mida similar']]) {
    if (document.getElementById(id)) rapid.append(new Option(label, id));
  }
  for (const [tema, id, nom] of temes) {
    rapid.append(new Option(id === 'comptes' ? 'Balanç del mandat' : nom, id));
    if (id === 'comptes') {
      for (const [seccio, label] of [['diners','Ingressos i despeses'], ['que-paga','Impostos'], ['sous','Sous']]) {
        if (document.getElementById(seccio)) rapid.append(new Option(label, seccio));
      }
    }
    if (tema === 'fonts') continue;
    const a = document.createElement('a');
    // El cercador global ja llegeix els enllaços amb href="#..." de l'índex.
    a.href = location.pathname + location.search + '#' + id;
    a.textContent = nom;
    salts.append(a);
  }

  const enllacos = Array.from(index.querySelectorAll('a[href^="#"]'));
  const grups = Array.from(index.querySelectorAll('.fx-idx-grup'));
  const normalitza = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // L'índex diu «Qui hi viu», però algú pot buscar «habitants» o «població».
  const paraulesClau = {
    comparat:'comparació mida', veins:'comparació deute IBI participació limítrofs',
    joc:'brúixola preguntes calendari eleccions municipals 2027',
    ple:'alcalde alcaldessa alcaldies regidors regidores govern partits candidatures escons qui mana',
    historia:'històric eleccions municipals resultats vots guanyadors escons',
    participacio:'abstenció votants', 'vot-seccions':'barris seccions censals',
    'dones-i-homes':'paritat gènere', gaip:'transparència reclamacions',
    comptes:'pressupost deute estalvi pagaments', diners:'pressupost despesa despeses',
    'que-paga':'impostos tributs taxes IBI aigua', sous:'sou salaris retribucions regidors regidores alcalde alcaldessa',
    contractacio:'contractes públics', escombraries:'residus reciclatge',
    'qui-hi-viu':'població habitants demografia padró edats', 'feina-i-renda':'atur treball ocupació',
    urbanisme:'habitatge pisos', nascuts:'origen població', seguretat:'delictes criminalitat',
    dades:'transparència descàrrega CSV JSON indicadors', fonts:'origen de les dades metodologia'
  };
  const entrades = enllacos.map(a => {
    const id = a.hash.slice(1);
    const bloc = document.getElementById(id);
    const titols = bloc ? Array.from(bloc.querySelectorAll('h2,h3,h4,summary'), e => e.textContent.trim()) : [];
    return {a, text:normalitza([a.textContent, id, paraulesClau[id], ...titols].join(' '))};
  });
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
  const cap = document.createElement('div');
  cap.className = 'temes-cap';
  cap.append(estat, desplega);
  eines.append(filtre, cap);
  const baixades = main.querySelectorAll('#dades .baixa a[href$=".csv"], #dades .baixa a[href$=".json"]');
  if (baixades.length) {
    const grup = document.createElement('div');
    grup.className = 'temes-baixades';
    grup.append('Dades');
    baixades.forEach(a => grup.appendChild(a.cloneNode(true)));
    eines.append(grup);
  }
  const titol = document.createElement('button');
  titol.type = 'button';
  titol.className = 'temes-index';
  titol.textContent = 'Índex';
  titol.setAttribute('aria-expanded', 'false');
  titol.setAttribute('aria-controls', 'temes-llista');
  const llistaIndex = document.createElement('div');
  llistaIndex.id = 'temes-llista';
  llistaIndex.append(eines, ...index.children);
  salts.append(titol);
  index.append(salts, llistaIndex);
  main.insertBefore(index, main.querySelector(':scope > .ullada, :scope > .bloc'));
  main.classList.add('per-temes');
  filtra();

  function obreIndexMobil(obert) {
    titol.setAttribute('aria-expanded', String(obert));
    index.classList.toggle('index-obert', obert);
  }
  titol.addEventListener('click', () => obreIndexMobil(!index.classList.contains('index-obert')));
  index.addEventListener('click', e => {
    if (!e.target.closest('a')?.hash || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (mobil.matches) obreIndexMobil(false);
    filtre.value = '';
    filtra();
  });
  index.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mobil.matches && !filtre.value) {
      obreIndexMobil(false);
      titol.focus();
    }
  });
  filtre.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const primer = entrades.find(({a}) => !a.hidden);
      if (primer) primer.a.click();
    }
  });

  // La barra de lectura ja segueix l'apartat visible i desapareix quan
  // l’índex entra a la pantalla. Les dreceres hi són disponibles en tot moment.
  const barra = main.querySelector('[data-fx-ets].fx-viu');
  const obreIndex = barra?.querySelector('.fx-ets-boto');
  const llista = barra?.querySelector('.fx-ets-llista');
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
      const id = rapid.value;
      rapid.value = '';
      if (!id) return;
      if (location.hash === '#' + id) document.getElementById(id).scrollIntoView();
      else location.hash = id;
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
      obreIndexMobil(true);
      index.scrollIntoView({block:'start'});
      titol.focus({preventScroll:true});
    });
    // El sumari mòbil es pot cercar on som, sense perdre el punt de lectura.
    const cercador = document.createElement('div');
    cercador.className = 'temes-cerca-mobil';
    const campMobil = filtre.cloneNode();
    const estatMobil = estat.cloneNode();
    const seccions = new Map(entrades.map(({a, text}) => [a.hash, text]));
    const entradesMobil = Array.from(llista.querySelectorAll('a[href^="#"]'),
      a => ({a, text:seccions.get(a.hash) || normalitza(a.textContent)}));
    const grupsMobil = llista.querySelectorAll('.fx-idx-grup');
    function cercaMobil() {
      filtraLlista(campMobil, entradesMobil, grupsMobil, estatMobil);
      llista.scrollTop = 0;
    }
    campMobil.addEventListener('input', cercaMobil);
    campMobil.addEventListener('keydown', e => {
      if (e.key === 'Enter') entradesMobil.find(({a}) => !a.hidden)?.a.click();
      if (e.key === 'Escape' && campMobil.value) {
        e.preventDefault();
        e.stopPropagation();
        campMobil.value = '';
        cercaMobil();
      }
    });
    cercador.append(campMobil, estatMobil);
    llista.prepend(cercador, inici);
    new MutationObserver(() => {
      if (llista.hidden && campMobil.value) {
        campMobil.value = '';
        cercaMobil();
      }
    }).observe(llista, {attributes:true, attributeFilter:['hidden']});
    cercaMobil();
  }

  function filtra() {
    filtraLlista(filtre, entrades, grups, estat);
  }

  function filtraLlista(filtre, entrades, grups, estat) {
    const paraules = normalitza(filtre.value).split(' ');
    let n = 0;
    for (const {a, text} of entrades) {
      const visible = paraules.every(p => text.includes(p));
      a.hidden = !visible;
      if (visible) n++;
    }
    estat.textContent = n === 0 ? 'Cap apartat coincideix' : n === 1 ? '1 apartat' : n + ' apartats';
    for (const grup of grups) {
      grup.hidden = !grup.querySelector('a:not([hidden])');
    }
  }

  // Adreces que ja s’havien compartit quan els temes eren filtres.
  const antics = new Map(temes.map(([tema, id]) => ['#tema-' + tema, id]));
  antics.set('#tema-resum', main.id);
  antics.set('#tema-tot', main.id);
  function segueix() {
    const id = antics.get(location.hash);
    if (id) document.getElementById(id).scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', segueix);
  window.addEventListener('pageshow', event => { if (!event.persisted) segueix(); });
  segueix();
})();

// La primera fila és la referència. Només s'ordenen els municipis veïns.
(function () {
  'use strict';
  const taula = document.querySelector('#veins table');
  if (!taula?.tHead || !taula.tBodies.length) return;
  const cos = taula.tBodies[0];
  const veins = Array.from(cos.querySelectorAll('tr[data-valors]:not(.fx-veins-propi)'), fila => ({
    fila,
    nom: fila.cells[0].textContent.trim(),
    valors: fila.dataset.valors.split(';').map(v => v === '' ? null : Number(v))
  }));
  if (veins.length < 2) return;
  const caps = Array.from(taula.tHead.rows[0].cells);
  const alfabet = new Intl.Collator('ca');
  const estat = document.createElement('span');
  estat.className = 'fx-veins-estat';
  estat.setAttribute('role', 'status');
  taula.before(estat);
  taula.classList.add('fx-veins-ordenable');
  caps[0].setAttribute('aria-sort', 'ascending');
  caps.forEach((cap, i) => {
    if (i && veins.every(v => v.valors[i - 1] === null)) return;
    const etiqueta = cap.firstChild;
    const nom = etiqueta.textContent.trim().replace(/(\D)(\d{4})$/, '$1 $2');
    const boto = document.createElement('button');
    boto.type = 'button';
    boto.setAttribute('aria-label', 'Ordena els veïns per ' + nom.toLowerCase());
    const fletxa = document.createElement('span');
    fletxa.setAttribute('aria-hidden', 'true');
    fletxa.textContent = i ? '↕' : '↑';
    cap.prepend(boto);
    boto.append(etiqueta, ' ', fletxa);
    if (!i) {
      const ajuda = document.createElement('span');
      ajuda.className = 'fx-veins-ordena';
      ajuda.textContent = 'Ordena els veïns';
      cap.prepend(ajuda);
    }
    boto.addEventListener('click', () => {
      const actual = cap.getAttribute('aria-sort');
      const asc = actual ? actual === 'descending' : i === 0;
      const signe = asc ? 1 : -1;
      veins.sort((a, b) => {
        const noms = alfabet.compare(a.nom, b.nom);
        if (!i) return signe * noms;
        const x = a.valors[i - 1], y = b.valors[i - 1];
        if (x === y) return noms;
        if (x === null) return 1;
        if (y === null) return -1;
        return signe * (x - y);
      });
      cos.append(...veins.map(v => v.fila));
      for (const altre of caps) {
        altre.removeAttribute('aria-sort');
        const icona = altre.querySelector('button [aria-hidden]');
        if (icona) icona.textContent = '↕';
      }
      cap.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
      fletxa.textContent = asc ? '↑' : '↓';
      estat.textContent = nom + (asc ? ', ordre ascendent' : ', ordre descendent');
    });
  });
})();
