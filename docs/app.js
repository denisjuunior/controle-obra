/* Controle de Obra — estrutura do app: entrada/login, menu, rotas, Painel e Mais. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store, CFG = window.CO_CONFIG || {};
  CO.paginas = {};
  var atual = '', raiz;

  // [rota, rótulo, ícone, secundário]: no celular os secundários ficam dentro de "Mais"; no computador todos aparecem no menu lateral
  var MENU = [['painel', 'Painel', 'painel'], ['lanc', 'Lançar', 'lanc'], ['orc', 'Orçamento', 'orc', 1], ['caixa', 'Caixa', 'caixa', 1], ['fotos', 'Fotos', 'fotos'], ['precos', 'Preços', 'precos'], ['rel', 'Relatórios', 'rel', 1], ['ferr', 'Ferramentas', 'faisca', 1], ['cad', 'Cadastros', 'cad', 1], ['mais', 'Mais', 'mais']];

  CO.recalcularAltas = function () { var m = {}; U.altasDePreco(Store.db.lancamentos).forEach(function (x) { m[x.linha.id] = x; }); CO.altasPreco = m; return m; };
  CO.pref = function () { return Object.assign({ cidade: 'Mirassol, SP', raio: 10 }, Store.meta.pref || {}); };
  CO.salvarPref = function (p) { Store.meta.pref = Object.assign(CO.pref(), p); Store.persistirMeta(); };

  // ---------------------------------------------------------- topo com situação da sincronização
  var ROTULO = { ok: ['Sincronizado', 'ok'], sincronizando: ['Sincronizando…', 'az'], offline: ['Sem internet', 'av'], erro: ['Erro ao sincronizar', 'er'], login: ['Entre com o Google', 'av'], local: ['Só neste aparelho', 'av'] };
  CO.topo = function (titulo, sub, extra) {
    var r = ROTULO[Store.status] || ROTULO.ok;
    var pill = h('span', { class: 'etq ' + r[1], title: Store.erro || '', 'data-pill': '1' }, r[0]);
    return h('div', { class: 'topo' }, h('div', null, h('h1', null, titulo), sub ? h('div', { class: 'sub' }, sub) : null), h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, extra, pill));
  };
  function atualizarPill() {
    var r = ROTULO[Store.status] || ROTULO.ok;
    document.querySelectorAll('[data-pill]').forEach(function (p) { p.textContent = r[0]; p.className = 'etq ' + r[1]; p.title = Store.erro || ''; });
  }

  // ---------------------------------------------------------- navegação
  CO.irPara = function (nome) { if (location.hash !== '#/' + nome) location.hash = '#/' + nome; else desenhar(); };
  function desenhar() {
    var nome = (location.hash.replace('#/', '') || 'painel').split('?')[0];
    if (!CO.paginas[nome]) nome = 'painel';
    atual = nome;
    document.querySelectorAll('.nav button[data-p]').forEach(function (b) { var pai = (CO.paiDe && CO.paiDe[nome]) || nome; b.classList.toggle('on', b.dataset.p === pai); b.setAttribute('aria-current', b.dataset.p === pai ? 'page' : 'false'); });
    var tela = document.getElementById('tela'); tela.innerHTML = '';
    CO.paginas[nome].montar(tela);
    window.scrollTo(0, 0);
  }
  function montarCasca() {
    raiz.innerHTML = '';
    var nav = h('nav', { class: 'nav', 'aria-label': 'Menu principal' }, h('div', { class: 'marca' }, 'Controle de Obra'));
    MENU.forEach(function (m) {
      nav.appendChild(h('button', { type: 'button', class: m[3] ? 'sec' : '', 'data-p': m[0], onclick: function () { CO.irPara(m[0]); } }, UI.icone(m[2]), m[1]));
    });
    raiz.appendChild(nav);
    raiz.appendChild(h('main', { id: 'tela', class: 'tela' }));
    window.addEventListener('hashchange', desenhar);
    desenhar();
  }

  // ---------------------------------------------------------- entrada / login
  function telaEntrada() {
    raiz.innerHTML = '';
    var botao = h('div', { id: 'gbtn', style: { minHeight: '44px' } });
    var local = h('button', { class: 'btn sec', type: 'button', onclick: function () { Store.usarLocal(); iniciarApp(); } }, 'Experimentar só neste aparelho');
    var conf = Store.configurado();
    raiz.appendChild(h('div', { class: 'tela', style: { justifyContent: 'center', minHeight: '100dvh', textAlign: 'center', alignItems: 'center' } },
      h('img', { src: 'icons/icon-192.png', width: 84, height: 84, alt: '', style: { borderRadius: '20px' } }),
      h('h1', { style: { margin: '6px 0 0', fontSize: '28px', letterSpacing: '-.03em' } }, 'Controle de Obra'),
      h('div', { class: 'sub2' }, 'Sua casa, seus gastos, tudo no bolso.'),
      conf ? botao : h('div', { class: 'aviso av' }, 'Servidor ainda não ligado (falta preencher o config.js). Você pode experimentar neste aparelho.'),
      local));
    if (conf) Store.auth.iniciar().then(function () { Store.auth.botao(document.getElementById('gbtn')); Store.auth.pedir(); });
  }

  function precisaLogin() { return Store.configurado() && Store.meta.modo !== 'local' && !Store.auth.token(); }

  function iniciarApp() {
    if (Store.meta.modo !== 'local' && precisaLogin()) { telaEntrada(); return; }
    montarCasca();
    if (Store.meta.modo !== 'local') Store.auth.iniciar().then(function () { Store.sync(); });
  }

  var rep = null;
  Store.on(function () {
    atualizarPill();
    if (precisaLogin() && !document.querySelector('.nav')) return;
    if (Store.status === 'login' && Store.meta.modo !== 'local' && precisaLogin()) { telaEntrada(); return; }
    if (!document.querySelector('.nav') && Store.auth.token()) { iniciarApp(); return; }
    var p = CO.paginas[atual];
    if (p && p.aoMudar) { clearTimeout(rep); rep = setTimeout(function () { if (!document.querySelector('.fundo')) p.aoMudar(); }, 250); }
  });

  // ================================================================ PAINEL
  function dadosPainel() {
    var lanc = U.ativos(Store.db.lancamentos), orc = U.ativos(Store.db.orc_itens), parc = U.ativos(Store.db.parcelas);
    var total = U.arred(lanc.reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0));
    var hoje = U.hoje(), mesAtual = hoje.slice(0, 7);
    var porMes = U.somaPor(lanc, function (r) { return U.mesDe(r.data) || 'sem'; }, function (r) { return Number(r.valor_total) || 0; });
    var meses = [], d = new Date(); d.setDate(1);
    for (var i = 11; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); var k = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); meses.push({ k: k, v: porMes[k] || 0 }); }
    var orcTotal = U.arred(orc.reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0));
    var gastoEt = U.somaPor(lanc, function (r) { return U.norm(r.etapa) || '—'; }, function (r) { return Number(r.valor_total) || 0; });
    var orcEt = U.somaPor(orc, function (r) { return U.norm(r.etapa) || '—'; }, function (r) { return Number(r.valor_total) || 0; });
    var nomes = {}; U.ativos(Store.db.etapas).forEach(function (e) { nomes[U.norm(e.nome)] = { nome: e.nome, ordem: Number(e.ordem) || 99 }; });
    lanc.forEach(function (r) { var n = U.norm(r.etapa); if (n && !nomes[n]) nomes[n] = { nome: r.etapa, ordem: 98 }; });
    var etapas = Object.keys(nomes).map(function (n) { return { nome: nomes[n].nome, ordem: nomes[n].ordem, gasto: gastoEt[n] || 0, orc: orcEt[n] || 0 }; })
      .filter(function (e) { return e.gasto > 0 || e.orc > 0; }).sort(function (a, b) { return a.ordem - b.ordem; });
    var liberado = parc.filter(function (p) { return /liberad/i.test(p.status || ''); }).reduce(function (s, p) { return s + (Number(p.valor_liberado) || 0); }, 0);
    var previsto = parc.reduce(function (s, p) { return s + (Number(p.valor_liberado) || 0); }, 0);
    var proxima = parc.filter(function (p) { return !/liberad/i.test(p.status || ''); }).sort(function (a, b) { return (a.data_prev || '9') < (b.data_prev || '9') ? -1 : 1; })[0];
    var semEtapa = lanc.filter(function (r) { return !String(r.etapa || '').trim(); }).length;
    return { lanc: lanc, total: total, mes: porMes[mesAtual] || 0, meses: meses, mesAtual: mesAtual, orcTotal: orcTotal, etapas: etapas, liberado: liberado, previsto: previsto, proxima: proxima, semEtapa: semEtapa,
      notas: U.agruparNotas(lanc).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; }).slice(0, 5) };
  }

  CO.paginas.painel = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      var d = dadosPainel(), altas = Object.keys(CO.recalcularAltas()).map(function (k) { return CO.altasPreco[k]; }).filter(function (x) { return x.linha.data >= U.somaDias(U.hoje(), -45); }).slice(0, 3);
      tela.appendChild(CO.topo('Painel', 'Como está a obra'));
      var kpi = function (rot, valor, sub, dest) { return h('div', { class: 'cartao kpi' + (dest ? ' dest' : '') }, h('div', { class: 'lbl' }, rot), h('div', { class: 'v num' }, valor), sub ? h('div', { class: 's' }, sub) : null); };
      var pct = d.orcTotal > 0 ? Math.round(d.total / d.orcTotal * 100) : null;
      tela.appendChild(h('div', { class: 'grade q4' },
        kpi('Gasto total', U.fmtR(d.total), d.lanc.length + ' itens lançados', true),
        kpi('Este mês', U.fmtR(d.mes), U.nomeMes(d.mesAtual)),
        kpi('Orçamento', d.orcTotal ? U.fmtRCurto(d.orcTotal) : '—', pct !== null ? pct + '% já gasto' : 'sem orçamento'),
        kpi('CAIXA liberado', d.previsto ? U.fmtRCurto(d.liberado) : '—', d.previsto ? 'de ' + U.fmtRCurto(d.previsto) + ' previstos' : 'sem parcelas')));

      // atenção
      var avisos = [];
      d.etapas.forEach(function (e) { if (e.orc > 0 && e.gasto > e.orc) avisos.push(['er', e.nome + ': gastou ' + U.fmtR(e.gasto) + ', ' + U.fmtR(e.gasto - e.orc) + ' acima do orçado.']); });
      d.etapas.forEach(function (e) { if (e.orc > 0 && e.gasto <= e.orc && e.gasto / e.orc >= 0.9) avisos.push(['av', e.nome + ' já usou ' + Math.round(e.gasto / e.orc * 100) + '% do orçamento.']); });
      altas.forEach(function (x) { avisos.push(['av', x.linha.item + ': pagou ' + U.fmtR(x.linha.valor_unit) + ' em ' + U.fmtDataCurta(x.linha.data) + ' (' + (x.linha.fornecedor || '') + '), ' + Math.round(x.pct * 100) + '% acima da sua média de ' + U.fmtR(x.media) + '.']); });
      if (d.semEtapa) avisos.push(['av', d.semEtapa + (d.semEtapa === 1 ? ' lançamento está' : ' lançamentos estão') + ' sem etapa.']);
      if (d.proxima && d.proxima.data_prev) { var dias = U.diasEntre(U.hoje(), d.proxima.data_prev); avisos.push(['az', 'Parcela ' + (d.proxima.numero || '') + ' da CAIXA (' + U.fmtR(d.proxima.valor_liberado) + ') ' + (dias >= 0 ? 'prevista para ' + U.fmtData(d.proxima.data_prev) : 'estava prevista para ' + U.fmtData(d.proxima.data_prev)) + ' — ' + (d.proxima.status || '')]); }
      if (avisos.length) tela.appendChild(h('div', { style: { display: 'grid', gap: '8px' } }, avisos.slice(0, 5).map(function (a) { return h('div', { class: 'aviso ' + a[0] }, a[1]); })));

      // por etapa
      if (d.etapas.length) {
        var bl = h('div', { class: 'cartao', style: { display: 'grid', gap: '12px' } }, h('div', { class: 'lbl' }, 'Gasto por etapa'));
        var maxV = Math.max.apply(null, d.etapas.map(function (e) { return Math.max(e.gasto, e.orc); })) || 1;
        d.etapas.forEach(function (e) {
          var estoura = e.orc > 0 && e.gasto > e.orc;
          var trilho = h('div', { class: 'trilho' }, h('i', { class: estoura ? 'verm' : '', style: { width: Math.max(1, e.gasto / maxV * 100) + '%' } }));
          if (e.orc > 0) trilho.appendChild(h('em', { style: { left: Math.min(99, e.orc / maxV * 100) + '%' }, title: 'Orçado ' + U.fmtR(e.orc) }));
          bl.appendChild(h('div', { class: 'barra' }, h('div', { class: 'l' }, h('b', null, e.nome), h('span', { class: 'num' }, U.fmtR(e.gasto) + (e.orc ? ' / ' + U.fmtRCurto(e.orc) : ''))), trilho));
        });
        bl.appendChild(h('div', { class: 'sub2' }, 'A marca preta é o valor orçado da etapa.'));
        tela.appendChild(bl);
      }
      // por mês
      var maxM = Math.max.apply(null, d.meses.map(function (m) { return m.v; })) || 1;
      tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'lbl' }, 'Gasto por mês (12 meses)'),
        h('div', { class: 'meses' }, d.meses.map(function (m) {
          return h('div', { class: 'm' + (m.k === d.mesAtual ? ' atual' : ''), title: U.nomeMes(m.k) + ': ' + U.fmtR(m.v) }, h('i', { style: { height: (m.v ? Math.max(3, m.v / maxM * 100) : 0) + '%' } }), h('span', null, U.mesCurto(m.k).slice(0, 3)));
        }))));
      // últimos
      var ul = h('div', { class: 'cartao' }, h('div', { class: 'lbl', style: { marginBottom: '6px' } }, 'Últimas notas'));
      if (!d.notas.length) ul.appendChild(h('div', { class: 'vazio' }, 'Nenhum lançamento ainda. Toque em "Lançar".'));
      d.notas.forEach(function (n) {
        ul.appendChild(h('button', { class: 'reg', type: 'button', onclick: function () { CO.irPara('lanc'); } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, n.fornecedor || '—'), h('div', { class: 's' }, U.fmtData(n.data) + ' · ' + n.linhas.length + (n.linhas.length === 1 ? ' item' : ' itens'))), h('b', { class: 'num' }, U.fmtR(n.total))));
      });
      tela.appendChild(ul);
      tela.appendChild(h('button', { class: 'fab', type: 'button', onclick: function () { CO.Lanc.novaNota(); } }, UI.icone('mais2', 20), 'Lançar'));
    },
    aoMudar: function () { var t = this.tela; if (t && document.body.contains(t)) { t.innerHTML = ''; this.montar(t); } }
  };

  // ================================================================ MAIS
  var instalar = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); instalar = e; });
  CO.paginas.mais = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      tela.appendChild(CO.topo('Mais', 'Conta, preferências e atalhos'));
      var email = Store.meta.modo === 'local' ? 'Modo só neste aparelho' : (Store.auth.email() || Store.meta.email || '—');
      var conta = h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'lbl' }, 'Conta e sincronização'), h('div', null, email),
        h('div', { class: 'sub2' }, Store.meta.ultimaSync ? 'Última sincronização: ' + new Date(Store.meta.ultimaSync).toLocaleString('pt-BR') : 'Ainda não sincronizado'),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button', { class: 'btn sec peq', type: 'button', onclick: function () { Store.sync().then(function () { UI.toast(Store.status === 'ok' ? 'Tudo sincronizado.' : (Store.erro || 'Sincronizando…'), Store.status === 'erro' ? 'er' : ''); }); } }, 'Sincronizar agora'),
          Store.meta.modo === 'local' ? null : h('button', { class: 'btn sec peq', type: 'button', onclick: function () { UI.confirmar('Baixar tudo da planilha de novo? Use depois de mexer pelo sistema antigo (ex.: apagar uma nota por lá).', 'Baixar tudo').then(function (ok) { if (ok) Store.recarregar().then(function () { UI.toast('Tudo baixado de novo.'); }, function (e) { UI.toast(e.message, 'er'); }); }); } }, 'Baixar tudo de novo'),
          Store.meta.modo === 'local' ? h('button', { class: 'btn peq', type: 'button', onclick: function () { Store.sairDoLocal(); location.reload(); } }, 'Levar para a nuvem') : h('button', { class: 'btn sec peq', type: 'button', onclick: function () { Store.auth.sair(); location.reload(); } }, 'Sair')));
      tela.appendChild(conta);

      var cid = h('input', { type: 'text', value: CO.pref().cidade, autocomplete: 'off' });
      var raio = UI.select([{ v: 5, t: '5 km' }, { v: 10, t: '10 km' }, { v: 25, t: '25 km' }, { v: 50, t: '50 km' }, { v: 100, t: '100 km' }], CO.pref().raio);
      var guardar = function () { CO.salvarPref({ cidade: cid.value.trim() || 'Mirassol, SP', raio: Number(raio.value) || 10 }); UI.toast('Preferências salvas.'); };
      cid.onchange = guardar; raio.onchange = guardar;
      tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'lbl' }, 'Pesquisa de preços'), h('div', { class: 'linha2' }, UI.campo('Cidade da obra', cid), UI.campo('Raio', raio)),
        h('div', { class: 'sub2' }, 'A IA procura lojas perto dessa cidade e também lojas online que entregam nela.')));

      // telas que no celular ficam fora da barra de baixo
      var atalhos = h('div', { class: 'grade so-mobile' });
      MENU.filter(function (m) { return m[3]; }).forEach(function (m) { atalhos.appendChild(h('button', { class: 'cartao atalho', type: 'button', onclick: function () { CO.irPara(m[0]); } }, UI.icone(m[2], 24), m[1])); });
      tela.appendChild(atalhos);
      if (CFG.SISTEMA_ANTIGO) {
        tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, h('div', { class: 'lbl' }, 'Sistema antigo'), h('div', { class: 'sub2' }, 'Todas as telas já estão aqui. O sistema de antes continua funcionando com a mesma planilha, caso precise conferir algo.'),
          h('div', null, h('a', { class: 'btn sec peq', href: CFG.SISTEMA_ANTIGO, target: '_blank', rel: 'noopener' }, 'Abrir sistema antigo'))));
      }
      var instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      if (!instalado) {
        var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
        tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '8px' } }, h('div', { class: 'lbl' }, 'Instalar no celular'),
          instalar ? h('button', { class: 'btn', type: 'button', onclick: function () { instalar.prompt(); } }, 'Instalar o app')
            : h('div', { class: 'sub2' }, ios ? 'No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início".' : 'No Chrome: menu ⋮ › Instalar app.')));
      }
      tela.appendChild(h('div', { class: 'sub2', style: { textAlign: 'center' } }, 'Controle de Obra · app ' + (CFG.VERSAO || '1.0') + (CFG.API_URL ? '' : ' · servidor não ligado')));
    }
  };

  // ---------------------------------------------------------- início
  CO.iniciar = function () {
    raiz = document.getElementById('app');
    Store.iniciar().then(function () {
      if (Store.meta.modo === 'local') { iniciarApp(); return; }
      if (!Store.configurado()) { telaEntrada(); return; }
      Store.auth.iniciar().then(function () { if (Store.auth.token()) iniciarApp(); else telaEntrada(); });
    });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  };
})();
