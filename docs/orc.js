/* Controle de Obra — Orçamento: itens previstos por etapa, comparados com o que já foi gasto. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var TIPOS = ['Material', 'Empreitada', 'Misto'];
  var tipo = '', busca = '';
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }

  CO.paginas.orc = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      var itens = U.ativos(Store.db.orc_itens), total = U.arred(itens.reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0));
      var gasto = U.arred(U.ativos(Store.db.lancamentos).reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0));
      tela.appendChild(CO.topo('Orçamento', 'O que foi previsto × o que já foi gasto',
        h('button', { class: 'btn ia peq', type: 'button', onclick: lerOrcamento }, UI.icone('faisca', 16), 'Ler com IA')));
      tela.appendChild(h('div', { class: 'grade q4' },
        kpi('Orçado', total ? U.fmtRCurto(total) : '—', itens.length + ' itens', true),
        kpi('Gasto', U.fmtRCurto(gasto), total ? Math.round(gasto / total * 100) + '% do orçado' : ''),
        kpi('Saldo', total ? U.fmtRCurto(total - gasto) : '—', total && gasto > total ? 'acima do orçado' : 'ainda disponível')));
      var chips = h('div', { class: 'chips' });
      [''].concat(TIPOS).forEach(function (t) { chips.appendChild(h('button', { class: 'chip' + (tipo === t ? ' on' : ''), type: 'button', onclick: function () { tipo = t; tela.innerHTML = ''; self.montar(tela); } }, t || 'Todos')); });
      tela.appendChild(chips);
      tela.appendChild(h('div', { class: 'busca' }, UI.icone('busca'), h('input', { type: 'search', placeholder: 'Buscar item ou etapa…', value: busca, oninput: function (e) { busca = e.target.value; self.lista(); } })));
      self.corpo = h('div', { style: { display: 'grid', gap: '10px' } }); tela.appendChild(self.corpo);
      tela.appendChild(h('button', { class: 'fab', type: 'button', onclick: function () { editar(null); } }, UI.icone('mais2', 20), 'Item'));
      self.lista();
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) { var t = this.tela; t.innerHTML = ''; this.montar(t); } },
    lista: function () {
      var corpo = this.corpo; corpo.innerHTML = '';
      var q = U.norm(busca);
      var itens = U.ativos(Store.db.orc_itens).filter(function (r) { return (!tipo || r.tipo_orc === tipo) && (!q || U.norm([r.item, r.etapa, r.categoria].join(' ')).indexOf(q) >= 0); });
      if (!itens.length) { corpo.appendChild(h('div', { class: 'vazio' }, Store.db.orc_itens.length ? 'Nada encontrado.' : 'Nenhum item no orçamento. Toque em "Item" ou use "Ler com IA" num orçamento em PDF.')); return; }
      var ordem = {}; U.ativos(Store.db.etapas).forEach(function (e) { ordem[U.norm(e.nome)] = Number(e.ordem) || 99; });
      var grupos = {}, ks = [];
      itens.forEach(function (r) { var k = r.etapa || 'Sem etapa'; if (!grupos[k]) { grupos[k] = []; ks.push(k); } grupos[k].push(r); });
      ks.sort(function (a, b) { return (ordem[U.norm(a)] || 99) - (ordem[U.norm(b)] || 99) || a.localeCompare(b, 'pt-BR'); });
      ks.forEach(function (k) {
        var s = U.situacaoEtapa(k, Store.db.orc_itens, Store.db.lancamentos), estoura = s.orc > 0 && s.gasto > s.orc;
        var cart = h('div', { class: 'cartao' },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'baseline' } }, h('b', null, k), h('span', { class: 'num', style: { fontWeight: 700 } }, U.fmtR(s.orc))),
          h('div', { class: 'trilho', style: { margin: '8px 0 4px' } }, h('i', { class: estoura ? 'verm' : '', style: { width: Math.min(100, s.orc > 0 ? s.gasto / s.orc * 100 : 0) + '%' } })),
          h('div', { class: 'sub2', style: { marginBottom: '6px' } }, 'Gasto ' + U.fmtR(s.gasto) + (s.orc > 0 ? ' · ' + (estoura ? U.fmtR(-s.saldo) + ' acima' : U.fmtR(s.saldo) + ' sobrando') : '')));
        grupos[k].sort(function (a, b) { return String(a.item || '').localeCompare(String(b.item || ''), 'pt-BR'); }).forEach(function (r) {
          cart.appendChild(h('button', { class: 'reg', type: 'button', onclick: function () { editar(r); } },
            h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, r.item || '—'), h('div', { class: 'sub2 s' }, [r.tipo_orc, r.categoria, r.qtd_orc ? U.fmtNum(r.qtd_orc) + ' ' + (r.unidade || '') : ''].filter(Boolean).join(' · '))),
            h('b', { class: 'num' }, U.fmtR(r.valor_total))));
        });
        corpo.appendChild(cart);
      });
    }
  };
  function kpi(rot, v, s, dest) { return h('div', { class: 'cartao kpi' + (dest ? ' dest' : '') }, h('div', { class: 'lbl' }, rot), h('div', { class: 'v num' }, v), s ? h('div', { class: 's' }, s) : null); }

  /** Valor total de um item: quantidade × unitário quando os dois existem. Exposta para testes. */
  CO.orcTotalItem = function (qtd, unit, totalDigitado) { return qtd > 0 && unit > 0 ? U.arred(qtd * unit) : U.arred(totalDigitado || 0); };

  function editar(r) {
    var etapa = UI.select(nomes('etapas', 'nome'), r ? r.etapa : '', 'Selecione…'), tp = UI.select(TIPOS, r ? r.tipo_orc : 'Material');
    var cat = h('input', { type: 'text', value: r ? r.categoria || '' : '', autocomplete: 'off' }), item = h('input', { type: 'text', value: r ? r.item || '' : '', autocomplete: 'off', placeholder: 'Ex.: Porcelanato sala' });
    var un = UI.select(nomes('unidades', 'sigla'), r ? r.unidade : '', '—');
    var qtd = h('input', { type: 'text', inputmode: 'decimal', value: r && r.qtd_orc ? String(r.qtd_orc).replace('.', ',') : '', placeholder: '0' });
    var unit = UI.moeda(r ? r.valor_unit : 0), tot = UI.moeda(r ? r.valor_total : 0), obs = h('textarea', { rows: 2 }); obs.value = r ? r.obs || '' : '';
    var recalcular = function () { var q = U.parseNum(qtd.value) || 0, u = unit.valorNum(); if (q > 0 && u > 0) tot.definir(CO.orcTotalItem(q, u, 0)); };
    qtd.addEventListener('input', recalcular); unit.addEventListener('input', recalcular);
    var f, salvar = h('button', { class: 'btn', type: 'button', onclick: function () {
      if (!item.value.trim()) { UI.toast('Informe o item.', 'er'); return; }
      var q = U.parseNum(qtd.value) || 0, u = unit.valorNum();
      Store.salvar('orc_itens', Object.assign({}, r || {}, { etapa: etapa.value, tipo_orc: tp.value, categoria: cat.value.trim(), item: item.value.trim(), unidade: un.value, qtd_orc: q, valor_unit: u, valor_total: CO.orcTotalItem(q, u, tot.valorNum()), obs: obs.value.trim() }));
      f.fechar(); UI.toast('Salvo.');
    } }, 'Salvar');
    var pe = [r ? h('button', { class: 'btn perigo', type: 'button', onclick: function () { UI.confirmar('Excluir este item do orçamento?', 'Excluir', true).then(function (ok) { if (ok) { Store.excluir('orc_itens', r.id); f.fechar(); UI.toast('Excluído.'); } }); } }, 'Excluir') : h('div'), salvar];
    f = UI.folha(r ? 'Editar item do orçamento' : 'Novo item do orçamento', [UI.campo('Etapa', etapa), UI.campo('Item', item), h('div', { class: 'linha2' }, UI.campo('Tipo', tp), UI.campo('Categoria', cat)),
      h('div', { class: 'linha2' }, UI.campo('Quantidade', qtd), UI.campo('Unidade', un)), h('div', { class: 'linha2' }, UI.campo('Valor unitário (R$)', unit), UI.campo('Valor total (R$)', tot)), UI.campo('Observação', obs)], { pe: pe });
  }

  // ---------------------------------------------------------- IA: ler um orçamento em PDF/foto e propor os itens
  function lerOrcamento() {
    UI.escolherArquivo('image/*,application/pdf').then(function (file) {
      if (!file) return;
      var c = UI.carregando('Lendo o orçamento…');
      UI.lerArquivo(file).then(function (a) {
        c.texto('A IA está lendo os itens…');
        return Store.ia('ia_pedido', { mime: a.mime, base64: a.base64, catalogo: U.ativos(Store.db.cat_itens).map(function (x) { return (x.categoria || '') + ' | ' + (x.item || ''); }), etapas: nomes('etapas', 'nome'), fornecedores: [], formas: [] });
      }).then(function (r) {
        c.fechar();
        var itens = (r.dados && r.dados.itens) || [];
        if (!itens.length) { UI.toast('Não achei itens nesse arquivo. Tente um PDF ou foto mais nítida.', 'er'); return; }
        revisar(itens);
      }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui ler.', 'er'); });
    });
  }
  function revisar(itens) {
    var etapas = nomes('etapas', 'nome'), linhas = [];
    var lista = h('div', { style: { display: 'grid', gap: '10px' } });
    itens.forEach(function (x) {
      var q = Number(x.quantidade) || 0, vu = Number(x.valor_unitario) || 0, t = Number(x.valor_total) || (q && vu ? U.arred(q * vu) : 0);
      var marca = h('input', { type: 'checkbox', checked: true, style: { width: '22px', height: '22px' } });
      var et = UI.select(etapas, x.etapa ? (U.melhor(x.etapa, etapas, function (e) { return e; }, 0.7) || '') : '', 'Etapa…');
      var cartao = h('div', { class: 'cartao', style: { display: 'grid', gap: '8px' } },
        h('label', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start' } }, marca, h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { class: 'n', style: { fontWeight: 700 } }, x.descricao), h('div', { class: 'sub2' }, (q ? U.fmtNum(q) + ' ' + (x.unidade || '') + ' · ' : '') + U.fmtR(t)))), et);
      lista.appendChild(cartao); linhas.push({ x: x, q: q, vu: vu, t: t, marca: marca, et: et });
    });
    var f, add = h('button', { class: 'btn', type: 'button', onclick: function () {
      var n = 0;
      linhas.forEach(function (l) {
        if (!l.marca.checked) return;
        Store.salvar('orc_itens', { etapa: l.et.value, tipo_orc: l.x.tipo === 'Empreitada' ? 'Empreitada' : 'Material', categoria: l.x.categoria || '', item: l.x.item_catalogo || l.x.descricao, unidade: U.unidadePedido(l.x.unidade, l.x.descricao), qtd_orc: l.q, valor_unit: l.vu, valor_total: l.t, obs: 'Importado de orçamento (IA)' }); n++;
      });
      f.fechar(); UI.toast(n + (n === 1 ? ' item adicionado.' : ' itens adicionados.'));
    } }, 'Adicionar ao orçamento');
    f = UI.folha('Itens lidos pela IA', [h('div', { class: 'aviso az' }, 'Confira, escolha a etapa de cada item e desmarque o que não quer. Nada entra no orçamento antes de você tocar em Adicionar.'), lista], { pe: [h('button', { class: 'btn sec', type: 'button', onclick: function () { f.fechar(); } }, 'Cancelar'), add] });
  }
})();
