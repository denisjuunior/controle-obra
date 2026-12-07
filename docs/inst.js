/* Controle de Obra — Mapa de instalações: marque na foto onde passa cada cano/fio (antes de fechar a parede) e consulte depois "posso furar aqui?". */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var NS = 'http://www.w3.org/2000/svg';
  var TIPOS = { agua_fria: ['Água fria', '#1971C2'], agua_quente: ['Água quente', '#E03131'], esgoto: ['Esgoto', '#8D6E63'], eletrica: ['Elétrica', '#F08C00'], gas: ['Gás', '#2F9E44'], outro: ['Outro', '#7048E8'] };
  function svg(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }
  function miniatura(id, tam) { return id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (tam || 400) : ''; }
  function geom(r) { try { return JSON.parse(r.geometria || '{}'); } catch (e) { return {}; } }
  var AVISO = 'Tire a foto de frente para a parede, sem inclinar, e deixe aparecer algo de medida conhecida (trena, azulejo, tijolo). A precisão depende disso: use como guia e, na dúvida, confirme com detector de tubulação.';

  CO.paginas.inst = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Mapa de instalações', 'Onde passa cada cano e fio', h('button', { class: 'btn sec peq', type: 'button', onclick: function () { CO.irPara('ferr'); } }, 'Voltar')));
      tela.appendChild(h('div', { class: 'aviso az' }, AVISO));
      tela.appendChild(h('button', { class: 'btn', type: 'button', onclick: novo }, UI.icone('cam', 18), 'Nova marcação (tirar foto)'));
      self.corpo = h('div', { class: 'galeria' }); tela.appendChild(self.corpo); self.lista();
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) this.lista(); },
    lista: function () {
      var c = this.corpo; c.innerHTML = '';
      var regs = U.ativos(Store.db.instalacoes).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; });
      if (!regs.length) { c.className = ''; c.appendChild(h('div', { class: 'vazio' }, 'Nenhuma marcação ainda. Fotografe a parede ANTES de fechar e marque os canos.')); return; }
      c.className = 'galeria';
      regs.forEach(function (r) {
        var img = r.anotada_id ? h('img', { src: miniatura(r.anotada_id, 400), alt: r.parede || r.comodo || 'Instalação', loading: 'lazy' }) : null;
        if (img) img.onerror = function () { img.replaceWith(h('div', { class: 'sem-img' }, UI.icone('cano', 28))); };
        c.appendChild(h('button', { class: 'foto', type: 'button', onclick: function () { ver(r); } }, img || h('div', { class: 'sem-img' }, UI.icone('cano', 28)), h('div', { class: 'leg' }, h('b', null, [r.comodo, r.parede].filter(Boolean).join(' · ') || 'Sem nome'), h('span', null, U.fmtDataCurta(r.data)))));
      });
    }
  };

  // ---------------------------------------------------------------- resultado de "posso furar aqui?"
  function textoFuro(res, pt, g) {
    var onde = g.origem ? ' (a ' + U.fmtNum(U.pxParaCm(pt, g).x, 0) + ' cm da esquerda e ' + U.fmtNum(U.pxParaCm(pt, g).y, 0) + ' cm do chão)' : '';
    if (res.distCm === null) return { cls: 'av', t: 'Nenhum trajeto marcado nesta foto.' };
    var nome = (TIPOS[res.trajeto.tipo] || TIPOS.outro)[0].toLowerCase();
    if (res.seguro) return { cls: 'ok', t: 'Livre pelo que foi marcado: o ponto' + onde + ' fica a ' + U.fmtNum(res.distCm, 0) + ' cm do ' + (res.trajeto.rotulo ? res.trajeto.rotulo : 'tubo de ' + nome) + ' mais próximo. Mesmo assim, use detector antes de furar fundo.' };
    return { cls: 'er', t: 'NÃO FURE aqui: o ponto' + onde + ' está a só ' + U.fmtNum(res.distCm, 0) + ' cm de ' + (res.trajeto.rotulo ? res.trajeto.rotulo : 'tubo de ' + nome) + '. Afaste pelo menos ' + 'a margem escolhida.' };
  }

  // ---------------------------------------------------------------- ver uma marcação salva
  function ver(r) {
    var g = geom(r), margem = 15, marcador = null, d;
    var img = r.anotada_id ? h('img', { src: miniatura(r.anotada_id, 1600), alt: 'Mapa', style: { width: '100%', display: 'block', borderRadius: '10px', background: 'var(--fundo2)' } }) : null;
    var saida = h('div', { class: 'aviso az' }, 'Toque na foto onde você quer furar para saber a distância até o cano.');
    var wrap = h('div', { style: { position: 'relative' } }, img);
    if (img) {
      img.onerror = function () { wrap.replaceChildren(h('div', { class: 'aviso av' }, 'Não consegui carregar a imagem aqui. Use "Abrir imagem" abaixo.')); };
      wrap.addEventListener('click', function (e) {
        if (!g.cmPorPx) return;
        var b = img.getBoundingClientRect(), pt = { x: (e.clientX - b.left) / b.width * g.w, y: (e.clientY - b.top) / b.height * g.h };
        var res = U.checarFuro(pt, g, margem), t = textoFuro(res, pt, g);
        saida.className = 'aviso ' + t.cls; saida.textContent = t.t;
        if (marcador) marcador.remove();
        marcador = h('div', { style: { position: 'absolute', left: (pt.x / g.w * 100) + '%', top: (pt.y / g.h * 100) + '%', width: '22px', height: '22px', marginLeft: '-11px', marginTop: '-11px', borderRadius: '50%', border: '3px solid ' + (res.seguro ? '#2F9E44' : '#E03131'), background: 'rgba(255,255,255,.5)', pointerEvents: 'none' } });
        wrap.appendChild(marcador);
      });
    }
    var mg = UI.select([{ v: 10, t: '10 cm' }, { v: 15, t: '15 cm' }, { v: 20, t: '20 cm' }], 15); mg.onchange = function () { margem = Number(mg.value); };
    var legenda = (g.trajetos || []).map(function (t) { var cm = 0; for (var i = 0; i < t.pontos.length - 1; i++) cm += Math.hypot(t.pontos[i + 1].x - t.pontos[i].x, t.pontos[i + 1].y - t.pontos[i].y) * g.cmPorPx; return h('div', { class: 'sub2' }, h('span', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: (TIPOS[t.tipo] || TIPOS.outro)[1], marginRight: '6px' } }), (t.rotulo || (TIPOS[t.tipo] || TIPOS.outro)[0]) + ' · ' + U.fmtNum(cm, 0) + ' cm de trajeto'); });
    var alertas = String(r.alertas || '').split('\n').filter(Boolean);
    var excluir = h('button', { class: 'btn perigo', type: 'button', onclick: function () { UI.confirmar('Remover esta marcação da lista? As imagens continuam na pasta do Drive.', 'Remover', true).then(function (ok) { if (ok) { Store.excluir('instalacoes', r.id); d.fechar(); UI.toast('Removida.'); } }); } }, 'Remover');
    d = UI.folha([r.comodo, r.parede].filter(Boolean).join(' · ') || 'Mapa de instalações', [wrap, h('div', { class: 'linha2' }, UI.campo('Margem de segurança', mg), h('div')), saida, h('div', { style: { display: 'grid', gap: '4px' } }, legenda),
      r.descricao ? h('div', { class: 'sub2' }, r.descricao) : null, alertas.length ? h('div', { class: 'aviso av' }, h('b', null, 'A IA viu na foto:'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, alertas.map(function (a) { return h('li', null, a); }))) : null,
      h('div', { class: 'sub2' }, 'Tubos e fios podem fazer curvas que não aparecem na foto. Margem recomendada: 15 cm de qualquer trajeto marcado.'),
      r.anotada_url ? h('a', { class: 'btn sec peq', href: r.anotada_url, target: '_blank', rel: 'noopener', style: { justifySelf: 'start' } }, 'Abrir imagem') : null], { pe: [excluir] });
  }

  // ---------------------------------------------------------------- nova marcação
  function novo() {
    UI.escolherArquivo('image/*').then(function (f) {
      if (!f) return;
      var c = UI.carregando('Abrindo a foto…');
      UI.lerArquivo(f, 1600).then(function (a) {
        var im = new Image();
        im.onload = function () { c.fechar(); editor(a, im.naturalWidth, im.naturalHeight); };
        im.onerror = function () { c.fechar(); UI.toast('Não consegui abrir a imagem.', 'er'); };
        im.src = 'data:image/jpeg;base64,' + a.base64;
      }, function (e) { c.fechar(); UI.toast(e.message, 'er'); });
    });
  }

  function editor(arq, W, H) {
    var g = { w: W, h: H, cmPorPx: 0, origem: null, escala: null, trajetos: [] };
    var modo = 'escala', tipo = 'agua_fria', pend = [], atual = null, ia = null, margem = 15, zoom = 1, marcFuro = null;
    var raiz = h('div', { class: 'mapa-tela' });
    var wrap = h('div', { class: 'mapa-wrap' }), img = h('img', { src: 'data:image/jpeg;base64,' + arq.base64, alt: 'Foto da parede', draggable: false });
    var sv = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mapa-svg', preserveAspectRatio: 'xMidYMid meet' });
    wrap.appendChild(img); wrap.appendChild(sv);
    var area = h('div', { class: 'mapa-area' }, wrap);
    var dica = h('div', { class: 'mapa-dica' }), info = h('div', { class: 'mapa-info' });
    var raioPt = Math.max(5, Math.round(W / 140));

    function ponto(p, cor, r) { sv.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r || raioPt, fill: cor, stroke: '#fff', 'stroke-width': Math.max(1.5, raioPt / 3) })); }
    function rotulo(p, txt, cor) {
      var t = svg('text', { x: p.x + raioPt * 1.6, y: p.y - raioPt * 1.2, fill: cor, 'font-size': Math.max(14, Math.round(W / 45)), 'font-weight': 800, stroke: '#fff', 'stroke-width': Math.max(3, W / 300), 'paint-order': 'stroke' }); t.textContent = txt; sv.appendChild(t);
    }
    function desenhar() {
      sv.innerHTML = '';
      if (g.escala) { sv.appendChild(svg('line', { x1: g.escala.a.x, y1: g.escala.a.y, x2: g.escala.b.x, y2: g.escala.b.y, stroke: '#12B886', 'stroke-width': raioPt / 1.5, 'stroke-dasharray': raioPt * 1.5 + ' ' + raioPt })); ponto(g.escala.a, '#12B886'); ponto(g.escala.b, '#12B886'); rotulo(g.escala.b, g.escala.cm + ' cm', '#0B8F6A'); }
      else pend.forEach(function (p) { ponto(p, '#12B886'); });
      if (g.origem) { ponto(g.origem, '#212529', raioPt * 1.3); rotulo(g.origem, '0,0', '#212529'); }
      g.trajetos.concat(atual ? [atual] : []).forEach(function (t) {
        var cor = (TIPOS[t.tipo] || TIPOS.outro)[1];
        if (t.pontos.length > 1) sv.appendChild(svg('polyline', { points: t.pontos.map(function (p) { return p.x + ',' + p.y; }).join(' '), fill: 'none', stroke: cor, 'stroke-width': raioPt * 0.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.85 }));
        t.pontos.forEach(function (p) { ponto(p, cor); if (g.cmPorPx && g.origem) { var c = U.pxParaCm(p, g); rotulo(p, U.fmtNum(c.x, 0) + ' · ' + U.fmtNum(c.y, 0), cor); } });
      });
      if (marcFuro) { sv.appendChild(svg('circle', { cx: marcFuro.pt.x, cy: marcFuro.pt.y, r: raioPt * 1.8, fill: 'rgba(255,255,255,.45)', stroke: marcFuro.ok ? '#2F9E44' : '#E03131', 'stroke-width': raioPt / 1.2 })); }
    }
    function atualizarTexto() {
      var passos = { escala: g.escala ? '1. Escala definida (' + g.escala.cm + ' cm). Toque em "Refazer" para mudar.' : '1. Toque nas DUAS pontas de algo que você sabe a medida (ex.: a trena, um azulejo, a largura da parede).',
        origem: g.origem ? '2. Canto definido. Toque de novo para mudar.' : '2. Toque no canto de baixo à ESQUERDA da parede (onde o chão encontra a parede) — será o ponto 0,0.',
        tubo: '3. Escolha o tipo e toque ao longo do cano/fio, de ponto em ponto (mais pontos nas curvas). "Concluir trajeto" para marcar outro.',
        furo: 'Toque onde você quer furar. Vou dizer a distância até o cano marcado mais próximo.' };
      dica.textContent = passos[modo];
      info.innerHTML = '';
      g.trajetos.forEach(function (t, i) { var cm = 0; for (var k = 0; k < t.pontos.length - 1; k++) cm += Math.hypot(t.pontos[k + 1].x - t.pontos[k].x, t.pontos[k + 1].y - t.pontos[k].y) * g.cmPorPx; info.appendChild(h('div', { class: 'sub2' }, h('span', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: (TIPOS[t.tipo] || TIPOS.outro)[1], marginRight: '6px' } }), (t.rotulo || (TIPOS[t.tipo] || TIPOS.outro)[0]) + ' · ' + t.pontos.length + ' pontos' + (g.cmPorPx ? ' · ' + U.fmtNum(cm, 0) + ' cm' : ''))); });
      barraModos.querySelectorAll('button[data-m]').forEach(function (b) { b.classList.toggle('on', b.dataset.m === modo); });
      cabTubo.style.display = modo === 'tubo' ? 'flex' : 'none'; cabFuro.style.display = modo === 'furo' ? 'flex' : 'none';
    }
    function pedirDistancia() {
      var cm = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ex.: 60', autofocus: true }), f;
      var ok = h('button', { class: 'btn', type: 'button', onclick: function () {
        var v = U.parseNum(cm.value); if (!(v > 0)) { UI.toast('Informe a medida real em cm.', 'er'); return; }
        var px = Math.hypot(pend[1].x - pend[0].x, pend[1].y - pend[0].y); if (px < 5) { UI.toast('Os dois pontos estão muito juntos. Refaça.', 'er'); pend = []; f.fechar(); desenhar(); return; }
        g.escala = { a: pend[0], b: pend[1], cm: v }; g.cmPorPx = v / px; pend = []; f.fechar(); modo = g.origem ? 'tubo' : 'origem'; desenhar(); atualizarTexto();
      } }, 'Definir escala');
      f = UI.folha('Quanto mede esse trecho?', [h('div', { class: 'sub2' }, 'Informe a medida REAL, em centímetros, entre os dois pontos que você tocou.'), UI.campo('Medida real (cm)', cm)], { pe: [h('button', { class: 'btn sec', type: 'button', onclick: function () { pend = []; f.fechar(); desenhar(); } }, 'Cancelar'), ok], aoFechar: function () { if (!g.escala) { pend = []; desenhar(); } } });
      setTimeout(function () { cm.focus(); }, 80);
    }
    sv.addEventListener('click', function (e) {
      var m = sv.getScreenCTM(); if (!m) return; var P = sv.createSVGPoint(); P.x = e.clientX; P.y = e.clientY; var q = P.matrixTransform(m.inverse());
      var pt = { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 };
      if (pt.x < 0 || pt.y < 0 || pt.x > W || pt.y > H) return;
      if (modo === 'escala') { if (g.escala) return; pend.push(pt); desenhar(); if (pend.length === 2) pedirDistancia(); }
      else if (modo === 'origem') { g.origem = pt; modo = g.escala ? 'tubo' : 'escala'; desenhar(); atualizarTexto(); }
      else if (modo === 'tubo') { if (!g.cmPorPx) { UI.toast('Defina a escala primeiro (passo 1).', 'er'); modo = 'escala'; atualizarTexto(); return; } if (!atual) atual = { tipo: tipo, rotulo: rotuloIn.value.trim(), pontos: [] }; atual.pontos.push(pt); desenhar(); }
      else if (modo === 'furo') { var res = U.checarFuro(pt, g, margem), t = textoFuro(res, pt, g); marcFuro = { pt: pt, ok: res.seguro }; resFuro.className = 'aviso ' + t.cls; resFuro.textContent = t.t; desenhar(); }
    });
    function concluir() { if (atual && atual.pontos.length >= 2) { g.trajetos.push(atual); } else if (atual) UI.toast('Um trajeto precisa de pelo menos 2 pontos.', 'er'); atual = null; rotuloIn.value = ''; desenhar(); atualizarTexto(); }

    // barra de modos
    var barraModos = h('div', { class: 'mapa-barra' });
    [['escala', '1 Escala'], ['origem', '2 Canto'], ['tubo', '3 Cano'], ['furo', 'Posso furar?']].forEach(function (m) { barraModos.appendChild(h('button', { type: 'button', 'data-m': m[0], onclick: function () { if (m[0] === 'furo' && !(g.cmPorPx && g.trajetos.length)) { UI.toast('Marque a escala e pelo menos um cano antes.', 'er'); return; } if (m[0] === 'escala' && g.escala) { g.escala = null; g.cmPorPx = 0; pend = []; } if (modo === 'tubo') concluir(); modo = m[0]; marcFuro = null; desenhar(); atualizarTexto(); } }, m[1])); });
    var tipoSel = UI.select(Object.keys(TIPOS).map(function (k) { return { v: k, t: TIPOS[k][0] }; }), tipo); tipoSel.onchange = function () { tipo = tipoSel.value; if (atual) atual.tipo = tipo; desenhar(); };
    var rotuloIn = h('input', { type: 'text', placeholder: 'Nome (ex.: ponto da pia)', style: { flex: 1, minWidth: 0 } });
    var cabTubo = h('div', { class: 'mapa-sub' }, tipoSel, rotuloIn, h('button', { class: 'btn peq', type: 'button', onclick: concluir }, 'Concluir trajeto'), h('button', { class: 'btn sec peq', type: 'button', onclick: function () { if (atual && atual.pontos.length) { atual.pontos.pop(); if (!atual.pontos.length) atual = null; } else g.trajetos.pop(); desenhar(); atualizarTexto(); } }, 'Desfazer'));
    var resFuro = h('div', { class: 'aviso az', style: { flex: 1 } }, 'Toque na foto.');
    var mg = UI.select([{ v: 10, t: 'Margem 10 cm' }, { v: 15, t: 'Margem 15 cm' }, { v: 20, t: 'Margem 20 cm' }], 15); mg.onchange = function () { margem = Number(mg.value); };
    var cabFuro = h('div', { class: 'mapa-sub', style: { flexDirection: 'column', alignItems: 'stretch' } }, mg, resFuro);

    // topo
    var zoomBt = function (d) { return h('button', { class: 'btn sec peq', type: 'button', onclick: function () { zoom = Math.max(1, Math.min(3, zoom + d)); wrap.style.width = (zoom * 100) + '%'; } }, d > 0 ? '＋' : '－'); };
    var verIA = h('button', { class: 'btn sec peq', type: 'button', onclick: function () {
      var c = UI.carregando('A IA está olhando a foto…');
      Store.ia('ia_parede', { mime: arq.mime, base64: arq.base64 }).then(function (r) {
        c.fechar(); ia = r.dados; var el = [];
        (ia.elementos || []).forEach(function (x) { el.push(h('li', null, (TIPOS[x.tipo] || TIPOS.outro)[0] + ': ' + x.descricao + ' (certeza ' + x.certeza + ')')); });
        UI.folha('O que a IA viu', [h('ul', { style: { margin: 0, paddingLeft: '18px' } }, el.length ? el : [h('li', null, 'Nada identificado com clareza.')]), h('div', { class: 'aviso ' + (ia.frontal && ia.referencia_visivel ? 'ok' : 'av') }, (ia.frontal ? 'Foto de frente: ok. ' : 'A foto parece inclinada — meça de frente. ') + (ia.referencia_visivel ? 'Há objeto de medida visível.' : 'Não vi trena/azulejo de medida conhecida: use um trecho que você mediu.')), (ia.dicas || []).length ? h('ul', { style: { paddingLeft: '18px' } }, ia.dicas.map(function (d) { return h('li', null, d); })) : null, h('div', { class: 'sub2' }, 'A IA só ajuda a identificar o que aparece; as medidas vêm dos pontos que VOCÊ marca.')]);
      }).catch(function (e) { c.fechar(); UI.toast(e.message || 'A IA não respondeu.', 'er'); });
    } }, UI.icone('faisca', 14), 'IA');
    var cancelar = h('button', { class: 'btn sec peq', type: 'button', onclick: function () { if (g.trajetos.length || g.escala) UI.confirmar('Descartar esta marcação?', 'Descartar').then(function (ok) { if (ok) raiz.remove(); }); else raiz.remove(); } }, 'Cancelar');
    var salvar = h('button', { class: 'btn peq', type: 'button', onclick: function () { if (modo === 'tubo') concluir(); finalizar(); } }, 'Salvar');
    raiz.appendChild(h('div', { class: 'mapa-topo' }, cancelar, h('b', { class: 'mapa-tit' }, 'Marcar instalações'), h('div', { style: { display: 'flex', gap: '6px' } }, zoomBt(-0.5), zoomBt(0.5), verIA, salvar)));
    raiz.appendChild(barraModos); raiz.appendChild(dica); raiz.appendChild(area); raiz.appendChild(cabTubo); raiz.appendChild(cabFuro); raiz.appendChild(info);
    document.body.appendChild(raiz); desenhar(); atualizarTexto();

    function finalizar() {
      if (!g.cmPorPx) { UI.toast('Falta a escala (passo 1).', 'er'); return; }
      if (!g.trajetos.length) { UI.toast('Marque pelo menos um cano ou fio (passo 3).', 'er'); return; }
      var comodo = h('input', { type: 'text', list: 'dl-comodos-i', autocomplete: 'off', placeholder: 'Ex.: Cozinha' }), parede = h('input', { type: 'text', placeholder: 'Ex.: parede da pia' }), desc = h('textarea', { rows: 2, placeholder: 'Ex.: tubulação de água fria antes do revestimento' });
      var dl = UI.datalist('dl-comodos-i', ['Cozinha', 'Banheiro', 'Suíte', 'Lavanderia', 'Sala', 'Quarto', 'Área externa'].concat(nomes('fotos', 'comodo'))), f;
      var ok = h('button', { class: 'btn', type: 'button', onclick: function () { if (!comodo.value.trim()) { UI.toast('Informe o cômodo.', 'er'); return; } f.fechar(); enviar(comodo.value.trim(), parede.value.trim(), desc.value.trim()); } }, 'Salvar marcação');
      f = UI.folha('Salvar marcação', [UI.campo('Cômodo', comodo), dl, UI.campo('Parede / local', parede), UI.campo('Observação', desc), h('div', { class: 'sub2' }, 'Vou guardar a foto original e uma imagem com as marcações e as medidas, no Drive (pasta Fotos da Obra).')], { pe: [h('button', { class: 'btn sec', type: 'button', onclick: function () { f.fechar(); } }, 'Voltar'), ok] });
    }
    function anotada() {
      return new Promise(function (okp) {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var cx = cv.getContext('2d'), im = new Image();
        im.onload = function () {
          cx.drawImage(im, 0, 0, W, H); var esp = Math.max(4, W / 220);
          g.trajetos.forEach(function (t) {
            var cor = (TIPOS[t.tipo] || TIPOS.outro)[1]; cx.strokeStyle = cor; cx.lineWidth = esp; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.globalAlpha = .85; cx.beginPath(); t.pontos.forEach(function (p, i) { i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y); }); cx.stroke(); cx.globalAlpha = 1;
            t.pontos.forEach(function (p) { cx.fillStyle = cor; cx.strokeStyle = '#fff'; cx.lineWidth = esp / 3; cx.beginPath(); cx.arc(p.x, p.y, esp * 1.1, 0, 7); cx.fill(); cx.stroke();
              if (g.origem) { var c = U.pxParaCm(p, g); cx.font = '800 ' + Math.max(14, Math.round(W / 45)) + 'px sans-serif'; cx.lineWidth = Math.max(3, W / 300); cx.strokeStyle = '#fff'; cx.strokeText(U.fmtNum(c.x, 0) + '·' + U.fmtNum(c.y, 0), p.x + esp * 1.6, p.y - esp * 1.2); cx.fillStyle = cor; cx.fillText(U.fmtNum(c.x, 0) + '·' + U.fmtNum(c.y, 0), p.x + esp * 1.6, p.y - esp * 1.2); } });
          });
          if (g.origem) { cx.fillStyle = '#212529'; cx.beginPath(); cx.arc(g.origem.x, g.origem.y, esp * 1.4, 0, 7); cx.fill(); }
          var linhas = ['x·y em cm: x a partir do canto 0,0 (esquerda) · y a partir do chão. Escala: 1 px = ' + U.fmtNum(g.cmPorPx, 3) + ' cm.'].concat(g.trajetos.map(function (t) { return (t.rotulo || (TIPOS[t.tipo] || TIPOS.outro)[0]); }));
          var fs = Math.max(14, Math.round(W / 50)), alt = fs * (linhas.length + 1) + 10; cx.fillStyle = 'rgba(0,0,0,.65)'; cx.fillRect(0, H - alt, W, alt); cx.fillStyle = '#fff'; cx.font = '600 ' + fs + 'px sans-serif'; linhas.forEach(function (l, i) { cx.fillText(l, 10, H - alt + fs * (i + 1.2)); });
          okp(cv.toDataURL('image/jpeg', 0.88).split(',')[1]);
        };
        im.src = 'data:image/jpeg;base64,' + arq.base64;
      });
    }
    function enviar(comodo, parede, descricao) {
      var c = UI.carregando('Enviando as imagens…');
      anotada().then(function (b64a) {
        return Store.upload('fotos', 'instalacao-' + U.hoje() + '-original.jpg', 'image/jpeg', arq.base64).then(function (o) { c.texto('Enviando o mapa marcado…'); return Store.upload('fotos', 'instalacao-' + U.hoje() + '-mapa.jpg', 'image/jpeg', b64a).then(function (a) { return [o, a]; }); });
      }).then(function (r) {
        var alertas = ia ? (ia.elementos || []).map(function (x) { return (TIPOS[x.tipo] || TIPOS.outro)[0] + ': ' + x.descricao; }).join('\n') : '';
        Store.salvar('instalacoes', { data: U.hoje(), comodo: comodo, parede: parede, descricao: descricao, url: r[0].url, drive_id: r[0].id, anotada_url: r[1].url, anotada_id: r[1].id, geometria: JSON.stringify({ w: g.w, h: g.h, cmPorPx: g.cmPorPx, origem: g.origem, escala: g.escala, trajetos: g.trajetos }), alertas: alertas });
        c.fechar(); raiz.remove(); UI.toast('Marcação salva. Ela fica em Ferramentas › Mapa de instalações.');
      }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui enviar. Verifique a conexão e tente de novo.', 'er'); });
    }
  }
})();
