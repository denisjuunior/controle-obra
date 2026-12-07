/* Controle de Obra — Relatórios: gastos por etapa, fornecedor, item, pagamento e mês; imprime/salva em PDF e baixa em planilha (CSV). */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var VISOES = [['etapa', 'Por etapa'], ['fornecedor', 'Por fornecedor'], ['item', 'Por item'], ['pagamento', 'Pagamento'], ['mes', 'Por mês'], ['tipo', 'Material × mão de obra']];
  var visao = 'etapa', filtro = { de: '', ate: '', etapa: '', fornecedor: '', tipo: '', forma: '' };
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }

  CO.paginas.rel = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Relatórios', 'Para conferir, imprimir ou mandar para o banco'));
      var chips = h('div', { class: 'chips', 'data-nao-imprime': '1' });
      VISOES.forEach(function (v) { chips.appendChild(h('button', { class: 'chip' + (visao === v[0] ? ' on' : ''), type: 'button', onclick: function () { visao = v[0]; tela.innerHTML = ''; self.montar(tela); } }, v[1])); });
      tela.appendChild(chips);
      var de = h('input', { type: 'date', value: filtro.de, onchange: function (e) { filtro.de = e.target.value; self.corpo_(); } }), ate = h('input', { type: 'date', value: filtro.ate, onchange: function (e) { filtro.ate = e.target.value; self.corpo_(); } });
      var et = UI.select(nomes('etapas', 'nome'), filtro.etapa, 'Todas as etapas'), fo = UI.select(nomes('fornecedores', 'nome'), filtro.fornecedor, 'Todos os fornecedores'), tp = UI.select(['Material', 'Empreitada'], filtro.tipo, 'Todos os tipos');
      et.onchange = function () { filtro.etapa = et.value; self.corpo_(); }; fo.onchange = function () { filtro.fornecedor = fo.value; self.corpo_(); }; tp.onchange = function () { filtro.tipo = tp.value; self.corpo_(); };
      tela.appendChild(h('div', { class: 'cartao', 'data-nao-imprime': '1', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'linha2' }, UI.campo('De', de), UI.campo('Até', ate)), h('div', { class: 'linha2' }, UI.campo('Etapa', et), UI.campo('Tipo', tp)), UI.campo('Fornecedor', fo)));
      tela.appendChild(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' }, 'data-nao-imprime': '1' },
        h('button', { class: 'btn sec peq', type: 'button', onclick: function () { window.print(); } }, 'Imprimir / salvar PDF'),
        h('button', { class: 'btn sec peq', type: 'button', onclick: function () { baixar(false); } }, 'Baixar resumo (planilha)'),
        h('button', { class: 'btn sec peq', type: 'button', onclick: function () { baixar(true); } }, 'Baixar lançamentos (planilha)')));
      self.res = h('div', { class: 'cartao', id: 'rel-saida', style: { display: 'grid', gap: '12px' } }); tela.appendChild(self.res);
      self.corpo_();
    },
    aoMudar: function () { if (this.res && document.body.contains(this.res)) this.corpo_(); },
    corpo_: function () {
      var r = this.res; r.innerHTML = '';
      var linhas = U.filtrarLanc(Store.db.lancamentos, filtro), grupos = U.agrupar(linhas, visao), total = U.arred(linhas.reduce(function (s, x) { return s + (Number(x.valor_total) || 0); }, 0));
      var periodo = filtro.de || filtro.ate ? (filtro.de ? U.fmtData(filtro.de) : 'início') + ' a ' + (filtro.ate ? U.fmtData(filtro.ate) : 'hoje') : 'todo o período';
      var rotulo = VISOES.filter(function (v) { return v[0] === visao; })[0][1];
      r.appendChild(h('div', null, h('div', { class: 'lbl' }, 'Controle de Obra · ' + rotulo), h('div', { class: 'sub2' }, 'Período: ' + periodo + ' · emitido em ' + U.fmtData(U.hoje()))));
      r.appendChild(h('div', { class: 'grade', style: { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' } }, h('div', null, h('div', { class: 'lbl' }, 'Total'), h('div', { class: 'num', style: { fontSize: '24px', fontWeight: 800 } }, U.fmtR(total))), h('div', null, h('div', { class: 'lbl' }, 'Lançamentos'), h('div', { class: 'num', style: { fontSize: '24px', fontWeight: 800 } }, String(linhas.length)))));
      if (!grupos.length) { r.appendChild(h('div', { class: 'vazio' }, 'Nenhum lançamento nesse filtro.')); return; }
      var maxV = Math.max.apply(null, grupos.map(function (g) { return g.total; })) || 1, tab = h('div', { class: 'tab-rel' });
      grupos.forEach(function (g) {
        tab.appendChild(h('div', { class: 'linha-rel' }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n', style: { fontWeight: 700, overflowWrap: 'anywhere' } }, visao === 'mes' ? U.nomeMes(g.nome) : g.nome), h('div', { class: 'sub2' }, g.n + (g.n === 1 ? ' lançamento' : ' lançamentos') + (visao === 'item' && g.media ? ' · preço médio ' + U.fmtR(g.media) : ''))),
          h('div', { style: { textAlign: 'right' } }, h('b', { class: 'num' }, U.fmtR(g.total)), h('div', { class: 'sub2' }, (g.pct * 100).toFixed(1).replace('.', ',') + '%')),
          h('div', { class: 'trilho', style: { gridColumn: '1 / -1' } }, h('i', { style: { width: Math.max(1, g.total / maxV * 100) + '%' } }))));
      });
      r.appendChild(tab);
    }
  };

  function baixar(detalhado) {
    var linhas = U.filtrarLanc(Store.db.lancamentos, filtro), csv, nome;
    if (detalhado) {
      csv = U.csv(['Data', 'Fornecedor', 'NF', 'Etapa', 'Categoria', 'Item', 'Qtd', 'Unidade', 'Valor unit.', 'Valor total', 'Pagamento', 'Tipo'],
        linhas.sort(function (a, b) { return (a.data || '') < (b.data || '') ? -1 : 1; }).map(function (r) { return [U.fmtData(r.data), r.fornecedor, U.parseComprovante(r.comprovante).nf, r.etapa, r.categoria, r.item, r.qtd, r.unidade, String(r.valor_unit || '').replace('.', ','), String(r.valor_total || '').replace('.', ','), r.forma_pag, r.tipo_lanc]; }));
      nome = 'lancamentos-obra.csv';
    } else {
      csv = U.csv([visao, 'Lançamentos', 'Total', '% do total'], U.agrupar(linhas, visao).map(function (g) { return [g.nome, g.n, String(g.total).replace('.', ','), (g.pct * 100).toFixed(1).replace('.', ',')]; }));
      nome = 'relatorio-obra-' + visao + '.csv';
    }
    var a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: nome }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
})();
