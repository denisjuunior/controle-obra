/* Controle de Obra — Caixa: parcelas do financiamento e medições (com leitura do laudo por IA). */
(function () {
  'use strict';
  var CO = window.CO, UI = CO.UI, U = CO.U, h = UI.h, Store = CO.Store;
  var ST_PARC = ['Aguardando medição', 'Em medição', 'Liberada', 'Cancelada'];
  var ST_MED = ['Pendente', 'Laudo enviado', 'Aprovada CAIXA', 'Liberada', 'Recusada'];
  var COR = { 'Liberada': 'ok', 'Aprovada CAIXA': 'ok', 'Cancelada': 'er', 'Recusada': 'er', 'Em medição': 'az', 'Laudo enviado': 'az' };
  var aba = 'parcelas';
  function nomes(t, c) { return U.ativos(Store.db[t]).map(function (x) { return x[c]; }).filter(Boolean); }
  function etq(s) { return h('span', { class: 'etq ' + (COR[s] || 'av') }, s || '—'); }

  /** Resumo das parcelas e da obra. Exposto para testes. */
  CO.resumoCaixa = function (parcelas, medicoes) {
    var p = U.ativos(parcelas), m = U.ativos(medicoes);
    var soma = function (l) { return U.arred(l.reduce(function (s, r) { return s + (Number(r.valor_liberado) || 0); }, 0)); };
    var previsto = soma(p.filter(function (r) { return r.status !== 'Cancelada'; })), liberado = soma(p.filter(function (r) { return r.status === 'Liberada'; }));
    var perc = m.reduce(function (mx, r) { return Math.max(mx, Number(r.perc_acum) || 0); }, 0);
    return { previsto: previsto, liberado: liberado, aLiberar: U.arred(previsto - liberado), perc: perc };
  };

  CO.paginas.caixa = {
    montar: function (tela) {
      var self = this; self.tela = tela;
      var r = CO.resumoCaixa(Store.db.parcelas, Store.db.medicoes);
      tela.appendChild(CO.topo('Caixa', 'Parcelas do financiamento e medições', h('button', { class: 'btn ia peq', type: 'button', onclick: lerLaudo }, UI.icone('faisca', 16), 'Ler laudo')));
      tela.appendChild(h('div', { class: 'grade q4' }, kpi('Previsto', r.previsto ? U.fmtRCurto(r.previsto) : '—', 'em parcelas', true), kpi('Liberado', U.fmtRCurto(r.liberado), r.previsto ? Math.round(r.liberado / r.previsto * 100) + '% do previsto' : ''),
        kpi('A liberar', U.fmtRCurto(r.aLiberar), ''), kpi('Obra executada', r.perc ? U.fmtNum(r.perc, 1) + '%' : '—', 'última medição')));
      var pv = U.previsaoCaixa(Store.db.lancamentos, Store.db.orc_itens, Store.db.parcelas);
      if (pv.orcado > 0) {
        var linhas = [h('div', { class: 'lbl' }, 'Previsão até o fim da obra'),
          h('div', { class: 'linha2' }, h('div', null, h('div', { class: 'sub2' }, 'Falta gastar (orçado − gasto)'), h('b', { class: 'num' }, U.fmtR(pv.restante))), h('div', null, h('div', { class: 'sub2' }, 'CAIXA ainda vai liberar'), h('b', { class: 'num' }, U.fmtR(pv.aReceber))))];
        if (pv.estourou) linhas.push(h('div', { class: 'aviso er' }, 'O gasto já passou do orçamento total em ' + U.fmtR(pv.gasto - pv.orcado) + '. Atualize o orçamento para a previsão fazer sentido.'));
        else if (pv.proprio > 0) linhas.push(h('div', { class: 'aviso av' }, 'Para terminar no orçamento, você vai precisar de ' + U.fmtR(pv.proprio) + ' de recursos próprios além das parcelas da CAIXA.'));
        else linhas.push(h('div', { class: 'aviso ok' }, 'As parcelas que faltam cobrem o que resta do orçamento' + (pv.sobra ? ' (sobram ' + U.fmtR(pv.sobra) + ')' : '') + '.'));
        if (pv.ritmo > 0) linhas.push(h('div', { class: 'sub2' }, 'Ritmo dos últimos meses: ' + U.fmtR(pv.ritmo) + ' por mês' + (pv.mesesRestantes != null && !pv.estourou ? ' — nesse ritmo o orçamento dura cerca de ' + U.fmtNum(pv.mesesRestantes, 1) + ' meses.' : '.')));
        tela.appendChild(h('div', { class: 'cartao', style: { display: 'grid', gap: '10px' } }, linhas));
      }
      var chips = h('div', { class: 'chips' });
      [['parcelas', 'Parcelas'], ['medicoes', 'Medições']].forEach(function (a) { chips.appendChild(h('button', { class: 'chip' + (aba === a[0] ? ' on' : ''), type: 'button', onclick: function () { aba = a[0]; tela.innerHTML = ''; self.montar(tela); } }, a[1])); });
      tela.appendChild(chips);
      self.corpo = h('div', { class: 'cartao' }); tela.appendChild(self.corpo);
      tela.appendChild(h('button', { class: 'fab', type: 'button', onclick: function () { aba === 'parcelas' ? editarParcela(null) : editarMedicao(null); } }, UI.icone('mais2', 20), aba === 'parcelas' ? 'Parcela' : 'Medição'));
      self.lista();
    },
    aoMudar: function () { if (this.corpo && document.body.contains(this.corpo)) { var t = this.tela; t.innerHTML = ''; this.montar(t); } },
    lista: function () {
      var corpo = this.corpo; corpo.innerHTML = '';
      if (aba === 'parcelas') {
        var ps = U.ativos(Store.db.parcelas).sort(function (a, b) { return (Number(a.numero) || 0) - (Number(b.numero) || 0); });
        if (!ps.length) corpo.appendChild(h('div', { class: 'vazio' }, 'Nenhuma parcela cadastrada. Toque em "Parcela".'));
        ps.forEach(function (p) {
          var datas = [p.data_prev ? 'prevista ' + U.fmtData(p.data_prev) : '', p.data_real ? 'liberada ' + U.fmtData(p.data_real) : ''].filter(Boolean).join(' · ');
          corpo.appendChild(h('button', { class: 'reg', type: 'button', onclick: function () { editarParcela(p); } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, 'Parcela ' + (p.numero || '')), h('div', { class: 'sub2 s' }, datas || '—')), h('div', { style: { textAlign: 'right' } }, h('b', { class: 'num' }, U.fmtR(p.valor_liberado)), h('div', null, etq(p.status)))));
        });
      } else {
        var ms = U.ativos(Store.db.medicoes).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; });
        if (!ms.length) corpo.appendChild(h('div', { class: 'vazio' }, 'Nenhuma medição. Toque em "Medição" ou use "Ler laudo".'));
        ms.forEach(function (m) {
          var par = parcelaDe(m.parcela_ref);
          corpo.appendChild(h('button', { class: 'reg', type: 'button', onclick: function () { editarMedicao(m); } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'n' }, (m.etapa || 'Geral') + (m.perc_acum !== '' && m.perc_acum != null ? ' · ' + U.fmtNum(m.perc_acum, 1) + '%' : '')),
            h('div', { class: 'sub2 s' }, [U.fmtData(m.data), par ? 'Parcela ' + par.numero : '', m.engenheiro].filter(Boolean).join(' · '))), h('div', { style: { textAlign: 'right' } }, h('b', { class: 'num' }, m.valor_medido ? U.fmtR(m.valor_medido) : '—'), h('div', null, etq(m.status)))));
        });
      }
    }
  };
  function kpi(rot, v, s, dest) { return h('div', { class: 'cartao kpi' + (dest ? ' dest' : '') }, h('div', { class: 'lbl' }, rot), h('div', { class: 'v num' }, v), s ? h('div', { class: 's' }, s) : null); }
  function parcelaDe(ref) { if (ref === '' || ref == null) return null; return U.ativos(Store.db.parcelas).find(function (p) { return p.id === ref || String(p.numero) === String(ref); }) || null; }
  function opcoesParcela() { return U.ativos(Store.db.parcelas).sort(function (a, b) { return (Number(a.numero) || 0) - (Number(b.numero) || 0); }).map(function (p) { return { v: p.id, t: 'Parcela ' + p.numero + ' · ' + U.fmtR(p.valor_liberado) }; }); }

  function editarParcela(r) {
    var proxima = U.ativos(Store.db.parcelas).reduce(function (m, p) { return Math.max(m, Number(p.numero) || 0); }, 0) + 1;
    var num = h('input', { type: 'text', inputmode: 'numeric', value: r ? r.numero : proxima }), st = UI.select(ST_PARC, r ? r.status : ST_PARC[0]), val = UI.moeda(r ? r.valor_liberado : 0);
    var dp = h('input', { type: 'date', value: r ? r.data_prev || '' : '' }), dr = h('input', { type: 'date', value: r ? r.data_real || '' : '' }), obs = h('textarea', { rows: 2 }); obs.value = r ? r.obs || '' : '';
    var f, salvar = h('button', { class: 'btn', type: 'button', onclick: function () {
      if (!(val.valorNum() > 0)) { UI.toast('Informe o valor da parcela.', 'er'); return; }
      Store.salvar('parcelas', Object.assign({}, r || {}, { numero: Number(num.value) || proxima, status: st.value, valor_liberado: val.valorNum(), data_prev: dp.value, data_real: dr.value, obs: obs.value.trim() }));
      f.fechar(); UI.toast('Salvo.');
    } }, 'Salvar');
    var pe = [r ? h('button', { class: 'btn perigo', type: 'button', onclick: function () { UI.confirmar('Excluir esta parcela?', 'Excluir', true).then(function (ok) { if (ok) { Store.excluir('parcelas', r.id); f.fechar(); UI.toast('Excluída.'); } }); } }, 'Excluir') : h('div'), salvar];
    f = UI.folha(r ? 'Editar parcela' : 'Nova parcela', [h('div', { class: 'linha2' }, UI.campo('Número', num), UI.campo('Situação', st)), UI.campo('Valor a liberar (R$)', val), h('div', { class: 'linha2' }, UI.campo('Data prevista', dp), UI.campo('Data da liberação', dr)), UI.campo('Observação', obs)], { pe: pe });
  }

  function editarMedicao(r) {
    var par = r ? parcelaDe(r.parcela_ref) : null;
    var dt = h('input', { type: 'date', value: r ? r.data || '' : U.hoje() }), pr = UI.select(opcoesParcela(), par ? par.id : '', 'Definir depois'), et = UI.select(nomes('etapas', 'nome'), r ? r.etapa : '', 'Geral / sem etapa');
    var st = UI.select(ST_MED, r ? r.status : ST_MED[0]), pc = h('input', { type: 'text', inputmode: 'decimal', value: r && r.perc_acum !== '' && r.perc_acum != null ? String(r.perc_acum).replace('.', ',') : '', placeholder: 'Ex.: 35' });
    var vm = UI.moeda(r ? r.valor_medido : 0), eng = h('input', { type: 'text', value: r ? r.engenheiro || '' : '' }), obs = h('textarea', { rows: 3 }); obs.value = r ? r.obs || '' : '';
    var f, salvar = h('button', { class: 'btn', type: 'button', onclick: function () {
      var p = U.parseNum(pc.value);
      Store.salvar('medicoes', Object.assign({}, r || {}, { data: dt.value, parcela_ref: pr.value, etapa: et.value, status: st.value, perc_acum: isNaN(p) ? '' : Math.max(0, Math.min(100, p)), valor_medido: vm.valorNum(), engenheiro: eng.value.trim(), obs: obs.value.trim() }));
      f.fechar(); UI.toast('Salvo.');
    } }, 'Salvar');
    var pe = [r ? h('button', { class: 'btn perigo', type: 'button', onclick: function () { UI.confirmar('Excluir esta medição?', 'Excluir', true).then(function (ok) { if (ok) { Store.excluir('medicoes', r.id); f.fechar(); UI.toast('Excluída.'); } }); } }, 'Excluir') : h('div'), salvar];
    f = UI.folha(r ? 'Editar medição' : 'Nova medição', [h('div', { class: 'linha2' }, UI.campo('Data', dt), UI.campo('Parcela', pr)), UI.campo('Etapa', et), h('div', { class: 'linha2' }, UI.campo('% executado acumulado', pc), UI.campo('Valor medido (R$)', vm)),
      h('div', { class: 'linha2' }, UI.campo('Situação', st), UI.campo('Engenheiro', eng)), UI.campo('Observação', obs)], { pe: pe });
  }

  // ---------------------------------------------------------- IA: ler o laudo de medição
  function lerLaudo() {
    UI.escolherArquivo('application/pdf,image/*').then(function (file) {
      if (!file) return;
      var c = UI.carregando('Lendo o laudo…'), a;
      UI.lerArquivo(file).then(function (arq) {
        a = arq; c.texto('A IA está lendo as medições…');
        var ler = Store.ia('ia_laudo', { mime: a.mime, base64: a.base64, etapas: nomes('etapas', 'nome') });
        var env = Store.upload('projetos', a.nome, a.mime, a.base64).then(function (x) { return x.url; }, function () { return ''; });
        return Promise.all([ler, env]);
      }).then(function (r) {
        c.fechar();
        var d = r[0].dados || {};
        if (!(d.servicos || []).length && d.perc_acumulado_total == null) { UI.toast('Não consegui achar medições nesse arquivo. Tente o PDF original do laudo.', 'er'); return; }
        revisarLaudo(d, r[1]);
      }).catch(function (e) { c.fechar(); UI.toast(e.message || 'Não consegui ler o laudo.', 'er'); });
    });
  }

  /** Transforma o que a IA leu em registros de medição. Exposta para testes. */
  CO.medicoesDoLaudo = function (d, opc) {
    var etapas = opc.etapas || [], base = { data: d.data || opc.hoje || '', parcela_ref: opc.parcela || '', engenheiro: d.engenheiro || '', status: opc.status || 'Laudo enviado' };
    var nota = (d.observacoes ? d.observacoes + ' ' : '') + (opc.anexo ? 'Laudo: ' + opc.anexo : '');
    var servs = (d.servicos || []).filter(function (s) { return s.perc_acum != null || s.valor != null; });
    if (!servs.length && d.perc_acumulado_total != null) return [Object.assign({}, base, { etapa: '', perc_acum: d.perc_acumulado_total, valor_medido: d.valor_liberar || 0, obs: nota.trim(), unidade: '%' })];
    return servs.map(function (s) {
      var et = s.etapa ? (U.melhor(s.etapa, etapas, function (e) { return e; }, 0.6) || s.etapa) : (U.melhor(s.descricao, etapas, function (e) { return e; }, 0.6) || '');
      return Object.assign({}, base, { etapa: et, perc_acum: s.perc_acum == null ? '' : s.perc_acum, valor_medido: s.valor || 0, obs: (s.descricao && !et ? s.descricao + '. ' : '') + nota.trim(), unidade: '%' });
    });
  };

  function revisarLaudo(d, anexo) {
    var etapas = nomes('etapas', 'nome'), num = d.numero_medicao;
    var par = num != null ? U.ativos(Store.db.parcelas).find(function (p) { return Number(p.numero) === Number(num); }) : null;
    var dt = h('input', { type: 'date', value: d.data || U.hoje() }), pr = UI.select(opcoesParcela(), par ? par.id : '', 'Definir depois'), st = UI.select(ST_MED, 'Laudo enviado'), eng = h('input', { type: 'text', value: d.engenheiro || '' });
    var base = CO.medicoesDoLaudo(d, { etapas: etapas, anexo: anexo });
    var linhas = base.map(function (m) {
      var marca = h('input', { type: 'checkbox', checked: true, style: { width: '22px', height: '22px' } }), et = UI.select(etapas, m.etapa, 'Geral / sem etapa'), pc = h('input', { type: 'text', inputmode: 'decimal', value: m.perc_acum === '' ? '' : String(m.perc_acum).replace('.', ',') }), vm = UI.moeda(m.valor_medido);
      return { m: m, marca: marca, et: et, pc: pc, vm: vm, el: h('div', { class: 'cartao', style: { display: 'grid', gap: '8px' } }, h('label', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, marca, h('b', null, 'Medição')), et, h('div', { class: 'linha2' }, UI.campo('% acumulado', pc), UI.campo('Valor (R$)', vm))) };
    });
    var cab = [];
    cab.push(h('div', { class: 'aviso az' }, 'A IA leu o laudo' + (d.perc_acumulado_total != null ? ': obra com ' + U.fmtNum(d.perc_acumulado_total, 1) + '% executada' : '') + (d.valor_liberar ? ' e ' + U.fmtR(d.valor_liberar) + ' a liberar' : '') + '. Confira antes de salvar.'));
    if (d.observacoes) cab.push(h('div', { class: 'aviso av' }, 'Observação do laudo: ' + d.observacoes));
    var f, ok = h('button', { class: 'btn', type: 'button', onclick: function () {
      var n = 0;
      linhas.forEach(function (l) {
        if (!l.marca.checked) return;
        var p = U.parseNum(l.pc.value);
        Store.salvar('medicoes', Object.assign({}, l.m, { data: dt.value, parcela_ref: pr.value, status: st.value, engenheiro: eng.value.trim(), etapa: l.et.value, perc_acum: isNaN(p) ? '' : p, valor_medido: l.vm.valorNum() })); n++;
      });
      if (par && d.valor_liberar && !par.valor_liberado) Store.salvar('parcelas', Object.assign({}, par, { valor_liberado: d.valor_liberar }));
      f.fechar(); aba = 'medicoes'; UI.toast(n + (n === 1 ? ' medição salva.' : ' medições salvas.')); CO.paginas.caixa.aoMudar();
    } }, 'Salvar medições');
    f = UI.folha('Laudo lido pela IA', cab.concat([h('div', { class: 'linha2' }, UI.campo('Data', dt), UI.campo('Parcela', pr)), h('div', { class: 'linha2' }, UI.campo('Situação', st), UI.campo('Engenheiro', eng))], linhas.map(function (l) { return l.el; })),
      { pe: [h('button', { class: 'btn sec', type: 'button', onclick: function () { f.fechar(); } }, 'Cancelar'), ok] });
  }
})();
