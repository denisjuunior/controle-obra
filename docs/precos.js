/* Controle de Obra — Preços: seu histórico + pesquisa de preços na internet com IA. */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var ultimaBusca = null;   // { itens: [...], fontes: [...] } — fica na tela ao voltar

  function maisCompradosRecentes() {
    var lim = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10), soma = {}, nomes = {};
    U.ativos(Store.db.lancamentos).forEach(function (r) { if ((r.data || '') < lim || !r.item) return; var k = U.norm(r.item); soma[k] = (soma[k] || 0) + (Number(r.valor_total) || 0); nomes[k] = r.item; });
    return Object.keys(soma).sort(function (a, b) { return soma[b] - soma[a]; }).slice(0, 8).map(function (k) { return nomes[k]; });
  }
  function linksBusca(nome, cidade) {
    var q = encodeURIComponent(nome);
    return [['Google', 'https://www.google.com/search?q=' + encodeURIComponent(nome + ' preço ' + cidade)], ['Shopping', 'https://www.google.com/search?tbm=shop&q=' + q], ['Mercado Livre', 'https://lista.mercadolivre.com.br/' + encodeURIComponent(nome.replace(/\s+/g, '-'))]];
  }

  CO.paginas.precos = {
    montar: function (tela) {
      var self = this; self.tela = tela; var pref = CO.pref();
      tela.appendChild(CO.topo('Preços', 'Pesquise antes de comprar'));
      var area = h('textarea', { rows: 4, placeholder: 'Um item por linha. Ex.:\nCimento CP II 50 kg\nPorcelanato 60x60 retificado\nTorneira de cozinha cromada', 'aria-label': 'Itens para pesquisar' });
      if (ultimaBusca) area.value = ultimaBusca.texto || '';
      var sug = maisCompradosRecentes();
      var chips = h('div', { class: 'chips' }, sug.map(function (n) { return h('button', { class: 'chip', type: 'button', onclick: function () { var linhas = area.value.split('\n').filter(Boolean); if (linhas.map(U.norm).indexOf(U.norm(n)) < 0) linhas.push(n); area.value = linhas.join('\n'); } }, '+ ' + n); }));
      var resultado = h('div', { style: { display: 'grid', gap: '12px' } });
      var btn = h('button', { class: 'btn ia', type: 'button' }, UI.icone('faisca', 18), 'Pesquisar com IA');
      var btnHist = h('button', { class: 'btn sec', type: 'button' }, 'Só meu histórico');
      tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, UI.campo('Itens para pesquisar', area),
        sug.length ? h('div', null, h('div', { class: 'sub2', style: { marginBottom: '6px' } }, 'Itens que você mais comprou ultimamente (toque para incluir):'), chips) : null,
        h('div', { class: 'sub2' }, 'Procurando perto de ' + pref.cidade + ' (raio de ' + pref.raio + ' km) e em lojas online que entregam aí. Mude em Mais › Pesquisa de preços.'),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, btn, btnHist)));
      tela.appendChild(resultado);
      tela.appendChild(h('div', { class: 'aviso az' }, 'A IA lê páginas de lojas na internet: preços podem mudar e a distância é uma estimativa. Confirme com a loja antes de fechar. Só aparece preço que ela realmente encontrou numa página.'));
      self.secaoGuardadas = h('div'); tela.appendChild(self.secaoGuardadas); self.guardadas();

      function lista() { return area.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 24); }
      btnHist.onclick = function () { var l = lista(); if (!l.length) { UI.toast('Digite pelo menos um item.', 'er'); return; } desenhar(l, null); };
      btn.onclick = function () {
        var l = lista(); if (!l.length) { UI.toast('Digite pelo menos um item.', 'er'); return; }
        var c = UI.carregando('Pesquisando preços…'), todas = [], fontes = [], lotes = [];
        for (var i = 0; i < l.length; i += 6) lotes.push(l.slice(i, i + 6));
        var p = Promise.resolve();
        lotes.forEach(function (lote, k) {
          p = p.then(function () {
            c.texto('Pesquisando preços… (' + (k + 1) + ' de ' + lotes.length + ')');
            return Store.ia('ia_precos', { itens: lote.map(function (n) { return { nome: n }; }), cidade: pref.cidade, raio_km: pref.raio }).then(function (r) { todas = todas.concat(r.itens || []); fontes = fontes.concat(r.fontes || []); });
          });
        });
        p.then(function () { c.fechar(); ultimaBusca = { texto: area.value, itens: todas, fontes: fontes }; desenhar(l, todas, fontes); })
          .catch(function (e) { c.fechar(); UI.toast(e.message, 'er'); desenhar(l, null); });
      };
      function desenhar(nomes, achados, fontes) {
        resultado.innerHTML = '';
        nomes.forEach(function (nome) {
          var ia = achados && (achados.find(function (x) { return U.norm(x.nome) === U.norm(nome); }) || U.melhor(nome, achados, function (x) { return x.nome; }, 0.6));
          var hist = U.historico(Store.db.lancamentos, nome, '', true);
          var card = h('div', { class: 'cartao', style: { display: 'grid', gap: '8px' } }, h('div', { style: { fontWeight: 800, fontSize: '16px' } }, nome));
          card.appendChild(hist ? h('div', { class: 'aviso az' }, 'Seu histórico: pagou ' + U.fmtR(hist.ultimo.valor) + (hist.ultimo.data ? ' em ' + U.fmtDataCurta(hist.ultimo.data) : '') + (hist.ultimo.fornecedor ? ' na ' + hist.ultimo.fornecedor : '') + (hist.n > 1 ? ' · média ' + U.fmtR(hist.media) + ' · menor ' + U.fmtR(hist.min.valor) + ' (' + hist.n + ' compras)' : '')) : h('div', { class: 'sub2' }, 'Você ainda não comprou este item (ou o nome é diferente do que lançou).'));
          if (achados) {
            if (ia && ia.ofertas && ia.ofertas.length) {
              if (ia.resumo) card.appendChild(h('div', { class: 'sub2' }, ia.resumo));
              var box = h('div');
              ia.ofertas.forEach(function (o, i) {
                var cmp = hist && hist.ultimo.valor > 0 ? U.variacao(o.preco, hist.ultimo.valor) : null;
                box.appendChild(h('div', { class: 'oferta' },
                  h('div', { style: { minWidth: 0 } }, h('div', { class: 'lj' }, (i === 0 ? '🏷️ ' : '') + o.loja), h('div', { class: 'sub2' }, [o.cidade, o.tipo === 'online' ? 'online' : 'loja física', o.distancia_km ? '~' + U.fmtNum(o.distancia_km, 0) + ' km' : '', o.unidade].filter(Boolean).join(' · '))),
                  h('div', { class: 'pr num' }, U.fmtR(o.preco), cmp !== null && Math.abs(cmp) >= 0.03 ? h('div', { class: 'sub2', style: { color: cmp < 0 ? 'var(--verde)' : 'var(--verm)' } }, (cmp < 0 ? '↓ ' : '↑ ') + Math.round(Math.abs(cmp) * 100) + '% vs. seu último') : null),
                  o.obs ? h('div', { class: 'ob' }, o.obs) : null,
                  h('div', { class: 'ob', style: { display: 'flex', gap: '12px' } }, o.url ? h('a', { href: o.url, target: '_blank', rel: 'noopener' }, 'Abrir página') : null,
                    h('button', { class: 'link', type: 'button', onclick: function (e) { Store.salvar('cotacoes', { data: U.hoje(), item: nome, loja: o.loja, cidade: o.cidade, preco: o.preco, unidade: o.unidade, url: o.url, distancia_km: o.distancia_km || '', tipo: o.tipo, obs: o.obs }); e.currentTarget.textContent = '✓ Guardado'; e.currentTarget.disabled = true; self.guardadas(); } }, 'Guardar cotação'))));
              });
              card.appendChild(box);
            } else card.appendChild(h('div', { class: 'sub2' }, 'A IA não achou preço confiável para este item. Tente um nome mais específico (marca, medida) ou use os atalhos abaixo.'));
          }
          card.appendChild(h('div', { class: 'chips' }, linksBusca(nome, pref.cidade).map(function (l) { return h('a', { class: 'chip', href: l[1], target: '_blank', rel: 'noopener', style: { textDecoration: 'none', display: 'inline-flex', alignItems: 'center' } }, l[0] + ' ↗'); })));
          resultado.appendChild(card);
        });
        if (fontes && fontes.length) {
          var vistos = {}, un = fontes.filter(function (f) { if (vistos[f.url]) return false; vistos[f.url] = 1; return true; }).slice(0, 10);
          resultado.appendChild(h('details', { class: 'cartao' }, h('summary', { class: 'lbl', style: { cursor: 'pointer' } }, 'Páginas consultadas (' + un.length + ')'), h('div', { style: { display: 'grid', gap: '6px', marginTop: '8px', fontSize: '13px' } }, un.map(function (f) { return h('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.titulo || f.url); }))));
        }
      }
      if (ultimaBusca) desenhar(lista(), ultimaBusca.itens, ultimaBusca.fontes);
    },
    guardadas: function () {
      var box = this.secaoGuardadas; if (!box || !document.body.contains(box)) return; box.innerHTML = '';
      var cot = U.ativos(Store.db.cotacoes).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; }).slice(0, 12);
      if (!cot.length) return;
      var c = h('div', { class: 'cartao' }, h('div', { class: 'lbl', style: { marginBottom: '4px' } }, 'Cotações guardadas'));
      cot.forEach(function (q) {
        c.appendChild(h('div', { class: 'reg' }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, q.item + ' — ' + U.fmtR(q.preco)), h('div', { class: 's' }, [q.loja, q.cidade, U.fmtData(q.data), q.unidade].filter(Boolean).join(' · '))),
          h('div', { style: { display: 'flex', gap: '10px' } }, q.url ? h('a', { href: q.url, target: '_blank', rel: 'noopener' }, 'Abrir') : null, h('button', { class: 'link', type: 'button', onclick: function () { Store.excluir('cotacoes', q.id); } }, 'Apagar'))));
      });
      box.appendChild(c);
    },
    aoMudar: function () { this.guardadas(); }
  };
})();
