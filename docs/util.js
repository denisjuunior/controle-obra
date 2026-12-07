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
  U.somaDias = function (iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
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

  // ---------------------------------------------------------- calculadora de materiais (estimativas; confira rendimento nas embalagens)
  var teto = function (n, passo) { passo = passo || 1; return Math.ceil(Math.round(n / passo * 1000) / 1000) * passo; };
  /** Área em m² do serviço de um ambiente. */
  U.areaServico = function (a, s) {
    var c = Number(a.comprimento_m) || 0, l = Number(a.largura_m) || 0, h = Number(a.pe_direito_m) || 2.7, vaos = a.vaos_m2 != null && a.vaos_m2 !== '' ? Number(a.vaos_m2) : (Number(a.portas) || 0) * 1.6;
    var paredes = Math.max(0, 2 * (c + l) * h - vaos);
    if (s.tipo === 'piso' || s.tipo === 'pintura_teto' || s.tipo === 'contrapiso') return U.arred(c * l);
    if (s.tipo === 'alvenaria') return U.arred(Math.max(0, 2 * (c + l) * h - vaos));
    return U.arred(paredes); // revestimento_parede e pintura_parede
  };
  /** Materiais de um serviço. a: ambiente {comprimento_m, largura_m, pe_direito_m, portas, vaos_m2}; s: {tipo, peca_cm:[L,C], junta_mm, espessura_cm, perda_pct, demaos, rendimento, m2_caixa, rodape}. Devolve { area, itens:[{nome, qtd, unidade, obs}] } */
  U.calcular = function (a, s) {
    var area = U.areaServico(a, s), itens = [], perda = s.perda_pct != null && s.perda_pct !== '' ? Number(s.perda_pct) / 100 : null, add = function (nome, qtd, un, obs) { itens.push({ nome: nome, qtd: qtd, unidade: un, obs: obs || '' }); };
    if (!(area > 0)) return { area: 0, itens: [] };
    if (s.tipo === 'piso' || s.tipo === 'revestimento_parede') {
      var pc = s.peca_cm && s.peca_cm[0] && s.peca_cm[1] ? s.peca_cm : [60, 60], Lp = Math.min(pc[0], pc[1]), Cp = Math.max(pc[0], pc[1]);
      var p = perda != null ? perda : (Cp >= 80 ? 0.15 : 0.10), comPerda = area * (1 + p), areaPeca = (Lp / 100) * (Cp / 100);
      var m2caixa = Number(s.m2_caixa) || 0, nome = s.tipo === 'piso' ? 'Piso' : 'Revestimento de parede';
      add(nome + ' ' + Lp + 'x' + Cp + ' cm', m2caixa ? teto(comPerda / m2caixa) : U.arred(comPerda), m2caixa ? 'CX' : 'M²', U.fmtNum(area, 2) + ' m² + ' + Math.round(p * 100) + '% de perda = ' + U.fmtNum(comPerda, 2) + ' m² (' + Math.ceil(comPerda / areaPeca) + ' peças)' + (m2caixa ? ' · caixa de ' + m2caixa + ' m²' : ''));
      var consumo = Cp <= 30 ? 4 : (Cp <= 45 ? 5 : (Cp <= 60 ? 6 : 8));
      add('Argamassa colante (saco 20 kg)', teto(area * consumo / 20), 'SACO', U.fmtNum(area, 2) + ' m² × ' + consumo + ' kg/m²' + (Cp > 60 ? ' (dupla colagem)' : '') + ' ÷ 20 kg');
      var junta = Number(s.junta_mm) || 3, esp = Number(s.espessura_cm) ? Number(s.espessura_cm) * 10 : 9, kgm2 = ((Cp * 10 + Lp * 10) / (Cp * 10 * Lp * 10)) * esp * junta * 1.6;
      add('Rejunte', U.arred(Math.max(0.1, area * kgm2 * 1.1)), 'KG', 'junta de ' + junta + ' mm, peça de ' + esp + ' mm: ' + U.fmtNum(kgm2, 3) + ' kg/m² × ' + U.fmtNum(area, 2) + ' m² + 10%');
      if (s.tipo === 'piso' && s.rodape !== false) {
        var per = 2 * ((Number(a.comprimento_m) || 0) + (Number(a.largura_m) || 0)), portas = Number(a.portas) || 0, m = Math.max(0, per - portas * 0.8);
        if (m > 0) add('Rodapé', U.arred(m * 1.1), 'M', 'perímetro ' + U.fmtNum(per, 2) + ' m − ' + portas + ' porta(s) × 0,8 m + 10%');
      }
    } else if (s.tipo === 'pintura_parede' || s.tipo === 'pintura_teto') {
      var dem = Number(s.demaos) || 2, rend = Number(s.rendimento) || 10, litros = area * dem / rend;
      add('Tinta acrílica', U.arred(litros * 1.05), 'LITRO', U.fmtNum(area, 2) + ' m² × ' + dem + ' demãos ÷ ' + rend + ' m²/L (+5%) — confira o rendimento na lata');
      add('Selador/fundo preparador', U.arred(area / 10 * 1.05), 'LITRO', '1 demão ÷ 10 m²/L (+5%)');
      add('Massa corrida', U.arred(area * 0.4 * 2), 'KG', U.fmtNum(area, 2) + ' m² × 0,4 kg/m² por demão × 2 demãos (só se for nivelar a parede)');
      add('Lixa e fita crepe (verba)', 1, 'VB', 'consumo pequeno, estimado');
    } else if (s.tipo === 'alvenaria') {
      var bl = s.peca_cm && s.peca_cm[0] && s.peca_cm[1] ? s.peca_cm : [19, 39], j = (Number(s.junta_mm) || 10) / 1000, Hb = Math.min(bl[0], bl[1]) / 100, Lb = Math.max(bl[0], bl[1]) / 100, ep = (Number(s.espessura_cm) || 14) / 100;
      var porM2 = 1 / ((Lb + j) * (Hb + j)), pp = perda != null ? perda : 0.05;
      add('Bloco/tijolo ' + Math.round(Hb * 100) + 'x' + Math.round(Lb * 100) + ' cm (parede de ' + Math.round(ep * 100) + ' cm)', Math.ceil(area * porM2 * (1 + pp)), 'UN', U.fmtNum(area, 2) + ' m² × ' + U.fmtNum(porM2, 1) + ' peças/m² + ' + Math.round(pp * 100) + '%');
      var vol = ep * j * (1 / (Hb + j) + 1 / (Lb + j)) * area * 1.15;
      add('Argamassa de assentamento', U.arred(vol), 'M³', 'juntas de ' + (j * 1000) + ' mm: ' + U.fmtNum(vol * 1000 / area, 1) + ' L/m² (+15% de perda)');
    } else if (s.tipo === 'contrapiso') {
      var e = (Number(s.espessura_cm) || 4) / 100, v = area * e * 1.05;
      add('Argamassa de contrapiso (traço 1:4)', U.arred(v), 'M³', U.fmtNum(area, 2) + ' m² × ' + Math.round(e * 100) + ' cm + 5%');
      add('Cimento (saco 50 kg)', teto(v * 7), 'SACO', 'cerca de 7 sacos por m³ no traço 1:4');
      add('Areia média', U.arred(v * 1.1), 'M³', 'cerca de 1,1 m³ por m³ de argamassa');
    }
    return { area: area, itens: itens };
  };
  U.NOMES_SERVICO = { piso: 'Piso', revestimento_parede: 'Revestimento de parede', pintura_parede: 'Pintura de parede', pintura_teto: 'Pintura de teto', alvenaria: 'Alvenaria', contrapiso: 'Contrapiso' };
  /** Soma itens iguais de vários serviços/ambientes. */
  U.somarMateriais = function (lista) {
    var mapa = {}, ordem = [];
    lista.forEach(function (it) { var k = U.norm(it.nome) + '|' + it.unidade; if (!mapa[k]) { mapa[k] = { nome: it.nome, unidade: it.unidade, qtd: 0, obs: [] }; ordem.push(k); } mapa[k].qtd = U.arred(mapa[k].qtd + it.qtd); });
    return ordem.map(function (k) { return mapa[k]; });
  };

  // ---------------------------------------------------------- compras acima da média
  /** Compras cujo valor unitário passou da média das compras anteriores do mesmo item (mesma unidade). Devolve [{linha, media, pct, n}] mais recentes primeiro. */
  U.altasDePreco = function (linhas, limite, minimo) {
    limite = limite == null ? 0.15 : limite; minimo = minimo || 2;
    var ls = U.ativos(linhas).filter(function (r) { return Number(r.valor_unit) > 0 && r.item; }), out = [];
    ls.forEach(function (r) {
      var ant = ls.filter(function (x) { return x !== r && (x.data || '') < (r.data || '') && U.norm(x.item) === U.norm(r.item) && U.norm(x.unidade) === U.norm(r.unidade); });
      if (ant.length < minimo) return;
      var media = ant.reduce(function (s, x) { return s + Number(x.valor_unit); }, 0) / ant.length, pct = (Number(r.valor_unit) - media) / media;
      if (pct > limite) out.push({ linha: r, media: U.arred(media), pct: pct, n: ant.length });
    });
    return out.sort(function (a, b) { return (a.linha.data || '') < (b.linha.data || '') ? 1 : -1; });
  };

  // ---------------------------------------------------------- previsão de caixa
  /** Quanto falta gastar, quanto a CAIXA ainda vai liberar e quanto precisa de recurso próprio. */
  U.previsaoCaixa = function (lancs, orc, parcelas, hoje) {
    var L = U.ativos(lancs), soma = function (l, f) { return U.arred(l.reduce(function (s, r) { return s + (Number(r[f]) || 0); }, 0)); };
    var orcado = soma(U.ativos(orc), 'valor_total'), gasto = soma(L, 'valor_total'), restante = U.arred(Math.max(0, orcado - gasto));
    var pend = U.ativos(parcelas).filter(function (p) { return !/liberad|cancel/i.test(p.status || ''); }), aReceber = soma(pend, 'valor_liberado');
    hoje = hoje || U.hoje();
    var ym = function (n) { var d = new Date(hoje + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() - n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); };
    var meses = [1, 2, 3].map(ym), porMes = U.somaPor(L, function (r) { return U.mesDe(r.data); }, function (r) { return Number(r.valor_total) || 0; });
    var comDado = meses.filter(function (m) { return porMes[m] > 0; }), ritmo = comDado.length ? U.arred(comDado.reduce(function (s, m) { return s + porMes[m]; }, 0) / comDado.length) : 0;
    return { orcado: orcado, gasto: gasto, restante: restante, aReceber: aReceber, proprio: U.arred(Math.max(0, restante - aReceber)), sobra: U.arred(Math.max(0, aReceber - restante)), ritmo: ritmo, mesesRestantes: ritmo > 0 ? restante / ritmo : null, estourou: orcado > 0 && gasto > orcado };
  };

  // ---------------------------------------------------------- comparar orçamentos de vários fornecedores
  /** docs: [{nome, total, itens:[{descricao, quantidade, unidade, valor_unitario, valor_total}]}]. Casa itens parecidos (mesma unidade quando informada). */
  U.compararOrcamentos = function (docs) {
    var linhas = [];
    docs.forEach(function (d, di) {
      (d.itens || []).forEach(function (it) {
        var alvo = linhas.find(function (l) { return !l.celulas[di] && U.parecido(l.nome, it.descricao) >= 0.6 && (!l.unidade || !it.unidade || U.norm(l.unidade) === U.norm(it.unidade)); });
        if (!alvo) { alvo = { nome: it.descricao, unidade: it.unidade || '', celulas: [] }; linhas.push(alvo); }
        alvo.celulas[di] = { vu: Number(it.valor_unitario) || 0, total: Number(it.valor_total) || 0, qtd: Number(it.quantidade) || 0 };
      });
    });
    linhas.forEach(function (l) {
      for (var i = 0; i < docs.length; i++) if (!l.celulas[i]) l.celulas[i] = null;
      var min = null; l.celulas.forEach(function (c, i) { if (c && c.vu > 0 && (min === null || c.vu < l.celulas[min].vu)) min = i; });
      l.menor = l.celulas.filter(function (c) { return c && c.vu > 0; }).length > 1 ? min : null;
    });
    var totais = docs.map(function (d) { return d.total != null ? Number(d.total) : U.arred((d.itens || []).reduce(function (s, x) { return s + (Number(x.valor_total) || 0); }, 0)); });
    // total só dos itens que TODOS cotaram (comparação justa)
    var comuns = linhas.filter(function (l) { return l.celulas.every(function (c) { return c && c.total > 0; }); });
    var totaisComuns = docs.map(function (d, i) { return U.arred(comuns.reduce(function (s, l) { return s + l.celulas[i].total; }, 0)); });
    return { linhas: linhas, totais: totais, comuns: comuns.length, totaisComuns: totaisComuns };
  };

  // ---------------------------------------------------------- resumo da obra para o assistente
  /** Resumo enxuto (JSON) do que a IA pode consultar. */
  U.contextoObra = function (db) {
    var L = U.ativos(db.lancamentos), top = function (por, n) { return U.agrupar(L, por).slice(0, n).map(function (g) { return { nome: g.nome, total: g.total, lancamentos: g.n }; }); };
    var etapas = U.ativos(db.etapas).map(function (e) { var s = U.situacaoEtapa(e.nome, db.orc_itens, L); return { etapa: e.nome, orcado: s.orc, gasto: s.gasto }; }).filter(function (e) { return e.orcado || e.gasto; });
    var notas = U.agruparNotas(L).sort(function (a, b) { return (a.data || '') < (b.data || '') ? 1 : -1; }).slice(0, 40).map(function (n) { return { data: n.data, fornecedor: n.fornecedor, total: n.total, itens: n.linhas.slice(0, 8).map(function (r) { return [r.item, r.qtd, r.unidade, r.valor_unit, r.etapa].join(' | '); }) }; });
    var prev = U.previsaoCaixa(db.lancamentos, db.orc_itens, db.parcelas);
    return { hoje: U.hoje(), total_gasto: prev.gasto, total_orcado: prev.orcado, por_etapa: etapas, por_fornecedor: top('fornecedor', 15), por_mes: U.agrupar(L, 'mes').map(function (g) { return { mes: g.nome, total: g.total }; }),
      por_item_mais_caros: top('item', 25), por_pagamento: top('pagamento', 8), previsao: prev,
      parcelas_caixa: U.ativos(db.parcelas).map(function (p) { return { numero: p.numero, valor: p.valor_liberado, situacao: p.status, prevista: p.data_prev, liberada: p.data_real }; }),
      medicoes: U.ativos(db.medicoes).slice(-12).map(function (m) { return { data: m.data, etapa: m.etapa, perc_acum: m.perc_acum, situacao: m.status }; }), ultimas_notas: notas };
  };

  // ---------------------------------------------------------- geometria do mapa de instalações
  /** Distância (px) de um ponto a um segmento. */
  U.distSegmento = function (p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };
  /** Coordenadas em cm (x a partir da esquerda, y a partir do chão) de um ponto da foto, dada a geometria { cmPorPx, origem:{x,y} }. */
  U.pxParaCm = function (p, g) { var o = g.origem || { x: 0, y: 0 }; return { x: U.arred((p.x - o.x) * g.cmPorPx), y: U.arred((o.y - p.y) * g.cmPorPx) }; };
  /** Verifica um ponto de furo: devolve { distCm, trajeto, seguro } com a menor distância até qualquer trajeto marcado. */
  U.checarFuro = function (p, g, margemCm) {
    var melhor = null; margemCm = margemCm == null ? 15 : margemCm;
    (g.trajetos || []).forEach(function (t) {
      var pts = t.pontos || [];
      for (var i = 0; i < pts.length - 1; i++) { var d = U.distSegmento(p, pts[i], pts[i + 1]) * g.cmPorPx; if (!melhor || d < melhor.distCm) melhor = { distCm: U.arred(d), trajeto: t }; }
      if (pts.length === 1) { var d1 = Math.hypot(p.x - pts[0].x, p.y - pts[0].y) * g.cmPorPx; if (!melhor || d1 < melhor.distCm) melhor = { distCm: U.arred(d1), trajeto: t }; }
    });
    return melhor ? { distCm: melhor.distCm, trajeto: melhor.trajeto, seguro: melhor.distCm >= margemCm } : { distCm: null, trajeto: null, seguro: true };
  };

  // ---------------------------------------------------------- agrupamentos do painel
  U.somaPor = function (linhas, chaveFn, valorFn) {
    var o = {}; (linhas || []).forEach(function (r) { var k = chaveFn(r); o[k] = U.arred((o[k] || 0) + valorFn(r)); }); return o;
  };
  U.mesDe = function (iso) { return /^\d{4}-\d{2}/.test(iso || '') ? iso.slice(0, 7) : ''; };

  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  raiz.CO = raiz.CO || {}; raiz.CO.U = U;
})(typeof window !== 'undefined' ? window : globalThis);
