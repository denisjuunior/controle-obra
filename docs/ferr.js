/* Controle de Obra — Ferramentas com IA para o acabamento: calculadora de materiais, comparar orçamentos e perguntas sobre a obra. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }
  CO.paiDe = { calc: 'ferr', comp: 'ferr', inst: 'ferr', perg: 'ferr' };

  // ================================================================ HUB
  CO.paginas.ferr = {
    montar: function (tela) {
      tela.appendChild(CO.topo('Ferramentas', 'Ajuda da IA para o acabamento'));
      var card = function (rota, icone, titulo, texto) {
        return h('button', { class: 'cartao ferr', type: 'button', onclick: function () { CO.irPara(rota); } }, h('div', { class: 'ic' }, UI.icone(icone, 26)), h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, titulo), h('div', { class: 'sub2' }, texto)), UI.icone('seta', 16));
      };
      tela.appendChild(h('div', { style: { display: 'grid', gap: '10px' } },
        card('calc', 'calc', 'Calculadora de materiais', 'Piso, argamassa, rejunte, tinta, alvenaria e contrapiso a partir das medidas (ou de uma planta).'),
        card('inst', 'cano', 'Mapa de instalações', 'Fotografe onde passa o cano ou o fio antes de fechar a parede e saiba onde NÃO furar depois.'),
        card('comp', 'comp', 'Comparar orçamentos', 'Suba até 3 orçamentos (PDF ou foto) e veja lado a lado item por item.'),
        card('perg', 'faisca', 'Pergunte à obra', 'Pergunte em português: quanto gastei, onde estourou, quem é mais caro…')));
    }
  };

  // ================================================================ CALCULADORA
  var SERV = ['piso', 'revestimento_parede', 'pintura_parede', 'pintura_teto', 'alvenaria', 'contrapiso'];
  function novoAmb() { return { nome: 'Sala', comprimento_m: '', largura_m: '', pe_direito_m: 2.7, portas: 1, vaos_m2: null, servicos: [{ tipo: 'piso', peca_cm: [60, 60] }] }; }
  var estado = null;
  function carregarEstado() { if (!estado) estado = (Store.meta.calc && Store.meta.calc.length) ? Store.meta.calc : [novoAmb()]; return estado; }
  function guardarEstado() { Store.meta.calc = estado; Store.persistirMeta(); }
  var num = function (v) { var n = U.parseNum(v); return isNaN(n) ? '' : n; };

  CO.paginas.calc = {
    montar: function (tela) {
      var self = this; self.tela = tela; carregarEstado();
      tela.appendChild(CO.topo('Calculadora', 'Quanto material comprar', h('button', { class: 'btn sec peq', type: 'button', onclick: function () { CO.irPara('ferr'); } }, 'Voltar')));
      var txt = h('textarea', { rows: 3, placeholder: 'Ex.: piso porcelanato 80x80 na sala 5 por 4 e no corredor 1,2 por 6; pintar as paredes da sala e dos 2 quartos de 3 por 3,5' });
      var ia = h('button', { class: 'btn ia', type: 'button', onclick: function () { interpretar(txt.value, null); } }, UI.icone('faisca', 16), 'Montar com IA');
      var planta = h('button', { class: 'btn sec', type: 'button', onclick: function () { UI.escolherArquivo('image/*,application/pdf').then(function (f) { if (f) UI.lerArquivo(f).then(function (a) { interpretar(txt.value, a); }, function (e) { UI.toast(e.message, 'er'); }); }); } }, UI.icone('cam', 16), 'Foto da planta');
      tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'lbl' }, 'Descreva o serviço (ou fotografe a planta)'), txt, h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, ia, planta),
        h('div', { class: 'sub2' }, 'A IA só lê as medidas e os serviços; as contas são feitas pelo app, com as fórmulas visíveis.')));
      self.lista = h('div', { style: { display: 'grid', gap: '10px' } }); tela.appendChild(self.lista);
      tela.appendChild(h('button', { class: 'btn sec', type: 'button', onclick: function () { estado.push(novoAmb()); guardarEstado(); self.desenharAmbientes(); } }, UI.icone('mais2', 16), 'Adicionar ambiente'));
      self.res = h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }); tela.appendChild(self.res);
      self.desenharAmbientes();
    },
    desenharAmbientes: function () {
      var self = this; self.lista.innerHTML = '';
      estado.forEach(function (a, i) { self.lista.appendChild(cartaoAmbiente(a, i, self)); });
      self.atualizar();
    },
    atualizar: function () {
      var r = this.res; r.innerHTML = '';
      var todos = [], detalhe = [];
      estado.forEach(function (a) { (a.servicos || []).forEach(function (s) { var c = U.calcular(a, s); c.itens.forEach(function (it) { todos.push(it); }); if (c.itens.length) detalhe.push({ amb: a.nome, serv: s, calc: c }); }); });
      r.appendChild(h('div', { class: 'lbl' }, 'Lista de compras'));
      if (!todos.length) { r.appendChild(h('div', { class: 'vazio' }, 'Preencha as medidas (comprimento e largura) para ver as quantidades.')); return; }
      var soma = U.somarMateriais(todos), total = 0, achou = 0;
      soma.forEach(function (it) {
        var p = precoUltimo(it); if (p) { total += p * it.qtd; achou++; }
        r.appendChild(h('div', { class: 'reg', style: { cursor: 'default' } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, it.nome), h('div', { class: 'sub2 s' }, p ? 'última compra: ' + U.fmtR(p) + ' / ' + it.unidade.toLowerCase() : 'sem compra anterior para estimar')), h('b', { class: 'num' }, U.fmtNum(it.qtd, it.unidade === 'UN' || it.unidade === 'SACO' || it.unidade === 'CX' ? 0 : 2) + ' ' + it.unidade.toLowerCase())));
      });
      if (achou) r.appendChild(h('div', { class: 'aviso az' }, 'Estimativa com o que você já pagou (' + achou + ' de ' + soma.length + ' itens): ' + U.fmtR(total)));
      var det = h('details', null, h('summary', { style: { fontWeight: 700, cursor: 'pointer' } }, 'Como cada conta foi feita'));
      detalhe.forEach(function (d) { det.appendChild(h('div', { style: { margin: '8px 0 2px', fontWeight: 700 } }, d.amb + ' — ' + U.NOMES_SERVICO[d.serv.tipo] + ' (' + U.fmtNum(d.calc.area, 2) + ' m²)')); d.calc.itens.forEach(function (it) { det.appendChild(h('div', { class: 'sub2' }, '• ' + it.nome + ': ' + it.obs)); }); });
      r.appendChild(det);
      r.appendChild(h('div', { class: 'aviso av' }, 'São estimativas de consumo médio. Confira rendimento e embalagem de cada produto e peça a opinião do mestre de obras antes de comprar.'));
      r.appendChild(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        h('button', { class: 'btn sec peq', type: 'button', onclick: function () { copiar(soma); } }, 'Copiar lista'),
        h('button', { class: 'btn peq', type: 'button', onclick: function () { paraOrcamento(soma); } }, 'Adicionar ao orçamento')));
    }
  };
  function precoUltimo(it) {
    var base = it.nome.replace(/\(.*?\)/g, '').replace(/\d+x\d+ ?cm/i, '').trim();
    var hst = U.historico(Store.db.lancamentos, base, it.unidade, true) || U.historico(Store.db.lancamentos, base.split(' ')[0], it.unidade, true);
    return hst ? hst.ultimo.valor : 0;
  }
  function copiar(soma) {
    var t = soma.map(function (it) { return '• ' + it.nome + ': ' + U.fmtNum(it.qtd, 2) + ' ' + it.unidade.toLowerCase(); }).join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { UI.toast('Lista copiada.'); }, function () { UI.toast('Não consegui copiar neste aparelho.', 'er'); });
  }
  function paraOrcamento(soma) {
    var et = UI.select(nomes('etapas', 'nome'), '', 'Etapa…'), f;
    var ok = h('button', { class: 'btn', type: 'button', onclick: function () {
      soma.forEach(function (it) { var p = precoUltimo(it); Store.salvar('orc_itens', { etapa: et.value, tipo_orc: 'Material', categoria: '', item: it.nome, unidade: it.unidade, qtd_orc: it.qtd, valor_unit: p || 0, valor_total: U.arred(p * it.qtd), obs: 'Calculadora de materiais (estimativa)' }); });
      f.fechar(); UI.toast(soma.length + ' itens adicionados ao orçamento.');
    } }, 'Adicionar');
    f = UI.folha('Adicionar ao orçamento', [h('div', { class: 'sub2' }, 'Os itens entram com o preço da sua última compra (quando existir). Ajuste depois em Orçamento.'), UI.campo('Etapa dos itens', et)], { pe: [h('button', { class: 'btn sec', type: 'button', onclick: function () { f.fechar(); } }, 'Cancelar'), ok] });
  }
  function cartaoAmbiente(a, i, pagina) {
    var campo = function (rot, chave, tipo) { var el = h('input', { type: 'text', inputmode: 'decimal', value: a[chave] === null || a[chave] === undefined ? '' : String(a[chave]).replace('.', ',') }); el.oninput = function () { a[chave] = num(el.value); guardarEstado(); pagina.atualizar(); }; return UI.campo(rot, el); };
    var nome = h('input', { type: 'text', value: a.nome || '' }); nome.oninput = function () { a.nome = nome.value; guardarEstado(); pagina.atualizar(); };
    var rm = h('button', { class: 'btn perigo peq', type: 'button', onclick: function () { estado.splice(i, 1); if (!estado.length) estado.push(novoAmb()); guardarEstado(); pagina.desenharAmbientes(); } }, 'Remover');
    var cart = h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, h('div', { style: { flex: 1 } }, UI.campo('Ambiente', nome)), rm),
      h('div', { class: 'linha2' }, campo('Comprimento (m)', 'comprimento_m'), campo('Largura (m)', 'largura_m')), h('div', { class: 'linha2' }, campo('Pé-direito (m)', 'pe_direito_m'), campo('Portas', 'portas')));
    (a.servicos || []).forEach(function (s, k) { cart.appendChild(blocoServico(a, s, k, pagina)); });
    cart.appendChild(h('button', { class: 'btn sec peq', type: 'button', style: { justifySelf: 'start' }, onclick: function () { a.servicos.push({ tipo: 'pintura_parede' }); guardarEstado(); pagina.desenharAmbientes(); } }, '+ Serviço neste ambiente'));
    return cart;
  }
  function blocoServico(a, s, k, pagina) {
    var tp = UI.select(SERV.map(function (t) { return { v: t, t: U.NOMES_SERVICO[t] }; }), s.tipo);
    tp.onchange = function () { s.tipo = tp.value; if (/piso|revest/.test(s.tipo) && !s.peca_cm) s.peca_cm = [60, 60]; if (s.tipo === 'alvenaria') s.peca_cm = [19, 39]; guardarEstado(); pagina.desenharAmbientes(); };
    var f = function (rot, chave, ph) { var el = h('input', { type: 'text', inputmode: 'decimal', placeholder: ph || '', value: s[chave] == null || s[chave] === '' ? '' : String(s[chave]).replace('.', ',') }); el.oninput = function () { s[chave] = num(el.value); guardarEstado(); pagina.atualizar(); }; return UI.campo(rot, el); };
    var peca = function (rot) {
      var p = s.peca_cm || [], l = h('input', { type: 'text', inputmode: 'decimal', value: p[0] || '' }), c = h('input', { type: 'text', inputmode: 'decimal', value: p[1] || '' });
      var up = function () { s.peca_cm = [num(l.value) || 0, num(c.value) || 0]; guardarEstado(); pagina.atualizar(); }; l.oninput = up; c.oninput = up;
      return h('div', { class: 'linha2' }, UI.campo(rot + ' largura (cm)', l), UI.campo('comprimento (cm)', c));
    };
    var extra = [];
    if (s.tipo === 'piso' || s.tipo === 'revestimento_parede') extra.push(peca('Peça'), h('div', { class: 'linha2' }, f('Junta (mm)', 'junta_mm', '3'), f('Perda (%)', 'perda_pct', 'auto')), f('m² por caixa (opcional)', 'm2_caixa', 'Ex.: 2,2'));
    else if (s.tipo === 'pintura_parede' || s.tipo === 'pintura_teto') extra.push(h('div', { class: 'linha2' }, f('Demãos', 'demaos', '2'), f('Rendimento (m²/L por demão)', 'rendimento', '10')));
    else if (s.tipo === 'alvenaria') extra.push(peca('Bloco'), h('div', { class: 'linha2' }, f('Parede (cm)', 'espessura_cm', '14'), f('Junta (mm)', 'junta_mm', '10')));
    else if (s.tipo === 'contrapiso') extra.push(f('Espessura (cm)', 'espessura_cm', '4'));
    var rm = h('button', { class: 'btn perigo peq', type: 'button', onclick: function () { a.servicos.splice(k, 1); guardarEstado(); pagina.desenharAmbientes(); } }, '✕');
    return h('div', { style: { display: 'grid', gap: '8px', padding: '10px', background: 'var(--fundo2)', borderRadius: '12px' } }, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'flex-end' } }, h('div', { style: { flex: 1 } }, UI.campo('Serviço', tp)), rm), extra);
  }
  function interpretar(texto, arq) {
    texto = String(texto || '').trim();
    if (!texto && !arq) { UI.toast('Descreva o serviço ou fotografe a planta.', 'er'); return; }
    var c = UI.carregando('A IA está lendo as medidas…');
    Store.ia('ia_calc', { texto: texto, mime: arq ? arq.mime : '', base64: arq ? arq.base64 : '' }).then(function (r) {
      c.fechar();
      var d = r.dados || {}, amb = (d.ambientes || []).filter(function (a) { return a.servicos && a.servicos.length; });
      if (!amb.length) { UI.toast('Não consegui montar. Diga o ambiente, as medidas e o serviço.', 'er'); return; }
      estado = amb.map(function (a) { return { nome: a.nome, comprimento_m: a.comprimento_m == null ? '' : a.comprimento_m, largura_m: a.largura_m == null ? '' : a.largura_m, pe_direito_m: a.pe_direito_m || 2.7, portas: a.portas || 0, vaos_m2: a.vaos_m2, servicos: a.servicos.map(function (s) { return { tipo: s.tipo, peca_cm: s.peca_cm, junta_mm: s.junta_mm, espessura_cm: s.espessura_cm }; }) }; });
      guardarEstado();
      var p = CO.paginas.calc; if (p.lista && document.body.contains(p.lista)) p.desenharAmbientes();
      UI.toast('Montei ' + estado.length + (estado.length === 1 ? ' ambiente' : ' ambientes') + '. Confira as medidas.');
      if ((d.avisos || []).length) UI.folha('Atenção', h('div', { style: { display: 'grid', gap: '8px' } }, d.avisos.map(function (x) { return h('div', { class: 'aviso av' }, x); })), { pe: [h('button', { class: 'btn', type: 'button', onclick: function (e) { e.target.closest('.fundo').remove(); } }, 'Entendi')] });
    }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui interpretar.', 'er'); });
  }

  // ================================================================ COMPARAR ORÇAMENTOS
  var slots = [{ nome: '', arq: null }, { nome: '', arq: null }, { nome: '', arq: null }];
  CO.paginas.comp = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Comparar orçamentos', 'Até 3 fornecedores lado a lado', h('button', { class: 'btn sec peq', type: 'button', onclick: function () { CO.irPara('ferr'); } }, 'Voltar')));
      var cartoes = h('div', { style: { display: 'grid', gap: '10px' } });
      slots.forEach(function (s, i) {
        var nome = h('input', { type: 'text', placeholder: 'Nome (ex.: Casa Show)', value: s.nome }); nome.oninput = function () { s.nome = nome.value; };
        var rot = h('span', { class: 'sub2' }, s.arq ? '✓ ' + s.arq.nome : 'nenhum arquivo');
        var bt = h('button', { class: 'btn sec peq', type: 'button', onclick: function () { UI.escolherArquivo('image/*,application/pdf').then(function (f) { if (f) UI.lerArquivo(f).then(function (a) { s.arq = a; rot.textContent = '✓ ' + a.nome; if (!s.nome) { s.nome = a.nome.replace(/\.[a-z0-9]+$/i, ''); nome.value = s.nome; } }, function (e) { UI.toast(e.message, 'er'); }); }); } }, 'Escolher PDF/foto');
        cartoes.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '8px' } }, h('div', { class: 'lbl' }, 'Orçamento ' + 'ABC'[i]), UI.campo('Fornecedor', nome), h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } }, bt, rot)));
      });
      tela.appendChild(cartoes);
      tela.appendChild(h('button', { class: 'btn ia', type: 'button', onclick: function () { comparar(self); } }, UI.icone('faisca', 16), 'Comparar com IA'));
      self.saida = h('div', { style: { display: 'grid', gap: '10px' } }); tela.appendChild(self.saida);
    }
  };
  function comparar(pagina) {
    var usados = slots.filter(function (s) { return s.arq; });
    if (usados.length < 2) { UI.toast('Escolha pelo menos 2 orçamentos.', 'er'); return; }
    var c = UI.carregando('Lendo os ' + usados.length + ' orçamentos…');
    Promise.all(usados.map(function (s, i) { return Store.ia('ia_pedido', { mime: s.arq.mime, base64: s.arq.base64, catalogo: [], etapas: [], fornecedores: [], formas: [] }).then(function (r) { return { nome: s.nome || ('Orçamento ' + 'ABC'[i]), total: r.dados.total, itens: r.dados.itens || [] }; }); }))
      .then(function (docs) { c.fechar(); mostrarComparacao(pagina, docs); }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui ler os orçamentos.', 'er'); });
  }
  function mostrarComparacao(pagina, docs) {
    var out = pagina.saida; out.innerHTML = '';
    var r = U.compararOrcamentos(docs);
    if (!r.linhas.length) { out.appendChild(h('div', { class: 'aviso er' }, 'A IA não achou itens nesses arquivos.')); return; }
    var melhor = 0; r.totaisComuns.forEach(function (t, i) { if (t < r.totaisComuns[melhor]) melhor = i; });
    if (r.comuns > 0) {
      var maior = Math.max.apply(null, r.totaisComuns);
      out.appendChild(h('div', { class: 'aviso ok' }, h('b', null, docs[melhor].nome), ' é o mais barato nos ' + r.comuns + ' itens que todos cotaram: ' + U.fmtR(r.totaisComuns[melhor]) + (maior > r.totaisComuns[melhor] ? ' (até ' + U.fmtR(maior - r.totaisComuns[melhor]) + ' a menos que o mais caro).' : '.')));
    } else out.appendChild(h('div', { class: 'aviso av' }, 'Nenhum item foi cotado pelos três ao mesmo tempo, então não dá para somar de forma justa. Veja item por item abaixo.'));
    var tab = h('table', { class: 'comp' });
    tab.appendChild(h('thead', null, h('tr', null, h('th', null, 'Item'), docs.map(function (d) { return h('th', null, d.nome); }))));
    var corpo = h('tbody');
    r.linhas.forEach(function (l) {
      corpo.appendChild(h('tr', null, h('td', null, h('div', { style: { fontWeight: 700 } }, l.nome), h('div', { class: 'sub2' }, l.unidade)), l.celulas.map(function (c, i) {
        return h('td', { class: 'num' + (l.menor === i ? ' menor' : '') }, c ? [h('div', { style: { fontWeight: 700 } }, U.fmtR(c.vu)), h('div', { class: 'sub2' }, c.qtd ? U.fmtNum(c.qtd) + ' un · ' + U.fmtR(c.total) : '')] : h('span', { class: 'sub2' }, '—'));
      })));
    });
    corpo.appendChild(h('tr', { class: 'tot' }, h('td', null, 'Total do orçamento'), r.totais.map(function (t) { return h('td', { class: 'num' }, U.fmtR(t)); })));
    tab.appendChild(corpo);
    out.appendChild(h('div', { class: 'cartao rolagem' }, tab));
    out.appendChild(h('div', { class: 'sub2' }, 'Verde = menor valor unitário entre os que cotaram o item. Itens com "—" não foram encontrados nesse orçamento (ou têm outro nome). Confira sempre marca, prazo e frete.'));
  }

  // ================================================================ PERGUNTE À OBRA
  var conversa = [];
  var SUGESTOES = ['Em qual etapa estou gastando mais?', 'Quanto ainda falta para terminar?', 'Qual fornecedor está mais caro?', 'Quanto gastei este mês?', 'O que está acima do orçado?'];
  CO.paginas.perg = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Pergunte à obra', 'A IA responde com os seus números', h('button', { class: 'btn sec peq', type: 'button', onclick: function () { CO.irPara('ferr'); } }, 'Voltar')));
      var chips = h('div', { class: 'chips' }); SUGESTOES.forEach(function (s) { chips.appendChild(h('button', { class: 'chip', type: 'button', onclick: function () { perguntar(self, s); } }, s)); });
      tela.appendChild(chips);
      self.lista = h('div', { style: { display: 'grid', gap: '10px' } }); tela.appendChild(self.lista);
      var q = h('input', { type: 'text', placeholder: 'Escreva sua pergunta…', style: { flex: 1 } });
      var env = function () { var t = q.value.trim(); if (t) { q.value = ''; perguntar(self, t); } };
      q.onkeydown = function (e) { if (e.key === 'Enter') env(); };
      tela.appendChild(h('div', { class: 'cartao', style: { display: 'flex', gap: '8px' } }, q, h('button', { class: 'btn', type: 'button', onclick: env }, 'Perguntar')));
      self.desenhar();
    },
    desenhar: function () {
      var l = this.lista; l.innerHTML = '';
      if (!conversa.length) l.appendChild(h('div', { class: 'vazio' }, 'Toque numa sugestão ou escreva sua pergunta.'));
      conversa.forEach(function (m) { l.appendChild(h('div', { class: 'cartao ' + (m.eu ? 'dest' : ''), style: { whiteSpace: 'pre-wrap' } }, m.eu ? h('b', null, m.texto) : [h('div', null, m.texto), m.usados && m.usados.length ? h('div', { class: 'sub2', style: { marginTop: '6px' } }, 'Consultei: ' + m.usados.join(', ')) : null])); });
    }
  };
  function perguntar(pagina, texto) {
    conversa.push({ eu: true, texto: texto }); pagina.desenhar();
    var c = UI.carregando('Consultando os seus números…');
    Store.ia('ia_pergunta', { pergunta: texto, contexto: JSON.stringify(U.contextoObra(Store.db)) }).then(function (r) {
      c.fechar(); conversa.push({ texto: r.dados.resposta, usados: r.dados.dados_usados }); pagina.desenhar();
    }).catch(function (e) { c.fechar(); conversa.push({ texto: 'Não consegui responder: ' + (e.message || 'erro'), usados: [] }); pagina.desenhar(); });
  }
})();
