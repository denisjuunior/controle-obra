/* Controle de Obra — peças de interface (sem onclick inline: tudo por JavaScript). */
(function () {
  'use strict';
  var CO = window.CO = window.CO || {}, UI = CO.UI = {};

  /** h('div', { class:'x', onclick: fn, style:{...}, dataset:{...} }, filhos...) */
  UI.h = function (tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === undefined || v === null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el[k] = v;
      else if (k === 'value') el.value = v;
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) UI.anexar(el, arguments[i]);
    return el;
  };
  UI.anexar = function (el, f) {
    if (f === null || f === undefined || f === false) return;
    if (Array.isArray(f)) f.forEach(function (x) { UI.anexar(el, x); });
    else el.appendChild(f.nodeType ? f : document.createTextNode(String(f)));
  };
  var h = UI.h;

  var ICONES = {
    painel: '<path d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z" fill="currentColor"/>',
    lanc: '<path d="M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8h6M9 12h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    precos: '<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11 8v6M9 10h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    cad: '<path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    mais: '<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>',
    busca: '<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    mais2: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    seta: '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    orc: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    caixa: '<path d="M3 10l9-6 9 6M5 10v9M19 10v9M9 19v-6M15 19v-6M3 19h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    fotos: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M4 17l5-4 4 3 3-2 4 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    rel: '<path d="M7 3h8l4 4v14H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 12h6M10 16h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    cano: '<path d="M3 8h8a3 3 0 0 1 3 3v2a3 3 0 0 0 3 3h4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="3" cy="8" r="1.4" fill="currentColor"/><circle cx="21" cy="16" r="1.4" fill="currentColor"/><path d="M15 4l-2 3M19 5l-3 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    comp: '<path d="M4 6h7v12H4zM13 6h7v12h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 10h3M6 14h3M15 10h3M15 14h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    faisca: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" fill="currentColor"/>'
  };
  UI.icone = function (nome, tam) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (tam) { s.setAttribute('width', tam); s.setAttribute('height', tam); }
    s.innerHTML = ICONES[nome] || '';
    return s;
  };

  // ---------------------------------------------------------- avisos
  var tTimer = null;
  UI.toast = function (msg, tipo) {
    var antigo = document.querySelector('.toast'); if (antigo) antigo.remove();
    var el = h('div', { class: 'toast' + (tipo === 'er' ? ' er' : ''), role: 'status' }, msg);
    document.body.appendChild(el);
    clearTimeout(tTimer); tTimer = setTimeout(function () { el.remove(); }, tipo === 'er' ? 6000 : 3000);
  };
  UI.carregando = function (texto) {
    var el = h('div', { class: 'carregando', role: 'alert' }, h('div', { class: 'gira' }), h('div', null, texto || 'Aguarde…'));
    document.body.appendChild(el);
    return { fechar: function () { el.remove(); }, texto: function (t) { el.lastChild.textContent = t; } };
  };

  // ---------------------------------------------------------- janela (folha)
  UI.folha = function (titulo, miolo, opcoes) {
    opcoes = opcoes || {};
    var fundo = h('div', { class: 'fundo' }), api = {};
    var x = h('button', { class: 'x', type: 'button', 'aria-label': 'Fechar', onclick: function () { api.tentarFechar(); } }, '✕');
    var corpo = h('div', { class: 'miolo' }, miolo);
    var pe = opcoes.pe ? h('div', { class: 'pe' }, opcoes.pe) : null;
    var folha = h('div', { class: 'folha', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, h('div', { class: 'cab' }, h('h2', null, titulo), x), corpo, pe);
    fundo.appendChild(folha);
    fundo.addEventListener('mousedown', function (e) { if (e.target === fundo) api.tentarFechar(); });
    function tecla(e) { var todos = document.querySelectorAll('.fundo'); if (e.key === 'Escape' && todos[todos.length - 1] === fundo) api.tentarFechar(); }
    document.addEventListener('keydown', tecla);
    api.el = folha; api.corpo = corpo; api.pe = pe;
    api.fechar = function () { document.removeEventListener('keydown', tecla); fundo.remove(); if (opcoes.aoFechar) opcoes.aoFechar(); };
    api.tentarFechar = function () {
      if (opcoes.confirmarSaida && opcoes.confirmarSaida()) { UI.confirmar('Descartar o que você digitou?', 'Descartar').then(function (ok) { if (ok) api.fechar(); }); }
      else api.fechar();
    };
    document.body.appendChild(fundo);
    return api;
  };
  UI.confirmar = function (texto, rotulo, perigo) {
    return new Promise(function (ok) {
      var f;
      var sim = h('button', { class: 'btn' + (perigo ? ' perigo' : ''), type: 'button', onclick: function () { ok(true); f.fechar(); } }, rotulo || 'Confirmar');
      var nao = h('button', { class: 'btn sec', type: 'button', onclick: function () { ok(false); f.fechar(); } }, 'Cancelar');
      f = UI.folha('Confirmar', h('div', { style: { fontSize: '15px', lineHeight: 1.5 } }, texto), { pe: [nao, sim], aoFechar: function () { ok(false); } });
    });
  };

  // ---------------------------------------------------------- campos
  UI.campo = function (rotulo, controle, extra) {
    var id = 'c' + Math.random().toString(36).slice(2, 8);
    controle.id = controle.id || id;
    return h('div', { class: 'campo' + (extra ? ' ' + extra : '') }, h('label', { for: controle.id }, rotulo), controle);
  };
  UI.select = function (opcoes, valor, vazio) {
    var s = h('select');
    if (vazio !== undefined) s.appendChild(h('option', { value: '' }, vazio));
    opcoes.forEach(function (o) { var v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o; s.appendChild(h('option', { value: v }, t)); });
    s.value = valor == null ? '' : valor;
    if (s.value !== (valor == null ? '' : String(valor)) && valor) { s.appendChild(h('option', { value: valor }, valor)); s.value = valor; }
    return s;
  };
  /** campo de moeda com máscara (centavos) */
  UI.moeda = function (valor, aoMudar) {
    var i = h('input', { type: 'text', inputmode: 'numeric', class: 'moeda', autocomplete: 'off', placeholder: '0,00' });
    i.value = CO.U.numParaMoeda(valor);
    i.addEventListener('input', function () { i.value = CO.U.moedaDigitos(i.value); if (aoMudar) aoMudar(CO.U.moedaParaNum(i.value)); });
    i.valorNum = function () { return CO.U.moedaParaNum(i.value); };
    i.definir = function (n) { i.value = CO.U.numParaMoeda(n); };
    return i;
  };
  UI.datalist = function (id, valores) {
    var d = h('datalist', { id: id });
    valores.forEach(function (v) { d.appendChild(h('option', { value: v })); });
    return d;
  };

  // ---------------------------------------------------------- arquivos (foto/PDF) → base64
  /** Lê um arquivo; imagens grandes são reduzidas (lado maior 1800 px, JPEG 0.85). Devolve { nome, mime, base64 } */
  UI.lerArquivo = function (file, maxLado) {
    return new Promise(function (ok, erro) {
      if (!file) return erro(new Error('Nenhum arquivo.'));
      var mime = file.type || '';
      if (mime === 'application/pdf') {
        if (file.size > 9 * 1024 * 1024) return erro(new Error('PDF maior que 9 MB.'));
        var r = new FileReader();
        r.onload = function () { ok({ nome: file.name, mime: mime, base64: String(r.result).split(',')[1] }); };
        r.onerror = function () { erro(new Error('Não consegui ler o arquivo.')); };
        r.readAsDataURL(file); return;
      }
      if (!/^image\//.test(mime) && !/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '')) return erro(new Error('Envie uma foto, print ou PDF.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = maxLado || 1800, w = img.naturalWidth, hh = img.naturalHeight, esc = Math.min(1, max / Math.max(w, hh));
        var c = document.createElement('canvas'); c.width = Math.round(w * esc); c.height = Math.round(hh * esc);
        var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var nome = (file.name || 'foto').replace(/\.[a-z0-9]+$/i, '') + '.jpg';
        ok({ nome: nome, mime: 'image/jpeg', base64: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
      };
      img.onerror = function () { URL.revokeObjectURL(url); erro(new Error(/hei[cf]/i.test((file.name || '') + mime) ? 'Este formato de foto (HEIC) o navegador não abre. Use o botão Tirar foto, ou mude a câmera para o formato mais compatível (JPG).' : 'Não consegui abrir a imagem.')); };
      img.src = url;
    });
  };
  /** Abre o seletor de arquivo/câmera. Devolve Promise<File|null> */
  UI.escolherArquivo = function (aceita, varios, camera) {
    return new Promise(function (ok) {
      var i = h('input', { type: 'file', accept: aceita || 'image/*,application/pdf', style: { display: 'none' } });
      if (varios) i.multiple = true;
      if (camera) i.setAttribute('capture', 'environment');   // abre a câmera do celular direto
      i.onchange = function () { ok(varios ? Array.prototype.slice.call(i.files || []) : (i.files && i.files[0] || null)); i.remove(); };
      document.body.appendChild(i); i.click();
    });
  };
  /** Pergunta de onde vem a foto: câmera agora ou galeria. Devolve Promise<File[]> (ou File, se !varios). */
  UI.fonteFoto = function (varios, comPdf) {
    return new Promise(function (ok) {
      var f;
      var pega = function (cam) { return function () { var p = UI.escolherArquivo('image/*', cam ? false : varios, cam); f.fechar(); p.then(function (r) { ok(varios ? (Array.isArray(r) ? r : (r ? [r] : [])) : r); }); }; };
      f = UI.folha('Adicionar foto', [
        h('div', { style: { display: 'grid', gap: '10px' } },
          h('button', { class: 'btn', type: 'button', onclick: pega(true) }, UI.icone('cam', 20), ' Tirar foto agora'),
          h('button', { class: 'btn sec', type: 'button', onclick: pega(false) }, varios ? 'Escolher da galeria (várias)' : 'Escolher da galeria'),
          comPdf ? h('button', { class: 'btn sec', type: 'button', onclick: function () { var p = UI.escolherArquivo('application/pdf,image/*'); f.fechar(); p.then(ok); } }, 'Escolher PDF ou arquivo') : null)
      ]);
    });
  };
})();
