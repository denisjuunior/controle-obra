/* Controle de Obra — Lançamentos: lista por mês, nota com vários itens, leitura de pedido por IA. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var Lanc = CO.Lanc = {};
  var F = { q: '', per: 'tudo', etapa: '', forn: '' };
  var abertos = {};
  try { abertos = JSON.parse(localStorage.getItem('co_abertos') || '{}'); } catch (e) { abertos = {}; }
  function guardarAbertos() { try { localStorage.setItem('co_abertos', JSON.stringify(abertos)); } catch (e) {} }

  function nomes(tabela, campo) { return U.ativos(Store.db[tabela]).map(function (r) { return r[campo]; }).filter(Boolean); }
  function ehCartao(forma) { return /cart/i.test(forma || ''); }

  // ================================================================ LISTA
  CO.paginas.lanc = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      self.sub = h('div', { class: 'sub' });
      var topo = CO.topo('Lançamentos', null);
      topo.firstChild.appendChild(self.sub);
      tela.appendChild(topo);

      var busca = h('div', { class: 'busca' }, UI.icone('busca'), h('input', { type: 'search', placeholder: 'Buscar fornecedor, item, nota…', value: F.q, 'aria-label': 'Buscar', oninput: function (e) { F.q = e.target.value; self.lista(); } }));
      tela.appendChild(busca);
      var chips = h('div', { class: 'chips' }), pers = [['tudo', 'Tudo'], ['mes', 'Este mês'], ['30', '30 dias'], ['ano', 'Este ano']];
      pers.forEach(function (p) { chips.appendChild(h('button', { class: 'chip' + (F.per === p[0] ? ' on' : ''), type: 'button', onclick: function (e) { F.per = p[0]; chips.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('on'); }); e.currentTarget.classList.add('on'); self.lista(); } }, p[1])); });
      tela.appendChild(chips);
      var sEt = UI.select(nomes('etapas', 'nome'), F.etapa, 'Todas as etapas'), sFo = UI.select(nomes('fornecedores', 'nome'), F.forn, 'Todos os fornecedores');
      sEt.onchange = function () { F.etapa = sEt.value; self.lista(); }; sFo.onchange = function () { F.forn = sFo.value; self.lista(); };
      tela.appendChild(h('div', { class: 'linha2' }, sEt, sFo));
      tela.appendChild(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        h('button', { class: 'btn', type: 'button', onclick: function () { Lanc.novaNota(); } }, UI.icone('mais2', 18), 'Nova nota'),
        h('button', { class: 'btn ia', type: 'button', onclick: function () { Lanc.lerPedido(); } }, UI.icone('faisca', 18), 'Ler pedido com IA')));
      self.resumo = h('div', { class: 'cartao dest', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px' } });
      tela.appendChild(self.resumo);
      self.corpo = h('div', { style: { display: 'grid', gap: '10px' } });
      tela.appendChild(self.corpo);
      self.lista();
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) this.lista(); },
    lista: function () {
      CO.recalcularAltas();
      var self = this, hoje = U.hoje(), q = U.norm(F.q);
      var notas = U.agruparNotas(Store.db.lancamentos).filter(function (n) {
        if (F.forn && n.fornecedor !== F.forn) return false;
        if (F.etapa && !n.linhas.some(function (r) { return r.etapa === F.etapa; })) return false;
        if (F.per === 'mes' && U.mesDe(n.data) !== hoje.slice(0, 7)) return false;
        if (F.per === 'ano' && (n.data || '').slice(0, 4) !== hoje.slice(0, 4)) return false;
        if (F.per === '30' && !(n.data && U.diasEntre(n.data, hoje) <= 30 && U.diasEntre(n.data, hoje) >= 0)) return false;
        if (q) { var txt = U.norm([n.fornecedor, n.nf].concat(n.linhas.map(function (r) { return [r.item, r.categoria, r.etapa, r.obs, r.forma_pag].join(' '); })).join(' ')); if (txt.indexOf(q) < 0) return false; }
        return true;
      }).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : (a.data || '') > (b.data || '') ? -1 : 0; });
      var total = notas.reduce(function (s, n) { return U.arred(s + n.total); }, 0);
      self.resumo.innerHTML = '';
      self.resumo.appendChild(h('div', null, h('div', { class: 'lbl' }, 'Total do filtro'), h('div', { class: 'sub2' }, notas.length + (notas.length === 1 ? ' nota' : ' notas'))));
      self.resumo.appendChild(h('div', { style: { fontSize: '22px', fontWeight: 800 }, class: 'num' }, U.fmtR(total)));
      self.sub.textContent = U.agruparNotas(Store.db.lancamentos).length + ' notas · ' + U.ativos(Store.db.lancamentos).length + ' itens';
      self.corpo.innerHTML = '';
      if (!notas.length) { self.corpo.appendChild(h('div', { class: 'vazio' }, F.q || F.etapa || F.forn || F.per !== 'tudo' ? 'Nada encontrado com esses filtros.' : 'Nenhuma nota ainda. Toque em "Nova nota" ou "Ler pedido com IA".')); return; }
      var meses = [], porMes = {};
      notas.forEach(function (n) { var m = U.mesDe(n.data) || 'sem'; if (!porMes[m]) { porMes[m] = []; meses.push(m); } porMes[m].push(n); });
      meses.forEach(function (m) {
        var soma = porMes[m].reduce(function (s, n) { return U.arred(s + n.total); }, 0);
        var aberto = F.q ? true : (abertos['m' + m] !== undefined ? abertos['m' + m] : m === hoje.slice(0, 7));
        var cont = h('div', { style: { display: aberto ? 'grid' : 'none', gap: '8px', marginTop: '8px' } });
        var cab = h('button', { class: 'mes-cab', type: 'button', 'aria-expanded': String(aberto), onclick: function () {
          var a = cab.getAttribute('aria-expanded') !== 'true'; cab.setAttribute('aria-expanded', String(a)); cont.style.display = a ? 'grid' : 'none'; abertos['m' + m] = a; guardarAbertos();
        } }, h('span', { class: 't' }, U.nomeMes(m === 'sem' ? '' : m) || 'Sem data'), h('span', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, h('span', { class: 'tot num' }, U.fmtR(soma)), h('span', { class: 'seta' }, UI.icone('seta', 16))));
        porMes[m].forEach(function (n) { cont.appendChild(self.cartaoNota(n)); });
        self.corpo.appendChild(h('div', null, cab, cont));
      });
    },
    cartaoNota: function (n) {
      if (!CO.altasPreco) CO.recalcularAltas();
      var ALTAS = CO.altasPreco;
      var corpo = h('div', { class: 'corpo', style: { display: 'none' } }), aberta = false;
      n.linhas.forEach(function (r) {
        var det = [r.qtd ? U.fmtNum(r.qtd) + ' ' + (r.unidade || '') : '', r.valor_unit ? '× ' + U.fmtR(r.valor_unit) : '', r.etapa].filter(Boolean).join(' · ');
        corpo.appendChild(h('div', { class: 'it' }, h('div', { class: 'n' }, r.item), h('div', { class: 'v num' }, U.fmtR(r.valor_total)), h('div', { class: 'd' }, det), r.obs ? h('div', { class: 'd', style: { gridColumn: '1/-1' } }, r.obs) : null));
      });
      var acoes = h('div', { class: 'acoes' }, h('button', { class: 'btn sec peq', type: 'button', onclick: function () { Lanc.editarNota(n); } }, 'Editar'));
      if (n.anexo) acoes.appendChild(h('a', { class: 'btn sec peq', href: n.anexo, target: '_blank', rel: 'noopener' }, 'Ver anexo'));
      acoes.appendChild(h('button', { class: 'btn perigo peq', type: 'button', onclick: function () {
        UI.confirmar('Excluir esta nota de ' + (n.fornecedor || '') + ' (' + U.fmtR(n.total) + ', ' + n.linhas.length + ' itens)?', 'Excluir', true).then(function (ok) { if (ok) { n.linhas.forEach(function (r) { Store.excluir('lancamentos', r.id); }); UI.toast('Nota excluída.'); } });
      } }, 'Excluir'));
      corpo.appendChild(acoes);
      var etapas = {}; n.linhas.forEach(function (r) { if (r.etapa) etapas[r.etapa] = 1; });
      var autor = n.linhas[0] && n.linhas[0].por ? String(n.linhas[0].por).split('@')[0] : '';
      var ks = Object.keys(etapas);
      var altas = n.linhas.filter(function (r) { return ALTAS[r.id]; });
      var cab = h('button', { class: 'cab', type: 'button', 'aria-expanded': 'false', onclick: function () { aberta = !aberta; corpo.style.display = aberta ? 'block' : 'none'; cab.setAttribute('aria-expanded', String(aberta)); } },
        h('span', { class: 'forn' }, n.fornecedor || '—'), h('span', { class: 'val num' }, U.fmtR(n.total)),
        h('span', { class: 'meta' }, [U.fmtData(n.data), n.nf ? 'NF ' + n.nf : '', n.linhas.length + (n.linhas.length === 1 ? ' item' : ' itens'), ks.length === 1 ? ks[0] : (ks.length > 1 ? ks.length + ' etapas' : ''), autor && autoresDiferentes() ? 'por ' + autor : ''].filter(Boolean).join(' · '), altas.length ? h('span', { class: 'etq av', style: { marginLeft: '6px' }, title: altas.map(function (r) { return r.item + ': ' + Math.round(ALTAS[r.id].pct * 100) + '% acima da média'; }).join('; ') }, 'preço alto') : null),
        h('span', { class: 'meta', style: { textAlign: 'right' } }, n.anexo ? '📎' : ''));
      return h('div', { class: 'nota' }, cab, corpo);
    }
  };

  function autoresDiferentes() { var o = {}; U.ativos(Store.db.lancamentos).forEach(function (r) { if (r.por) o[r.por] = 1; }); return Object.keys(o).length > 1; }

  Lanc.novaNota = function (pre) { abrirEditor(null, pre); };
  Lanc.editarNota = function (n) { abrirEditor(n); };

  // ================================================================ EDITOR DA NOTA
  var editorAberto = null;

  function abrirEditor(nota, pre) {
    var forn = U.ativos(Store.db.fornecedores), formas = nomes('forma_pag', 'nome'), cartoes = nomes('cartoes', 'nome'), etapas = nomes('etapas', 'nome');
    var cat = U.ativos(Store.db.cat_itens), unidades = nomes('unidades', 'sigla');
    var categorias = Object.keys(cat.reduce(function (o, c) { if (c.categoria) o[c.categoria] = 1; return o; }, {})).sort();
    var base = nota ? nota.linhas[0] : {}, cp = U.parseComprovante(base.comprovante || '');
    var estado = { anexo: nota && nota.anexo || '', mudou: false, grupo: nota && nota.grupo || (nota && nota.linhas[0] && nota.linhas[0].grupo) || '', itens: [] };

    var iData = h('input', { type: 'date', value: base.data || U.hoje() });
    var iForn = h('input', { type: 'text', list: 'dl-forn', value: base.fornecedor || '', autocomplete: 'off', placeholder: 'Quem vendeu / prestou o serviço' });
    var sFormas = UI.select(formas, base.forma_pag || '', 'Selecione…'), sCartao = UI.select(cartoes, base.cartao || '', 'Qual cartão?');
    var campoCartao = UI.campo('Cartão', sCartao); campoCartao.style.display = ehCartao(base.forma_pag) ? '' : 'none';
    sFormas.onchange = function () { campoCartao.style.display = ehCartao(sFormas.value) ? '' : 'none'; };
    var iNf = h('input', { type: 'text', value: cp.nf || '', placeholder: 'Nº da nota ou do pedido', autocomplete: 'off' });
    var sEtapa = UI.select(etapas, '', 'Etapa padrão dos itens');
    var dlF = UI.datalist('dl-forn', forn.map(function (f) { return f.nome; })), dlI = UI.datalist('dl-itens', cat.map(function (c) { return c.item; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    var addForn = h('button', { class: 'btn sec', type: 'button', style: { height: '44px', padding: '0 14px' }, title: 'Cadastrar fornecedor', onclick: function () { novoFornecedor(function (nome) { iForn.value = nome; }); } }, '+');
    var blocoForn = h('div', { class: 'campo' }, h('label', { for: 'ed-forn' }, 'Fornecedor / profissional'), h('div', { style: { display: 'flex', gap: '8px' } }, h('div', { style: { flex: 1, minWidth: 0 } }, iForn), addForn));
    iForn.id = 'ed-forn';

    var avisoIA = h('div', { class: 'oculto' });
    var anexoBox = h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } });
    function desenharAnexo() {
      anexoBox.innerHTML = '';
      if (estado.anexo) {
        anexoBox.appendChild(h('a', { class: 'btn sec peq', href: estado.anexo, target: '_blank', rel: 'noopener' }, '📎 Ver anexo'));
        anexoBox.appendChild(h('button', { class: 'link', type: 'button', onclick: function () { estado.anexo = ''; estado.mudou = true; desenharAnexo(); } }, 'Remover'));
      } else {
        anexoBox.appendChild(h('button', { class: 'btn sec peq', type: 'button', onclick: function () {
          UI.escolherArquivo().then(function (f) { if (!f) return; var c = UI.carregando('Enviando anexo…');
            UI.lerArquivo(f).then(function (a) { return Store.upload('pedidos', a.nome, a.mime, a.base64); }).then(function (r) { estado.anexo = r.url; estado.mudou = true; desenharAnexo(); UI.toast('Anexo enviado.'); })
              .catch(function (e) { UI.toast(e.message, 'er'); }).then(function () { c.fechar(); }); });
        } }, '📎 Anexar foto ou PDF'));
      }
    }
    desenharAnexo();

    var listaItens = h('div', { style: { display: 'grid', gap: '10px' } });
    var totalEl = h('div', { class: 'v num' }, 'R$ 0,00'), confEl = h('div', { class: 'oculto' });
    var iTotalPedido = UI.moeda('', function () { atualizarTotal(); });

    function atualizarTotal() {
      estado.mudou = true;
      var soma = estado.itens.reduce(function (s, it) { return U.arred(s + it.ler().valor_total); }, 0);
      totalEl.textContent = U.fmtR(soma);
      var ped = iTotalPedido.valorNum();
      confEl.className = ped > 0 ? 'aviso ' + (Math.abs(ped - soma) < 0.02 ? 'ok' : 'av') : 'oculto';
      confEl.textContent = ped > 0 ? (Math.abs(ped - soma) < 0.02 ? '✓ Os itens somam exatamente o total do pedido.' : 'Os itens somam ' + U.fmtR(soma) + ' e o pedido diz ' + U.fmtR(ped) + ' (diferença de ' + U.fmtR(Math.abs(ped - soma)) + '). Confira frete, desconto ou item faltando.') : '';
    }

    function addItem(dados) {
      var it = criarItem(dados || {}, { categorias: categorias, unidades: unidades, etapas: etapas, cat: cat, etapaPadrao: function () { return sEtapa.value; }, ignorarIds: nota ? nota.linhas.map(function (r) { return r.id; }) : [],
        aoMudar: atualizarTotal, remover: function (x) { estado.itens = estado.itens.filter(function (i) { return i !== x; }); x.el.remove(); renumerar(); atualizarTotal(); } });
      estado.itens.push(it); listaItens.appendChild(it.el); renumerar(); atualizarTotal(); return it;
    }
    function renumerar() { estado.itens.forEach(function (it, i) { it.numero(i + 1, estado.itens.length > 1); }); }

    if (nota) nota.linhas.forEach(function (r) { addItem(r); }); else addItem({});
    estado.mudou = false;

    var salvar = h('button', { class: 'btn', type: 'button' }, 'Salvar nota');
    var api = UI.folha(nota ? 'Editar nota' : 'Nova nota', [
      dlF, dlI,
      h('button', { class: 'btn ia', type: 'button', onclick: function () { Lanc.lerPedido(api); } }, UI.icone('faisca', 18), 'Ler pedido, nota ou print com IA'),
      avisoIA,
      h('div', { class: 'linha2' }, UI.campo('Data', iData), UI.campo('Nº da nota / pedido', iNf)),
      blocoForn,
      h('div', { class: 'linha2' }, UI.campo('Forma de pagamento', sFormas), campoCartao),
      UI.campo('Etapa padrão (aplicada aos itens novos)', sEtapa),
      anexoBox,
      h('hr', { class: 'sep' }),
      h('div', { class: 'lbl' }, 'Itens da nota'), listaItens,
      h('button', { class: 'btn sec', type: 'button', onclick: function () { var it = addItem({}); it.focar(); } }, UI.icone('mais2', 18), 'Adicionar item'),
      h('div', { class: 'linha2' }, UI.campo('Total do pedido (para conferir — opcional)', iTotalPedido), h('div')), confEl
    ], { pe: [h('div', null, h('div', { class: 'lbl' }, 'Total da nota'), totalEl), salvar], confirmarSaida: function () { return estado.mudou; }, aoFechar: function () { editorAberto = null; } });
    editorAberto = { api: api, estado: estado, campos: { data: iData, forn: iForn, nf: iNf, forma: sFormas, cartao: sCartao, etapa: sEtapa, totalPedido: iTotalPedido }, addItem: addItem, avisoIA: avisoIA, desenharAnexo: desenharAnexo, atualizarTotal: atualizarTotal, campoCartao: campoCartao, formas: formas, etapas: etapas, forn: forn, cat: cat };

    salvar.onclick = function () {
      var erros = [], data = iData.value, fornome = iForn.value.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) erros.push('Informe a data.');
      if (!fornome) erros.push('Informe o fornecedor.');
      var linhas = estado.itens.map(function (i) { return i.ler(); }).filter(function (l) { return l.item || l.valor_total; });
      if (!linhas.length) erros.push('Coloque pelo menos um item.');
      linhas.forEach(function (l, i) { if (!l.item) erros.push('Item ' + (i + 1) + ': falta o nome.'); else if (!(l.valor_total > 0)) erros.push('Item ' + (i + 1) + ' (' + l.item + '): falta o valor.'); });
      if (erros.length) { UI.toast(erros[0], 'er'); return; }
      var f = U.ativos(Store.db.fornecedores).find(function (x) { return U.norm(x.nome) === U.norm(fornome); });
      if (!f) { f = Store.salvar('fornecedores', { nome: fornome, tipo: 'Fornecedor' }); UI.toast('Fornecedor "' + fornome + '" cadastrado.'); fornome = f.nome; } else fornome = f.nome;
      var grupo = estado.grupo || Store.novoId('g');
      var comum = { data: data, fornecedor: fornome, tipo_forn: f.tipo || 'Fornecedor', forma_pag: sFormas.value, cartao: ehCartao(sFormas.value) ? sCartao.value : '', comprovante: U.montarComprovante(iNf.value, estado.anexo), grupo: grupo };
      var mantidos = {};
      linhas.forEach(function (l) {
        var r = Object.assign({}, comum, { id: l.id || undefined, etapa: l.etapa, tipo_lanc: l.tipo_lanc, categoria: l.categoria, item: l.item, unidade: l.unidade, qtd: l.qtd, valor_unit: l.valor_unit, valor_total: l.valor_total, obs: l.obs, excluido: false });
        var salvo = Store.salvar('lancamentos', r); mantidos[salvo.id] = 1;
      });
      if (nota) nota.linhas.forEach(function (r) { if (!mantidos[r.id]) Store.excluir('lancamentos', r.id); });
      var total = linhas.reduce(function (s, l) { return U.arred(s + l.valor_total); }, 0);
      estado.mudou = false; api.fechar();
      UI.toast('Nota salva: ' + linhas.length + (linhas.length === 1 ? ' item' : ' itens') + ', ' + U.fmtR(total) + '.');
    };

    // colar print (Ctrl+V) dentro da janela
    function colar(e) {
      var itens = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < itens.length; i++) if (/^image\//.test(itens[i].type)) { var f = itens[i].getAsFile(); if (f) { e.preventDefault(); Lanc.lerPedido(api, f); return; } }
    }
    document.addEventListener('paste', colar);
    var fecharOrig = api.fechar; api.fechar = function () { document.removeEventListener('paste', colar); fecharOrig(); };

    if (pre) preencher(pre.dados, pre.anexo);
    return api;
  }

  // ---------------------------------------------------------- um item da nota
  function criarItem(d, ctx) {
    var iItem = h('input', { type: 'text', list: 'dl-itens', value: d.item || '', autocomplete: 'off', placeholder: 'Ex.: Cimento' });
    var sCat = UI.select(ctx.categorias, d.categoria || '', 'Categoria'), sEt = UI.select(ctx.etapas, d.etapa || ctx.etapaPadrao() || '', 'Etapa');
    var sUn = UI.select(ctx.unidades, d.unidade || '', 'Un.'), iQtd = h('input', { type: 'text', inputmode: 'decimal', class: 'num', value: d.qtd ? String(d.qtd).replace('.', ',') : '', placeholder: '0', autocomplete: 'off' });
    var iVu = UI.moeda(d.valor_unit || ''), iTot = UI.moeda(d.valor_total || '');
    var sTipo = UI.select(['Material', 'Empreitada'], d.tipo_lanc || 'Material'), iObs = h('input', { type: 'text', value: d.obs || '', placeholder: 'Observação (opcional)', autocomplete: 'off' });
    var hist = h('div', { class: 'oculto' }), num = h('b', null, 'Item');
    var rm = h('button', { class: 'rm', type: 'button' }, 'Remover');
    var el = h('div', { class: 'item-ed' + (d._rev ? ' rev' : '') }, h('div', { class: 'topo-i' }, num, rm), UI.campo('Item', iItem),
      h('div', { class: 'linha2' }, UI.campo('Categoria', sCat), UI.campo('Etapa', sEt)),
      h('div', { class: 'linha3' }, UI.campo('Unidade', sUn), UI.campo('Quantidade', iQtd), UI.campo('Valor unit.', iVu)),
      h('div', { class: 'linha2' }, UI.campo('Total do item', iTot), UI.campo('Tipo', sTipo)), UI.campo('Observação', iObs), hist);
    if (d._rev) el.insertBefore(h('div', { class: 'etq lar', style: { alignSelf: 'flex-start' } }, 'Revisar: item fora do catálogo'), el.children[1]);
    var it = { el: el, id: d.id || '' };
    function qtd() { var n = U.parseNum(iQtd.value); return isNaN(n) ? 0 : n; }
    function recalcTotal() { var q = qtd(), v = iVu.valorNum(); if (q > 0 && v > 0) iTot.definir(U.arred(q * v)); }
    function atualizarHist() {
      var nome = iItem.value.trim(); hist.className = 'oculto'; if (!nome) return;
      var linhas = U.ativos(Store.db.lancamentos).filter(function (r) { return ctx.ignorarIds.indexOf(r.id) < 0; });
      var hs = U.historico(linhas, nome, sUn.value), vu = iVu.valorNum();
      if (!hs) { hist.className = 'sub2'; hist.textContent = 'Primeira compra deste item.'; return; }
      var txt = 'Última compra: ' + U.fmtR(hs.ultimo.valor) + (hs.ultimo.data ? ' em ' + U.fmtDataCurta(hs.ultimo.data) : '') + (hs.ultimo.fornecedor ? ' (' + hs.ultimo.fornecedor + ')' : '') + (hs.n > 1 ? ' · média ' + U.fmtR(hs.media) + ' · menor ' + U.fmtR(hs.min.valor) : '');
      var cls = 'sub2';
      if (vu > 0) { var v = U.variacao(vu, hs.ultimo.valor); if (v > 0.05) { txt += ' → ' + Math.round(v * 100) + '% acima da última'; cls = 'aviso av'; } else if (v < -0.05) { txt += ' → ' + Math.round(-v * 100) + '% mais barato'; cls = 'aviso ok'; } }
      hist.className = cls; hist.textContent = txt;
    }
    iItem.addEventListener('change', function () {
      var c = ctx.cat.find(function (x) { return U.norm(x.item) === U.norm(iItem.value); });
      if (c) { if (!sCat.value) sCat.value = c.categoria || ''; if (!sUn.value && c.unidade_pad) sUn.value = c.unidade_pad; if (c.tipo_item === 'Empreitada') sTipo.value = 'Empreitada'; }
      atualizarHist(); ctx.aoMudar();
    });
    iQtd.addEventListener('input', function () { recalcTotal(); atualizarHist(); ctx.aoMudar(); });
    iVu.addEventListener('input', function () { recalcTotal(); atualizarHist(); ctx.aoMudar(); });
    iTot.addEventListener('input', function () { var q = qtd(), t = iTot.valorNum(); if (q > 0 && t > 0) iVu.definir(U.arred(t / q)); atualizarHist(); ctx.aoMudar(); });
    [sCat, sEt, sUn, sTipo, iObs].forEach(function (c) { c.addEventListener('change', function () { atualizarHist(); ctx.aoMudar(); }); });
    rm.onclick = function () { ctx.remover(it); };
    it.numero = function (n, varios) { num.textContent = 'Item ' + n; rm.style.display = varios ? '' : 'none'; };
    it.focar = function () { iItem.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    it.ler = function () {
      var q = qtd(), vu = iVu.valorNum(), t = iTot.valorNum();
      if (!t && q > 0 && vu > 0) t = U.arred(q * vu);
      return { id: it.id, item: iItem.value.trim(), categoria: sCat.value, etapa: sEt.value, unidade: sUn.value, qtd: q || '', valor_unit: vu || '', valor_total: U.arred(t), tipo_lanc: sTipo.value, obs: iObs.value.trim() };
    };
    atualizarHist();
    return it;
  }

  function novoFornecedor(aoCriar) {
    var nome = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Nome' }), tipo = UI.select(['Fornecedor', 'Pedreiro', 'Arquiteto', 'Engenheiro', 'Eletricista', 'Encanador', 'Pintor', 'Gesseiro', 'Outro'], 'Fornecedor');
    var f; var ok = h('button', { class: 'btn', type: 'button', onclick: function () {
      var n = nome.value.trim(); if (!n) { UI.toast('Digite o nome.', 'er'); return; }
      var ja = U.ativos(Store.db.fornecedores).find(function (x) { return U.norm(x.nome) === U.norm(n); });
      var r = ja || Store.salvar('fornecedores', { nome: n, tipo: tipo.value }); f.fechar(); aoCriar(r.nome); if (ja) UI.toast('Esse fornecedor já existia.');
    } }, 'Cadastrar');
    f = UI.folha('Novo fornecedor', [UI.campo('Nome', nome), UI.campo('Tipo', tipo)], { pe: [h('div'), ok] });
    nome.focus();
  }
  Lanc.novoFornecedor = novoFornecedor;

  // ================================================================ IA: LER PEDIDO
  /** Abre o seletor (ou usa o arquivo dado), manda para a IA e preenche a nota. api = janela já aberta (opcional). */
  Lanc.lerPedido = function (api, arquivo) {
    var pega = arquivo ? Promise.resolve(arquivo) : UI.escolherArquivo('image/*,application/pdf');
    pega.then(function (f) {
      if (!f) return;
      var c = UI.carregando('Lendo o pedido…');
      var a;
      return UI.lerArquivo(f).then(function (arq) {
        a = arq; c.texto('A IA está lendo os itens…');
        var payload = { mime: a.mime, base64: a.base64,
          catalogo: U.ativos(Store.db.cat_itens).map(function (x) { return (x.categoria || '') + ' | ' + (x.item || ''); }),
          etapas: nomes('etapas', 'nome'), fornecedores: nomes('fornecedores', 'nome'), formas: nomes('forma_pag', 'nome') };
        var ler = Store.ia('ia_pedido', payload);
        var enviar = Store.upload('pedidos', a.nome, a.mime, a.base64).then(function (r) { return r.url; }, function () { return ''; });
        return Promise.all([ler, enviar]);
      }).then(function (r) {
        c.fechar();
        var dados = r[0].dados, anexo = r[1];
        if (!dados || !(dados.itens || []).length) { UI.toast('Não consegui achar itens nesse arquivo. Tente uma foto mais nítida, de frente.', 'er'); return; }
        if (editorAberto && document.body.contains(editorAberto.api.el)) preencher(dados, anexo); else abrirEditor(null, { dados: dados, anexo: anexo });
      }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui ler o pedido.', 'er'); });
    });
  };

  /** Converte um item lido pela IA no formato do editor. Exposta para testes. */
  Lanc.itemDaIA = function (x, ctx) {
    var cat = ctx.cat, linhas = ctx.linhas, etapas = ctx.etapas, padrao = ctx.etapaPadrao || '';
    var c = x.item_catalogo ? cat.find(function (k) { return U.norm(k.item) === U.norm(x.item_catalogo); }) : null;
    if (!c) c = U.melhor(x.descricao, cat, function (k) { return k.item; }, 0.67);
    var unidade = U.unidadePedido(x.unidade, x.descricao);
    var q = Number(x.quantidade) || 0, vu = Number(x.valor_unitario) || 0, t = Number(x.valor_total) || 0;
    if (!t && q && vu) t = U.arred(q * vu); if (!vu && q && t) vu = U.arred(t / q);
    var nome = c ? c.item : limparDescricao(x.descricao);
    var etapa = x.etapa ? (U.melhor(x.etapa, etapas, function (e) { return e; }, 0.7) || '') : '';
    if (!etapa) { var ult = U.ativos(linhas).filter(function (r) { return U.norm(r.item) === U.norm(nome) && r.etapa; }).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; })[0]; etapa = ult ? ult.etapa : padrao; }
    return { item: nome, categoria: c ? c.categoria : (x.categoria || ''), etapa: etapa, unidade: unidade, qtd: q, valor_unit: vu, valor_total: t,
      tipo_lanc: c && c.tipo_item === 'Empreitada' ? 'Empreitada' : (x.tipo === 'Empreitada' ? 'Empreitada' : 'Material'),
      obs: nome !== x.descricao ? 'Pedido: ' + x.descricao : '', _rev: !c || x.ilegivel };
  };
  function limparDescricao(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function preencher(dados, anexo) {
    var E = editorAberto; if (!E) return;
    var c = E.campos, aviso = [];
    if (dados.data) c.data.value = dados.data;
    if (dados.numero) c.nf.value = dados.numero;
    var f = dados.fornecedor ? U.melhor(dados.fornecedor, E.forn, function (x) { return x.nome; }, 0.5) : null;
    if (f) c.forn.value = f.nome; else if (dados.fornecedor) { c.forn.value = dados.fornecedor; aviso.push('Fornecedor "' + dados.fornecedor + '" não está no cadastro — será cadastrado ao salvar. Se já existe com outro nome, escolha na lista.'); }
    var fp = dados.forma_pagamento ? U.melhor(dados.forma_pagamento, E.formas, function (x) { return x; }, 0.5) : null;
    if (fp) { c.forma.value = fp; E.campoCartao.style.display = ehCartao(fp) ? '' : 'none'; } else if (dados.forma_pagamento) aviso.push('Forma de pagamento no pedido: "' + dados.forma_pagamento + '" — escolha a correspondente.');
    if (dados.total) c.totalPedido.definir(dados.total);
    if (anexo) { E.estado.anexo = anexo; E.desenharAnexo(); } else aviso.push('O arquivo não foi anexado à nota (sem conexão com o Drive agora). Anexe depois, se quiser.');
    // limpa itens vazios antes de acrescentar
    E.estado.itens.filter(function (i) { var l = i.ler(); return !l.item && !l.valor_total; }).forEach(function (i) { i.el.remove(); E.estado.itens = E.estado.itens.filter(function (x) { return x !== i; }); });
    var ctx = { cat: E.cat, linhas: Store.db.lancamentos, etapas: E.etapas, etapaPadrao: c.etapa.value };
    var rev = 0;
    dados.itens.forEach(function (x) { var d = Lanc.itemDaIA(x, ctx); if (d._rev) rev++; E.addItem(d); });
    E.atualizarTotal();
    var soma = E.estado.itens.reduce(function (s, i) { return U.arred(s + i.ler().valor_total); }, 0);
    var txt = 'A IA leu ' + dados.itens.length + (dados.itens.length === 1 ? ' item' : ' itens') + ' (' + U.fmtR(soma) + '). Confira antes de salvar.' + (rev ? ' ' + rev + (rev === 1 ? ' item está marcado' : ' itens estão marcados') + ' em laranja por não estarem no catálogo.' : '');
    E.avisoIA.className = 'aviso az'; E.avisoIA.innerHTML = '';
    E.avisoIA.appendChild(h('div', { style: { fontWeight: 700 } }, txt)); aviso.forEach(function (a) { E.avisoIA.appendChild(h('div', { style: { marginTop: '4px' } }, a)); });
    E.estado.mudou = true;
    E.api.corpo.scrollTop = 0;
  }
  Lanc._preencher = preencher;
})();
