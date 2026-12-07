/* Controle de Obra — Cadastros: fornecedores, etapas, catálogo de itens, formas de pagamento, cartões, unidades. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var TIPOS_FORN = ['Fornecedor', 'Pedreiro', 'Arquiteto', 'Engenheiro', 'Eletricista', 'Encanador', 'Pintor', 'Gesseiro', 'Marceneiro', 'Serralheiro', 'Outro'];
  var ABAS = [
    { k: 'fornecedores', t: 'Fornecedores', un: 'fornecedor', campos: [{ k: 'nome', r: 'Nome', obrig: 1 }, { k: 'tipo', r: 'Tipo', sel: TIPOS_FORN }, { k: 'cnpj_cpf', r: 'CNPJ / CPF' }, { k: 'telefone', r: 'Telefone', tel: 1 }, { k: 'email', r: 'E-mail' }, { k: 'obs', r: 'Observação', area: 1 }],
      linha: function (r) { return [r.nome, [r.tipo, r.telefone].filter(Boolean).join(' · ')]; }, ordem: 'nome', uso: function (r) { return U.ativos(Store.db.lancamentos).some(function (l) { return U.norm(l.fornecedor) === U.norm(r.nome); }); } },
    { k: 'etapas', t: 'Etapas', un: 'etapa', campos: [{ k: 'nome', r: 'Nome', obrig: 1 }, { k: 'ordem', r: 'Ordem', num: 1 }, { k: 'obs', r: 'Observação' }], linha: function (r) { return [(r.ordem ? r.ordem + '. ' : '') + r.nome, r.obs || '']; }, ordem: 'ordem' },
    { k: 'cat_itens', t: 'Catálogo', un: 'item', campos: [{ k: 'categoria', r: 'Categoria', obrig: 1 }, { k: 'item', r: 'Item', obrig: 1 }, { k: 'unidade_pad', r: 'Unidade padrão', sel: 'unidades' }, { k: 'tipo_item', r: 'Tipo', sel: ['Material', 'Empreitada', 'Misto'] }],
      linha: function (r) { return [r.item, [r.categoria, r.unidade_pad, r.tipo_item].filter(Boolean).join(' · ')]; }, ordem: 'item' },
    { k: 'forma_pag', t: 'Pagamento', un: 'forma de pagamento', campos: [{ k: 'nome', r: 'Nome', obrig: 1 }], linha: function (r) { return [r.nome, '']; }, ordem: 'nome' },
    { k: 'cartoes', t: 'Cartões', un: 'cartão', campos: [{ k: 'nome', r: 'Nome', obrig: 1 }, { k: 'bandeira', r: 'Bandeira' }, { k: 'banco', r: 'Banco' }, { k: 'obs', r: 'Observação' }], linha: function (r) { return [r.nome, [r.bandeira, r.banco].filter(Boolean).join(' · ')]; }, ordem: 'nome' },
    { k: 'unidades', t: 'Unidades', un: 'unidade', campos: [{ k: 'sigla', r: 'Sigla', obrig: 1 }, { k: 'descricao', r: 'Descrição' }], linha: function (r) { return [r.sigla, r.descricao || '']; }, ordem: 'sigla' }
  ];
  var aba = 0, busca = '';

  CO.paginas.cad = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Cadastros', 'Quem, o quê e como você paga'));
      var chips = h('div', { class: 'chips' });
      ABAS.forEach(function (a, i) { chips.appendChild(h('button', { class: 'chip' + (i === aba ? ' on' : ''), type: 'button', onclick: function () { aba = i; busca = ''; tela.innerHTML = ''; self.montar(tela); } }, a.t)); });
      tela.appendChild(chips);
      var A = ABAS[aba];
      tela.appendChild(h('div', { class: 'busca' }, UI.icone('busca'), h('input', { type: 'search', placeholder: 'Buscar…', value: busca, oninput: function (e) { busca = e.target.value; self.lista(); } })));
      self.corpo = h('div', { class: 'cartao' }); tela.appendChild(self.corpo); self.lista();
      tela.appendChild(h('button', { class: 'fab', type: 'button', onclick: function () { editar(A, null); } }, UI.icone('mais2', 20), 'Novo'));
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) this.lista(); },
    lista: function () {
      var A = ABAS[aba], q = U.norm(busca), self = this; self.corpo.innerHTML = '';
      var regs = U.ativos(Store.db[A.k]).filter(function (r) { return !q || U.norm(Object.keys(r).map(function (k) { return r[k]; }).join(' ')).indexOf(q) >= 0; })
        .sort(function (a, b) { var x = a[A.ordem], y = b[A.ordem]; return A.ordem === 'ordem' ? (Number(x) || 99) - (Number(y) || 99) : String(x || '').localeCompare(String(y || ''), 'pt-BR'); });
      self.corpo.appendChild(h('div', { class: 'sub2', style: { marginBottom: '4px' } }, regs.length + (regs.length === 1 ? ' registro' : ' registros')));
      if (!regs.length) self.corpo.appendChild(h('div', { class: 'vazio' }, 'Nada por aqui.'));
      regs.slice(0, 300).forEach(function (r) { var l = A.linha(r); self.corpo.appendChild(h('button', { class: 'reg', type: 'button', onclick: function () { editar(A, r); } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, l[0]), l[1] ? h('div', { class: 's' }, l[1]) : null), UI.icone('seta', 16))); });
    }
  };

  function editar(A, r) {
    var ctrl = {};
    var campos = A.campos.map(function (c) {
      var op = c.sel === 'unidades' ? U.ativos(Store.db.unidades).map(function (u) { return u.sigla; }) : c.sel;
      var el = op ? UI.select(op, r ? r[c.k] : (c.k === 'tipo' ? 'Fornecedor' : ''), c.k === 'tipo' ? undefined : '—') : (c.area ? h('textarea', { rows: 3 }) : h('input', { type: c.num ? 'number' : 'text', autocomplete: 'off', inputmode: c.num ? 'numeric' : (c.tel ? 'tel' : undefined) }));
      if (!op) el.value = r && r[c.k] != null ? r[c.k] : ''; ctrl[c.k] = el; return UI.campo(c.r, el);
    });
    var f, salvar = h('button', { class: 'btn', type: 'button', onclick: function () {
      var obj = r ? Object.assign({}, r) : {};
      for (var i = 0; i < A.campos.length; i++) { var c = A.campos[i], v = ctrl[c.k].value.trim(); if (c.obrig && !v) { UI.toast('Preencha ' + c.r.toLowerCase() + '.', 'er'); return; } obj[c.k] = c.num ? (v === '' ? '' : Number(v)) : v; }
      var antigo = r && A.k === 'fornecedores' ? r.nome : null;
      Store.salvar(A.k, obj);
      if (antigo && antigo !== obj.nome) U.ativos(Store.db.lancamentos).filter(function (l) { return l.fornecedor === antigo; }).forEach(function (l) { Store.salvar('lancamentos', Object.assign({}, l, { fornecedor: obj.nome })); });
      f.fechar(); UI.toast('Salvo.');
    } }, 'Salvar');
    var pe = [r ? h('button', { class: 'btn perigo', type: 'button', onclick: function () {
      var emUso = A.uso && A.uso(r);
      UI.confirmar(emUso ? 'Este ' + A.un + ' já tem lançamentos. Os lançamentos continuam, mas ele some da lista de escolha. Excluir mesmo?' : 'Excluir este ' + A.un + '?', 'Excluir', true).then(function (ok) { if (ok) { Store.excluir(A.k, r.id); f.fechar(); UI.toast('Excluído.'); } });
    } }, 'Excluir') : h('div'), salvar];
    f = UI.folha((r ? 'Editar ' : 'Novo ') + A.un, campos, { pe: pe });
  }
})();
