/* Una regidoria per punt. Només cal l'índex de noms i la fitxa del municipi triat. */
(function () {
  'use strict';
  const arrel = document.getElementById('historia');
  if (!arrel || !window.fetch) return;
  const camp = id => document.getElementById('temps-' + id);
  const tria = camp('muni'), cursor = camp('cursor'), seients = camp('seients');
  const detall = camp('detall') || document.createElement('details');
  const clau = camp('clau'), dades = camp('dades');
  const color = valor => /^#[0-9a-f]{6}$/i.test(valor) ? valor : '#8b8b8b';
  const es = document.documentElement.lang === 'es';
  const params = new URLSearchParams(location.search);
  detall.open = detall.isConnected && params.get('ple') === '1';
  const anys = Array.from({length: 12}, (_, i) => 1979 + i * 4);
  const anyUrl = Number(params.get('any'));
  if (anys.includes(anyUrl)) cursor.value = anyUrl;
  const cache = new Map();
  const play = camp('play'), titol = play.title;
  const compara = camp('compara'), segon = camp('segon'), triaSegon = camp('tria-segon');
  const etiqueta = clau?.textContent;
  const resum = detall.querySelector('summary'), titolResum = resum?.textContent;
  let torn = 0, municipi, historia, interval;
  let altre, errorSegon = false, tornSegon = 0;
  const comparant = () => triaSegon && !triaSegon.hidden;

  function atura() {
    clearInterval(interval);
    interval = undefined;
    play.setAttribute('aria-pressed', 'false');
    play.title = titol;
  }

  async function json(url) {
    const resposta = await fetch('/observatori/' + url);
    if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
    return resposta.json();
  }

  function avisa(text) {
    camp('estat').textContent = text;
    camp('estat').hidden = !text;
  }

  // Les posicions es reparteixen per angle. Cap agrupació per ideologia.
  function dibuixa(total, guanyats, colors) {
    if (total !== seients.childElementCount) {
      const punts = [];
      const arcs = total <= 7 ? [142] : total <= 19 ? [88, 146] : [59, 101, 143];
      const suma = arcs.reduce((a, b) => a + b);
      let acumulat = 0;
      for (const radi of arcs) {
        acumulat += radi;
        const n = Math.round(total * acumulat / suma) - punts.length;
        for (let i = 0; i < n; i++) {
          const angle = n === 1 ? Math.PI / 2 : Math.PI * i / (n - 1);
          const node = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          node.setAttribute('cx', 170 - Math.cos(angle) * radi);
          node.setAttribute('cy', 156 - Math.sin(angle) * radi);
          node.setAttribute('r', Math.min(18, 1.24 * suma / total, 161 - radi));
          punts.push({angle, node});
        }
      }
      seients.replaceChildren(...punts.sort((a, b) => a.angle - b.angle).map(p => p.node));
    }
    Array.from(seients.children).forEach((punt, i) => {
      const tinta = colors[i] || '#ffffff';
      const canvi = punt.getAttribute('fill') !== tinta;
      punt.setAttribute('fill', tinta);
      punt.classList.toggle('ple', i < guanyats);
      if (canvi && punt.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        punt.animate([{transform:'scale(.72)'}, {transform:'scale(1)'}], {duration:240, easing:'cubic-bezier(.2,0,.2,1)'});
      }
    });
  }

  function repartiment(ple, llista, n, total) {
    const altres = ple?.altres;
    const complet = Array.isArray(altres) && altres.every(g => Number.isInteger(g.regidories) && g.regidories > 0) &&
      altres.reduce((s, g) => s + g.regidories, n) === total;
    detall.hidden = !complet;
    const tinta = color(ple?.color);
    const colors = Array(n).fill(tinta);
    if (complet && detall.open) {
      const llegenda = document.createDocumentFragment();
      const grups = [{nom:llista, color:tinta, regidories:n}, ...altres];
      for (const [i, g] of grups.entries()) {
        const fila = document.createElement('li');
        const nom = document.createElement('span'), escons = document.createElement('b');
        nom.textContent = es && g.nom === 'Llistes locals' ? 'Listas locales' : g.nom;
        escons.textContent = g.regidories;
        fila.style.setProperty('--color-grup', color(g.color));
        fila.append(nom, escons);
        llegenda.append(fila);
        if (i > 0) colors.push(...Array(g.regidories).fill(color(g.color)));
      }
      camp('grups').replaceChildren(llegenda);
      camp('families').hidden = ple.per !== 'families';
      camp('llistes').hidden = ple.per !== 'candidatures';
    }
    dibuixa(total, n, colors);
  }

  // L'escala és el ple de cada municipi. Cada segment és una regidoria.
  function tira(node, n, total, tinta) {
    node.style.setProperty('--color-grup', tinta);
    if (node.childElementCount !== total) {
      node.replaceChildren(...Array.from({length:total}, () => document.createElement('i')));
    }
    Array.from(node.children).forEach((punt, i) => punt.classList.toggle('ple', i < n));
  }

  function pintaFila(fila, nom, sufix = '', missatge = '') {
    const llista = fila.guanyador, n = fila.guanyador_regidories, total = fila.regidories_ple;
    const valid = llista && Number.isInteger(n) && Number.isInteger(total) && total > 0 && total <= 100 && n >= 0 && n <= total;
    const unitat = total === 1 ? (es ? ' concejal' : ' regidor') : (es ? ' concejales' : ' regidors');
    const llegenda = camp('clau' + sufix);
    const barra = camp('tira' + sufix);
    const tinta = color(fila.ple?.color);
    if (llegenda) {
      llegenda.hidden = !valid && !comparant();
      llegenda.classList.toggle('sense-dades', !valid);
      llegenda.style.setProperty('--color-grup', tinta);
      llegenda.textContent = comparant() ? nom + (valid ? ' · ' + etiqueta : '') : etiqueta;
    }
    camp('partit' + sufix).textContent = valid ? llista : missatge || (es ? 'Sin datos' : 'Sense dades');
    camp('regidors' + sufix).textContent = valid ? n + ' de ' + total + unitat : '';
    if (barra) {
      barra.hidden = !comparant() || !valid;
      if (!barra.hidden) tira(barra, n, total, tinta);
    }
    if (!sufix) repartiment(valid ? fila.ple : null, llista, valid ? n : 0, valid ? total : 0);
  }

  function mostra() {
    const any = Number(cursor.value);
    camp('nom').textContent = municipi.nom;
    camp('any').textContent = any;
    camp('context').textContent = (comparant() ? '' : municipi.nom + ', ') + any + '. ';
    if (resum) resum.textContent = titolResum + (comparant() ? ' · ' + municipi.nom : '');
    pintaFila(historia.get(any) || {}, municipi.nom);
    if (compara) camp('parella').hidden = !comparant();
    if (comparant()) {
      const missatge = errorSegon ? (es ? 'No se pudo cargar' : 'No s’ha pogut carregar')
        : !altre ? (es ? 'Cargando…' : 'Carregant…') : '';
      pintaFila(altre?.historia.get(any) || {}, segon.selectedOptions[0].textContent, '-segon', missatge);
    }
    camp('menys').disabled = any === anys[0];
    camp('mes').disabled = any === anys[anys.length - 1];
    cursor.setAttribute('aria-valuetext', String(any));
    avisa('');
  }

  async function llegeix(slug) {
    if (!cache.has(slug)) {
      const d = await json('dades/m/' + slug + '.json?v=ple');
      if (d.municipi.slug !== slug || !Array.isArray(d.indicadors)) throw new Error('Fitxa');
      const files = new Map();
      for (const dada of d.indicadors) {
        if (!['guanyador','guanyador_regidories','regidories_ple'].includes(dada.clau)) continue;
        if (!files.has(dada.any)) files.set(dada.any, {ple:d.plens?.[dada.any]});
        files.get(dada.any)[dada.clau] = dada.valor;
      }
      cache.set(slug, {municipi:d.municipi, historia:files});
    }
    return cache.get(slug);
  }

  async function carregaSegon() {
    atura();
    const id = ++tornSegon;
    altre = null;
    errorSegon = false;
    if (historia) mostra();
    if (!comparant()) return;
    try {
      const fitxa = await llegeix(segon.value);
      if (id !== tornSegon) return;
      altre = fitxa;
    } catch (e) {
      if (id !== tornSegon) return;
      errorSegon = true;
    }
    if (historia) mostra();
  }

  function activaComparador(opcions) {
    if (!compara || opcions.length < 2) return;
    const amb = params.get('amb');
    const enllac = amb !== tria.value && opcions.some(m => m.s === amb);
    let anterior = tria.value;
    function prepara() {
      if (!segon.length) {
        const base = opcions.find(m => m.s === tria.value);
        const resta = opcions.filter(m => m !== base);
        // Primera proposta editable, amb un municipi de població semblant de la mateixa comarca.
        const veins = resta.filter(m => m.c === base.c);
        const conjunt = veins.length ? veins : resta;
        const proper = conjunt.reduce((a,b) => Math.abs(a.h - base.h) <= Math.abs(b.h - base.h) ? a : b);
        segon.append(...Array.from(tria.options, opt => new Option(opt.text, opt.value)));
        segon.value = enllac ? amb : proper.s;
      }
      if (segon.value === tria.value) segon.value = anterior;
      for (const opt of segon.options) opt.disabled = opt.value === tria.value;
    }
    function obre(actiu) {
      if (actiu) prepara();
      triaSegon.hidden = !actiu;
      compara.setAttribute('aria-expanded', String(actiu));
      carregaSegon();
    }
    compara.hidden = false;
    compara.addEventListener('click', () => obre(!comparant()));
    segon.addEventListener('change', carregaSegon);
    tria.addEventListener('change', () => {
      if (segon.length) {
        const canvi = segon.value === tria.value;
        prepara();
        if (canvi && comparant()) carregaSegon();
      }
      anterior = tria.value;
    });
    if (enllac) obre(true);
  }

  async function carrega() {
    atura();
    const id = ++torn;
    const slug = tria.value;
    historia = null;
    camp('grafic').hidden = true;
    camp('fitxa').href = '/observatori/m/' + slug + '/#historia';
    camp('fitxa').textContent = es ? 'Historial completo' : 'Historial complet';
    if (dades) {
      dades.href = '/observatori/m/' + slug + '/#tema-tot';
      dades.hidden = false;
    }
    avisa(es ? 'Cargando resultados…' : 'Carregant resultats…');
    try {
      const fitxa = await llegeix(slug);
      if (id !== torn) return;
      ({municipi, historia} = fitxa);
      mostra();
      camp('grafic').hidden = false;
    } catch (e) {
      if (id === torn) avisa(es ? 'No se han cargado los resultados. Consulta el historial completo.' :
        'No s’han carregat els resultats. Consulta l’historial complet.');
    }
  }

  async function inicia() {
    try {
      const dades = await json('cerca.json');
      const opcions = dades.mun.filter(m => /^[a-z0-9-]+$/.test(m.s));
      if (!opcions.length) throw new Error('Índex');
      const slug = params.get('municipi');
      const inicial = opcions.some(m => m.s === slug) ? slug : 'badalona';
      const grup = document.createDocumentFragment();
      for (const m of opcions) grup.appendChild(new Option(m.n, m.s, m.s === inicial, m.s === inicial));
      tria.appendChild(grup);
      camp('tria').hidden = false;
      tria.addEventListener('change', carrega);
      activaComparador(opcions);
      detall.addEventListener('toggle', () => { if (historia) { atura(); mostra(); } });
      cursor.addEventListener('input', () => { atura(); mostra(); });
      camp('menys').onclick = () => { atura(); cursor.stepDown(); mostra(); };
      camp('mes').onclick = () => { atura(); cursor.stepUp(); mostra(); };
      play.onclick = () => {
        if (interval !== undefined) return atura();
        if (cursor.value === cursor.max) {
          cursor.value = cursor.min;
          mostra();
        }
        play.setAttribute('aria-pressed', 'true');
        play.title = 'Pausa';
        interval = setInterval(() => {
          cursor.stepUp();
          mostra();
          if (cursor.value === cursor.max) atura();
        }, 1550);
      };
      document.addEventListener('visibilitychange', () => { if (document.hidden) atura(); });
      camp('copia').hidden = !navigator.clipboard;
      camp('copia').onclick = async () => {
        atura();
        const url = new URL(location.pathname, location.origin);
        url.searchParams.set('municipi', municipi.slug);
        if (comparant()) url.searchParams.set('amb', segon.value);
        url.searchParams.set('any', cursor.value);
        if (detall.open && !detall.hidden) url.searchParams.set('ple', '1');
        url.hash = 'historia';
        try {
          await navigator.clipboard.writeText(url.href);
          avisa(es ? 'Enlace copiado' : 'Enllaç copiat');
        } catch (e) {
          avisa(url.href);
        }
      };
      await carrega();
    } catch (e) {
      avisa(es ? 'No se ha podido cargar la lista de municipios.' : 'No s’ha pogut carregar la llista de municipis.');
    }
  }

  if ('IntersectionObserver' in window && location.hash !== '#historia') {
    const observador = new IntersectionObserver(entrades => {
      if (entrades.some(e => e.isIntersecting)) {
        observador.disconnect();
        inicia();
      }
    }, {rootMargin:'500px'});
    observador.observe(arrel);
  } else inicia();
})();
