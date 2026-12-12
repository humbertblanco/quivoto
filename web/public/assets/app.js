/* quivoto — landing. Avís per correu.
   Sense JS el formulari continua funcionant (POST normal cap a /api/subscribe.php). */
(function () {
  'use strict';

  var formularis = document.querySelectorAll('form[data-idioma]');
  if (!formularis.length || !window.fetch) return;
  var textOk = document.documentElement.lang === 'es' ? '¡Hecho! Nos vemos pronto.' : 'Fet! Ens veiem aviat.';
  var textError = document.documentElement.lang === 'es' ? 'No ha funcionado. Inténtalo otra vez.' : 'No ha funcionat. Torna-ho a provar.';

  Array.prototype.forEach.call(formularis, function (form) {
  var resposta = form.querySelector('.resposta');
  var boto = form.querySelector('button[type=submit]');
  form.addEventListener('submit', function (ev) {
    if (!form.checkValidity()) return;          // deixem que el navegador avisi
    ev.preventDefault();
    boto.disabled = true;
    resposta.className = 'resposta';
    resposta.textContent = '…';

    fetch(form.action, {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      body: new FormData(form)
    })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (d) {
        if (d && d.ok) {
          resposta.className = 'resposta ok';
          resposta.textContent = d.missatge || textOk;
          form.reset();
        } else {
          resposta.className = 'resposta error';
          resposta.textContent = (d && d.missatge) || textError;
        }
      })
      .catch(function () {
        resposta.className = 'resposta error';
        resposta.textContent = textError;
      })
      .finally(function () { boto.disabled = false; });
  });
  });
})();
