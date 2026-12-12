/* Una regidoria per punt. Només cal l'índex de noms i la fitxa del municipi triat. */
(function () {
  'use strict';
  const arrel = document.getElementById('historia');
  if (!arrel || !window.fetch) return;
  const camp = id => document.getElementById('temps-' + id);
  const tria = camp('muni'), cursor = camp('cursor'), seients = camp('seients');
  const es = document.documentElement.lang === 'es';
  const params = new URLSearchParams(location.search);
  const anys = Array.from({length: 12}, (_, i) => 1979 + i * 4);
  const anyUrl = Number(params.get('any'));
  if (anys.includes(anyUrl)) cursor.value = anyUrl;
  const cache = new Map();
  const play = camp('play'), titol = play.title;
  let torn = 0, municipi, historia, interval;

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
  function dibuixa(total, guanyats) {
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
      const canvi = punt.classList.contains('ple') !== (i < guanyats);
      punt.classList.toggle('ple', i < guanyats);
      if (canvi && punt.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        punt.animate([{transform:'scale(.72)'}, {transform:'scale(1)'}], {duration:240, easing:'cubic-bezier(.2,0,.2,1)'});
      }
    });
  }

  function mostra() {
    const any = Number(cursor.value);
    const fila = historia.get(any) || {};
    const llista = fila.guanyador, n = fila.guanyador_regidories, total = fila.regidories_ple;
    const valid = llista && Number.isInteger(n) && Number.isInteger(total) && total > 0 && total <= 100 && n >= 0 && n <= total;
    dibuixa(valid ? total : 0, valid ? n : 0);
    camp('nom').textContent = municipi.nom;
    camp('any').textContent = any;
    camp('context').textContent = municipi.nom + ', ' + any + '. ';
    camp('partit').textContent = valid ? llista : (es ? 'Sin datos' : 'Sense dades');
    const unitat = total === 1 ? (es ? ' concejal' : ' regidor') : (es ? ' concejales' : ' regidors');
    camp('regidors').textContent = valid ? n + ' de ' + total + unitat : '';
    camp('menys').disabled = any === anys[0];
    camp('mes').disabled = any === anys[anys.length - 1];
    cursor.setAttribute('aria-valuetext', String(any));
    avisa('');
  }

  async function carrega() {
    atura();
    const id = ++torn;
    const slug = tria.value;
    camp('grafic').hidden = true;
    camp('fitxa').href = '/observatori/m/' + slug + '/#historia';
    camp('fitxa').textContent = es ? 'Historial completo' : 'Historial complet';
    avisa(es ? 'Cargando resultados…' : 'Carregant resultats…');
    try {
      if (!cache.has(slug)) {
        const d = await json('dades/m/' + slug + '.json');
        if (d.municipi.slug !== slug || !Array.isArray(d.indicadors)) throw new Error('Fitxa');
        const files = new Map();
        for (const dada of d.indicadors) {
          if (!['guanyador','guanyador_regidories','regidories_ple'].includes(dada.clau)) continue;
          if (!files.has(dada.any)) files.set(dada.any, {});
          files.get(dada.any)[dada.clau] = dada.valor;
        }
        cache.set(slug, {municipi:d.municipi, historia:files});
      }
      if (id !== torn) return;
      ({municipi, historia} = cache.get(slug));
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
        url.searchParams.set('any', cursor.value);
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
