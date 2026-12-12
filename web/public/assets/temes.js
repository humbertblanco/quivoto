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
  const primer = temes.keys().next().value;
  main.insertBefore(index, main.querySelector(':scope > .ullada') || primer);
  index.prepend(etiqueta, selector, opcions);
  main.classList.add('per-temes');
  const tornar = document.createElement('button');
  tornar.type = 'button';
  tornar.className = 'torna-temes';
  tornar.textContent = 'Tria un altre tema';
  tornar.addEventListener('click', () => {
    selector.focus({preventScroll:true});
    centra();
  });
  main.appendChild(tornar);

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
    tria.forEach((b, clau) => b.setAttribute('aria-pressed', String(clau === tema)));
    temes.forEach((clau, bloc) => bloc.classList.toggle('tema-ocult', tema !== 'tot' && tema !== clau));
    for (const a of enllacos) {
      const desti = document.getElementById(a.hash.slice(1));
      a.classList.toggle('tema-ocult', tema !== 'tot' && temes.get(desti) !== tema);
    }
    for (const grup of grups) {
      grup.classList.toggle('tema-ocult', !grup.querySelector('a:not(.tema-ocult)'));
    }
    index.scrollTop = 0;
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
