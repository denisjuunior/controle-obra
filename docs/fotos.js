/* Controle de Obra — Fotos da obra: envio em lote para o Drive, cômodo/etapa/legenda sugeridos pela IA e alertas de possíveis defeitos. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var PADRAO = ['Sala', 'Cozinha', 'Quarto', 'Suíte', 'Banheiro', 'Lavabo', 'Lavanderia', 'Garagem', 'Área externa', 'Fachada', 'Telhado', 'Geral / obra'];
  var fComodo = '', fEtapa = '';
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }
  function comodos() { var m = {}, l = []; U.ativos(Store.db.fotos).map(function (f) { return f.comodo; }).concat(PADRAO).forEach(function (c) { var k = U.norm(c); if (c && !m[k]) { m[k] = 1; l.push(c); } }); return l; }
  function usaIA() { return CO.pref().iaFotos !== false; }

  /** Converte a resposta da IA em campos da foto, casando com cômodos e etapas já existentes. Exposta para testes. */
  CO.fotoDaIA = function (d, ctx) {
    d = d || {};
    var c = d.comodo ? (U.melhor(d.comodo, ctx.comodos, function (x) { return x; }, 0.6) || d.comodo) : '';
    var e = d.etapa ? (U.melhor(d.etapa, ctx.etapas, function (x) { return x; }, 0.6) || '') : '';
    return { comodo: c, etapa: e, descricao: d.legenda || '', alertas: (d.alertas || []).join('\n') };
  };
  function miniatura(f, tam) { return f.drive_id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.drive_id) + '&sz=w' + (tam || 400) : ''; }

  CO.paginas.fotos = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      var fotos = U.ativos(Store.db.fotos);
      tela.appendChild(CO.topo('Fotos da obra', fotos.length + (fotos.length === 1 ? ' foto' : ' fotos'), h('button', { class: 'btn peq', type: 'button', onclick: adicionar }, UI.icone('cam', 16), 'Adicionar')));
      var cm = UI.select(comodos(), fComodo, 'Todos os cômodos'), et = UI.select(nomes('etapas', 'nome'), fEtapa, 'Todas as etapas');
      cm.onchange = function () { fComodo = cm.value; self.lista(); }; et.onchange = function () { fEtapa = et.value; self.lista(); };
      tela.appendChild(h('div', { class: 'linha2' }, cm, et));
      var ia = h('input', { type: 'checkbox', checked: usaIA(), style: { width: '20px', height: '20px' }, onchange: function (e) { CO.salvarPref({ iaFotos: e.target.checked }); } });
      tela.appendChild(h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center', fontSize: '13px', color: 'var(--suave)' } }, ia, 'A IA sugere cômodo, etapa, legenda e possíveis defeitos ao enviar'));
      self.corpo = h('div', { class: 'galeria' }); tela.appendChild(self.corpo);
      tela.appendChild(h('button', { class: 'fab', type: 'button', onclick: adicionar }, UI.icone('cam', 20), 'Foto'));
      self.lista();
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) { var t = this.tela; t.innerHTML = ''; this.montar(t); } },
    lista: function () {
      var corpo = this.corpo; corpo.innerHTML = '';
      var fotos = U.ativos(Store.db.fotos).filter(function (f) { return (!fComodo || f.comodo === fComodo) && (!fEtapa || f.etapa === fEtapa); }).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; });
      if (!fotos.length) { corpo.className = ''; corpo.appendChild(h('div', { class: 'vazio' }, Store.db.fotos.length ? 'Nenhuma foto com esse filtro.' : 'Nenhuma foto ainda. Toque em "Adicionar" e escolha as fotos da galeria ou tire na hora.')); return; }
      corpo.className = 'galeria';
      fotos.slice(0, 200).forEach(function (f) {
        var img = f.drive_id ? h('img', { src: miniatura(f), alt: f.descricao || f.comodo || 'Foto da obra', loading: 'lazy' }) : null;
        if (img) img.onerror = function () { img.replaceWith(h('div', { class: 'sem-img' }, UI.icone('fotos', 28))); };
        corpo.appendChild(h('button', { class: 'foto', type: 'button', onclick: function () { detalhe(f); } }, img || h('div', { class: 'sem-img' }, UI.icone('fotos', 28)),
          h('div', { class: 'leg' }, h('b', null, f.comodo || 'Sem cômodo'), h('span', null, U.fmtDataCurta(f.data))), f.alertas ? h('i', { class: 'pont', title: 'Possível defeito apontado pela IA' }) : null));
      });
    }
  };

  function adicionar() {
    UI.fonteFoto(true).then(function (arqs) {
      if (!arqs || !arqs.length) return;
      var c = UI.carregando('Enviando fotos…'), ok = 0, falhas = 0, erro1 = '', i = 0, ctx = { comodos: comodos(), etapas: nomes('etapas', 'nome') }, ia = usaIA();
      function proxima() {
        if (i >= arqs.length) {
          c.fechar();
          UI.toast(ok + (ok === 1 ? ' foto salva' : ' fotos salvas') + (falhas ? ' · ' + falhas + ' falharam' + (erro1 ? ' (' + erro1 + ')' : '') : '') + (ia && ok ? '. Toque numa foto para conferir.' : '.'), falhas ? 'er' : '');
          return;
        }
        var arq = arqs[i++]; c.texto('Foto ' + i + ' de ' + arqs.length + (ia ? ' (enviando e analisando)…' : '…'));
        return UI.lerArquivo(arq, 1600).then(function (g) {
          var enviar = Store.upload('fotos', g.nome, g.mime, g.base64);
          var analisar = ia ? UI.lerArquivo(arq, 1000).then(function (p) { return Store.ia('ia_foto', { mime: p.mime, base64: p.base64, etapas: ctx.etapas, comodos: ctx.comodos }); }).then(function (r) { return r.dados; }, function () { return null; }) : Promise.resolve(null);
          return Promise.all([enviar, analisar]);
        }).then(function (r) {
          var a = r[0], x = CO.fotoDaIA(r[1], ctx);
          Store.salvar('fotos', { data: U.hoje(), comodo: x.comodo, etapa: x.etapa, descricao: x.descricao, alertas: x.alertas, arquivo: a.nome, url: a.url, drive_id: a.id }); ok++;
        }).catch(function (e) { falhas++; if (!erro1) erro1 = e.message || 'falha ao enviar'; }).then(proxima);
      }
      proxima();
    });
  }

  function detalhe(f) {
    var cm = h('input', { type: 'text', value: f.comodo || '', list: 'dl-comodos', autocomplete: 'off' }), dl = UI.datalist('dl-comodos', comodos());
    var et = UI.select(nomes('etapas', 'nome'), f.etapa, '—'), dt = h('input', { type: 'date', value: f.data || '' }), ds = h('textarea', { rows: 2 }); ds.value = f.descricao || '';
    var img = f.drive_id ? h('img', { src: miniatura(f, 1000), alt: f.descricao || 'Foto', style: { width: '100%', borderRadius: '12px', background: 'var(--fundo2)', maxHeight: '55vh', objectFit: 'contain' } }) : null;
    if (img) img.onerror = function () { img.style.display = 'none'; };
    var alertas = String(f.alertas || '').split('\n').filter(Boolean);
    var d;
    var salvar = h('button', { class: 'btn', type: 'button', onclick: function () {
      Store.salvar('fotos', Object.assign({}, f, { comodo: cm.value.trim(), etapa: et.value, data: dt.value, descricao: ds.value.trim() })); d.fechar(); UI.toast('Salvo.');
    } }, 'Salvar');
    var excluir = h('button', { class: 'btn perigo', type: 'button', onclick: function () { UI.confirmar('Remover esta foto da lista? O arquivo continua na pasta do Drive.', 'Remover', true).then(function (ok) { if (ok) { Store.excluir('fotos', f.id); d.fechar(); UI.toast('Removida.'); } }); } }, 'Remover');
    d = UI.folha(f.comodo || 'Foto da obra', [img, alertas.length ? h('div', { class: 'aviso av' }, h('b', null, 'A IA apontou possíveis pontos de atenção (confira pessoalmente):'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, alertas.map(function (a) { return h('li', null, a); }))) : null,
      h('div', { class: 'linha2' }, UI.campo('Cômodo', cm), UI.campo('Etapa', et)), dl, UI.campo('Data', dt), UI.campo('Legenda', ds),
      f.url ? h('a', { class: 'btn sec peq', href: f.url, target: '_blank', rel: 'noopener', style: { justifySelf: 'start' } }, 'Abrir no Drive') : null], { pe: [excluir, salvar] });
  }
})();
