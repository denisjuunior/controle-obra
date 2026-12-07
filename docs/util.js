/* Controle de Obra — funções puras (formatação, textos, comparações). Testadas em tests/util.test.js */
(function (raiz) {
  'use strict';
  var U = {};

  // ---------------------------------------------------------- textos
  U.norm = function (s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  };
  var STOP = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1, com: 1, para: 1, em: 1, a: 1, o: 1, loja: 1, ltda: 1, me: 1, epp: 1, sa: 1, s: 1 };
  U.tokens = function (s) { return U.norm(s).split(' ').filter(function (t) { return t && !STOP[t]; }); };

  /** Parecença 0..1 entre dois textos (palavras em comum; letras repetidas no começo contam: "megafort" ~ "megaforte"). */
  U.parecido = function (a, b) {
    var A = U.tokens(a), B = U.tokens(b);
    if (!A.length || !B.length) return 0;
    var casou = 0;
    A.forEach(function (x) {
      for (var i = 0; i < B.length; i++) {
        var y = B[i];
        if (x === y || (x.length >= 4 && y.length >= 4 && (x.indexOf(y) === 0 || y.indexOf(x) === 0))) { casou++; return; }
      }
    });
    return casou / Math.sqrt(A.length * B.length);
  };
  /** Melhor item de uma lista para um texto. pegarNome(item) devolve o texto a comparar. */
  U.melhor = function (texto, lista, pegarNome, minimo) {
    var best = null, bs = 0;
    (lista || []).forEach(function (it) {
      var s = U.parecido(texto, pegarNome ? pegarNome(it) : it);
      if (s > bs) { bs = s; best = it; }
    });
    return bs >= (minimo == null ? 0.5 : minimo) ? best : null;
  };

  // ---------------------------------------------------------- números e moeda
  U.arred = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  U.fmtR = function (n) {
    var v = U.arred(n), neg = v < 0; v = Math.abs(v).toFixed(2).split('.');
    return (neg ? '−' : '') + 'R$ ' + v[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + v[1];
  };
  U.fmtRCurto = function (n) {
    var v = Number(n) || 0, a = Math.abs(v);
    if (a >= 1e6) return 'R$ ' + (v / 1e6).toFixed(2).replace('.', ',') + ' mi';
    if (a >= 1e4) return 'R$ ' + (v / 1e3).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' mil';
    return U.fmtR(v).replace(',00', '');
  };
  U.fmtNum = function (n, dec) {
    var v = Number(n); if (!isFinite(v)) return '';
    var p = v.toFixed(dec == null ? (Math.round(v) === v ? 0 : 2) : dec).split('.');
    return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
  };
  /** '1.234,56' | '1234.56' | 'R$ 12,5' → número (ou NaN) */
  U.parseNum = function (s) {
    if (typeof s === 'number') return s;
    s = String(s == null ? '' : s).replace(/[^\d,.\-]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    return parseFloat(s);
  };
  /** máscara de moeda: só dígitos viram centavos → '1.234,56' */
  U.moedaDigitos = function (texto) {
    var d = String(texto || '').replace(/\D/g, '').replace(/^0+/, '');
    if (!d) return '';
    while (d.length < 3) d = '0' + d;
    var cents = d.slice(-2), int = d.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return int + ',' + cents;
  };
  U.numParaMoeda = function (n) {
    if (n === '' || n == null || isNaN(n)) return '';
    return U.moedaDigitos(String(Math.round(Number(n) * 100)));
  };
  U.moedaParaNum = function (s) { var n = U.parseNum(s); return isNaN(n) ? 0 : n; };

  // ---------------------------------------------------------- datas
  U.hoje = function () {
    var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  };
  U.fmtData = function (iso) { return /^\d{4}-\d{2}-\d{2}/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : (iso || ''); };
  U.fmtDataCurta = function (iso) { return /^\d{4}-\d{2}-\d{2}/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : (iso || ''); };
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  U.nomeMes = function (ym) { return /^\d{4}-\d{2}$/.test(ym || '') ? MESES[Number(ym.slice(5)) - 1] + ' de ' + ym.slice(0, 4) : (ym || 'Sem data'); };
  U.mesCurto = function (ym) { return /^\d{4}-\d{2}$/.test(ym || '') ? MESES[Number(ym.slice(5)) - 1].slice(0, 3) + '/' + ym.slice(2, 4) : ym; };
  U.diasEntre = function (a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000); };

  // ---------------------------------------------------------- comprovante: "9999 | https://..." (formato do sistema antigo)
  U.parseComprovante = function (s) {
    s = String(s == null ? '' : s);
    var m = s.match(/https?:\/\/[^\s|]+/), url = m ? m[0] : '';
    var nf = s.replace(url, '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    return { nf: nf, url: url };
  };
  U.montarComprovante = function (nf, url) {
    nf = String(nf || '').trim(); url = String(url || '').trim();
    return nf && url ? nf + ' | ' + url : (url || nf);
  };

  // ---------------------------------------------------------- unidades de pedidos de loja
  var AREIA = /areia|brita|pedra|cascalho|po de pedra|pedrisco|bica/;
  U.unidadePedido = function (sigla, descricao) {
    var s = U.norm(sigla).replace(/ /g, ''), d = U.norm(descricao);
    var mapa = { sc: 'SACO', saco: 'SACO', mt: AREIA.test(d) ? 'M³' : 'M', m: 'M', m2: 'M²', mq: 'M²', m3: 'M³', mc: 'M³', un: 'UN', und: 'UN', unid: 'UN', pc: 'PC', pç: 'PC', pca: 'PC',
      br: 'UN', brr: 'UN', barra: 'UN', kg: 'KG', lt: 'LITRO', l: 'LITRO', lts: 'LITRO', litro: 'LITRO', gl: 'GALÃO', bd: 'BALDE', cx: 'CX', rl: 'RL', vb: 'VB', hr: 'HR', h: 'HR', diaria: 'DIÁRIA', par: 'UN', jg: 'UN', kit: 'UN', pct: 'UN', lata: 'UN' };
    return mapa[s] || (sigla ? String(sigla).toUpperCase() : 'UN');
  };

  // ---------------------------------------------------------- lançamentos
  U.ativos = function (lista) { return (lista || []).filter(function (r) { return !r.excluido; }); };

  /** Junta as linhas de uma mesma nota: pelo campo grupo, ou (data + fornecedor + nº da NF) nas notas antigas. */
  U.agruparNotas = function (linhas) {
    var mapa = {}, ordem = [];
    U.ativos(linhas).forEach(function (r) {
      var nf = U.parseComprovante(r.comprovante).nf;
      var chave = r.grupo ? 'g:' + r.grupo : 'n:' + [r.data, U.norm(r.fornecedor), U.norm(nf) || r.id].join('|');
      if (!mapa[chave]) { mapa[chave] = { chave: chave, grupo: r.grupo || '', data: r.data, fornecedor: r.fornecedor, nf: nf, linhas: [], total: 0 }; ordem.push(chave); }
      var n = mapa[chave]; n.linhas.push(r); n.total = U.arred(n.total + (Number(r.valor_total) || 0));
      var url = U.parseComprovante(r.comprovante).url; if (url && !n.anexo) n.anexo = url;
      if (!n.forma_pag && r.forma_pag) n.forma_pag = r.forma_pag;
    });
    return ordem.map(function (k) { return mapa[k]; });
  };

  /** Histórico de preço de um item nas compras já feitas. */
  U.historico = function (linhas, item, unidade, amplo) {
    var alvo = U.norm(item), pontos = [], tAlvo = U.tokens(item);
    U.ativos(linhas).forEach(function (r) {
      var up = Number(r.valor_unit) || 0; if (!(up > 0)) return;
      var igual = U.norm(r.item) === alvo || U.parecido(r.item, item) >= 0.85;
      if (!igual && amplo) { var tr = U.tokens(r.item), curto = tr.length <= tAlvo.length ? tr : tAlvo, longo = curto === tr ? tAlvo : tr; igual = curto.length > 0 && curto.every(function (t) { return longo.indexOf(t) >= 0; }); }
      if (!igual) return;
      if (unidade && r.unidade && U.norm(unidade) !== U.norm(r.unidade)) return;
      pontos.push({ data: r.data || '', valor: up, fornecedor: r.fornecedor || '' });
    });
    if (!pontos.length) return null;
    pontos.sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var soma = pontos.reduce(function (s, p) { return s + p.valor; }, 0);
    var min = pontos.reduce(function (m, p) { return p.valor < m.valor ? p : m; }, pontos[0]);
    return { n: pontos.length, ultimo: pontos[0], min: min, media: U.arred(soma / pontos.length) };
  };
  U.variacao = function (novo, ref) { return ref > 0 ? (novo - ref) / ref : 0; };

  // ---------------------------------------------------------- relatórios
  var CHAVES_REL = { etapa: 'etapa', fornecedor: 'fornecedor', item: 'item', pagamento: 'forma_pag', mes: 'data', tipo: 'tipo_lanc' };
  /** Soma lançamentos por etapa | fornecedor | item | pagamento | mes | tipo. Devolve [{nome, total, n, pct, media}] do maior para o menor (mês: cronológico). */
  U.agrupar = function (linhas, por) {
    var campo = CHAVES_REL[por] || 'etapa', mapa = {}, ordem = [], total = 0;
    U.ativos(linhas).forEach(function (r) {
      var v = Number(r.valor_total) || 0, bruto = campo === 'data' ? U.mesDe(r.data) : String(r[campo] || '').trim();
      var nome = bruto || (campo === 'data' ? 'Sem data' : 'Sem ' + (por === 'pagamento' ? 'forma de pagamento' : por));
      var k = U.norm(nome) || nome;
      if (!mapa[k]) { mapa[k] = { nome: nome, total: 0, n: 0, qtd: 0, soma_unit: 0, n_unit: 0 }; ordem.push(k); }
      var g = mapa[k]; g.total = U.arred(g.total + v); g.n++; total = U.arred(total + v);
      var vu = Number(r.valor_unit) || 0; if (vu > 0) { g.soma_unit += vu; g.n_unit++; }
    });
    var lista = ordem.map(function (k) { var g = mapa[k]; return { nome: g.nome, total: g.total, n: g.n, pct: total ? g.total / total : 0, media: g.n_unit ? U.arred(g.soma_unit / g.n_unit) : 0 }; });
    lista.sort(por === 'mes' ? function (a, b) { return a.nome < b.nome ? -1 : 1; } : function (a, b) { return b.total - a.total; });
    return lista;
  };
  /** Filtra lançamentos: { de, ate, etapa, fornecedor, tipo, forma } */
  U.filtrarLanc = function (linhas, f) {
    f = f || {};
    return U.ativos(linhas).filter(function (r) {
      if (f.de && (r.data || '') < f.de) return false;
      if (f.ate && (r.data || '9999') > f.ate) return false;
      if (f.etapa && r.etapa !== f.etapa) return false;
      if (f.fornecedor && r.fornecedor !== f.fornecedor) return false;
      if (f.tipo && r.tipo_lanc !== f.tipo) return false;
      if (f.forma && r.forma_pag !== f.forma) return false;
      return true;
    });
  };
  /** Texto CSV (separador ;, aspas quando preciso, BOM para o Excel abrir acentos). */
  U.csv = function (cabecalho, linhas) {
    var esc = function (v) { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\ufeff' + [cabecalho].concat(linhas).map(function (l) { return l.map(esc).join(';'); }).join('\r\n');
  };
  /** Situação de uma etapa frente ao orçamento: { orc, gasto, saldo, pct } */
  U.situacaoEtapa = function (nome, orcItens, lancs) {
    var k = U.norm(nome);
    var orc = U.ativos(orcItens).filter(function (r) { return U.norm(r.etapa) === k; }).reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0);
    var gasto = U.ativos(lancs).filter(function (r) { return U.norm(r.etapa) === k; }).reduce(function (s, r) { return s + (Number(r.valor_total) || 0); }, 0);
    return { orc: U.arred(orc), gasto: U.arred(gasto), saldo: U.arred(orc - gasto), pct: orc > 0 ? gasto / orc : null };
  };

  // ---------------------------------------------------------- agrupamentos do painel
  U.somaPor = function (linhas, chaveFn, valorFn) {
    var o = {}; (linhas || []).forEach(function (r) { var k = chaveFn(r); o[k] = U.arred((o[k] || 0) + valorFn(r)); }); return o;
  };
  U.mesDe = function (iso) { return /^\d{4}-\d{2}/.test(iso || '') ? iso.slice(0, 7) : ''; };

  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  raiz.CO = raiz.CO || {}; raiz.CO.U = U;
})(typeof window !== 'undefined' ? window : globalThis);
