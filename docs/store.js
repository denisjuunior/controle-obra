/* Controle de Obra — dados no aparelho (IndexedDB), fila de envio, sincronização e login Google. */
(function () {
  'use strict';
  var CFG = window.CO_CONFIG || {};
  var TABELAS = ['lancamentos', 'orc_itens', 'medicoes', 'parcelas', 'fornecedores', 'etapas', 'cat_itens', 'unidades', 'forma_pag', 'cartoes', 'cotacoes', 'fotos', 'instalacoes'];
  var MARGEM_PULL_MS = 10 * 60 * 1000; // tolera relógios diferentes entre aparelhos

  function configurado() { return /^https:\/\//.test(CFG.API_URL || '') && /\.apps\.googleusercontent\.com$/.test(CFG.CLIENT_ID || ''); }

  // ---------------------------------------------------------- armazenamento local
  var idb = null;
  function abrirIDB() {
    return new Promise(function (ok) {
      try {
        var req = indexedDB.open('controle-obra', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('kv'); };
        req.onsuccess = function () { idb = req.result; ok(); };
        req.onerror = function () { idb = null; ok(); };
      } catch (e) { idb = null; ok(); }
    });
  }
  function ler(chave) {
    return new Promise(function (ok) {
      if (!idb) { try { ok(JSON.parse(localStorage.getItem('co_' + chave) || 'null')); } catch (e) { ok(null); } return; }
      var r = idb.transaction('kv', 'readonly').objectStore('kv').get(chave);
      r.onsuccess = function () { ok(r.result || null); };
      r.onerror = function () { ok(null); };
    });
  }
  function gravar(chave, valor) {
    return new Promise(function (ok) {
      if (!idb) { try { localStorage.setItem('co_' + chave, JSON.stringify(valor)); } catch (e) {} ok(); return; }
      var tx = idb.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(valor, chave);
      tx.oncomplete = ok; tx.onerror = ok;
    });
  }

  // ---------------------------------------------------------- estado
  var Store = {
    db: { lancamentos: [], orc_itens: [], medicoes: [], parcelas: [], fornecedores: [], etapas: [], cat_itens: [], unidades: [], forma_pag: [], cartoes: [], cotacoes: [], fotos: [], instalacoes: [] },
    fila: [],
    meta: { ultimoPull: '', modo: '', email: '', ultimaSync: '' },
    status: 'ok',          // ok | sincronizando | offline | erro | login | local
    erro: '',
    ouvintes: [],
    configurado: configurado
  };

  /** Descarta a cópia do aparelho e baixa tudo da planilha de novo (útil depois de mexer pelo sistema antigo). */
  Store.recarregar = function () {
    if (Store.fila.length) return Promise.reject(new Error('Ainda há alterações a enviar. Aguarde a sincronização e tente de novo.'));
    TABELAS.forEach(function (t) { Store.db[t] = []; }); Store.meta.ultimoPull = '';
    return persistir().then(function () { avisar(); return Store.sync(); });
  };
  Store.persistirMeta = function () { return persistir(); };
  Store.on = function (fn) { Store.ouvintes.push(fn); };
  function avisar() { Store.ouvintes.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function persistir() { return Promise.all([gravar('db', Store.db), gravar('fila', Store.fila), gravar('meta', Store.meta)]); }

  Store.iniciar = function () {
    return abrirIDB().then(function () { return Promise.all([ler('db'), ler('fila'), ler('meta')]); }).then(function (r) {
      if (r[0]) TABELAS.forEach(function (t) { Store.db[t] = r[0][t] || []; });
      Store.fila = r[1] || [];
      if (r[2]) Store.meta = Object.assign(Store.meta, r[2]);
      if (Store.meta.modo === 'local') Store.status = 'local';
    });
  };

  Store.novoId = function (prefixo) {
    return (prefixo || 'r') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };
  Store.agora = function () { return new Date().toISOString(); };

  /** Grava um registro (novo ou alterado) no aparelho e põe na fila de envio. */
  Store.salvar = function (tabela, registro) {
    var r = Object.assign({}, registro);
    if (!r.id) r.id = Store.novoId(tabela.slice(0, 2));
    r.atualizado_em = Store.agora();
    if (tabela === 'lancamentos' && !r.por && Store.meta.email) r.por = Store.meta.email;   // quem lançou (útil com mais de uma pessoa usando)
    var lista = Store.db[tabela], i = lista.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) lista[i] = Object.assign({}, lista[i], r); else lista.push(r);
    var final = i >= 0 ? lista[i] : r;
    if (Store.meta.modo !== 'local') {
      Store.fila = Store.fila.filter(function (op) { return !(op.tabela === tabela && op.registro.id === r.id); });
      Store.fila.push({ tabela: tabela, registro: final });
    }
    persistir(); avisar(); agendarSync();
    return final;
  };
  Store.salvarVarios = function (lista) {
    var out = lista.map(function (x) { return Store.salvar(x.tabela, x.registro); });
    return out;
  };
  Store.excluir = function (tabela, id) {
    var r = Store.db[tabela].find(function (x) { return x.id === id; });
    if (r) Store.salvar(tabela, Object.assign({}, r, { excluido: true }));
  };

  // ---------------------------------------------------------- modo local (sem servidor)
  Store.usarLocal = function () {
    Store.meta.modo = 'local'; Store.status = 'local';
    if (!Store.db.etapas.length) semearLocal();
    persistir(); avisar();
  };
  function semearLocal() {
    var a = Store.agora(), h = new Date();
    function d(dias) { var x = new Date(h.getTime() - dias * 86400000); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
    var ets = ['Terreno', 'Projetos', 'Financiamento', 'Muro Arrimo', 'Terraplanagem', 'Fundação', 'Estrutura', 'Cobertura', 'Hidráulica', 'Elétrica', 'Reboco', 'Impermeabilização', 'Pisos', 'Gesso', 'Pintura', 'Esquadrias', 'Louças, Vidros e Metais', 'Acabamento', 'Iluminação', 'Marcenaria', 'Área Externa', 'Limpeza Final', 'Complementares'];
    Store.db.etapas = ets.map(function (n, i) { return { id: 'e_' + i, nome: n, ordem: i + 1, atualizado_em: a }; });
    Store.db.unidades = ['M', 'M²', 'M³', 'KG', 'UN', 'SACO', 'LITRO', 'BALDE', 'GALÃO', 'DIÁRIA', 'MENSAL', 'VB', 'HR', 'PC', 'CX', 'RL'].map(function (n, i) { return { id: 'u_' + i, sigla: n, atualizado_em: a }; });
    Store.db.forma_pag = ['Pix', 'Dinheiro', 'Transferência Bancária', 'Boleto', 'Cartão de Crédito', 'Cartão de Débito', 'Cheque'].map(function (n, i) { return { id: 'f_' + i, nome: n, atualizado_em: a }; });
    Store.db.cartoes = [{ id: 'c_1', nome: 'Visa Bradesco', bandeira: 'Visa', banco: 'Bradesco', atualizado_em: a }];
    Store.db.fornecedores = [{ id: 'fo_1', nome: 'Megaforte', tipo: 'Fornecedor', atualizado_em: a }, { id: 'fo_2', nome: 'Jhone', tipo: 'Pedreiro', atualizado_em: a }, { id: 'fo_3', nome: 'Casa Show', tipo: 'Fornecedor', atualizado_em: a }];
    Store.db.cat_itens = [['Estrutura', 'Cimento', 'SACO', 'Material'], ['Estrutura', 'Areia fina', 'M³', 'Material'], ['Estrutura', 'Cal hidratado', 'SACO', 'Material'], ['Estrutura', 'Brita', 'M³', 'Material'],
      ['Hidráulica', 'Joelho 90 soldável', 'UN', 'Material'], ['Hidráulica', 'Tubo soldável', 'UN', 'Material'], ['Hidráulica', 'Luva soldável', 'UN', 'Material'], ['Hidráulica', 'Fita crepe', 'RL', 'Material'],
      ['Mão de obra', 'Pedreiro', 'DIÁRIA', 'Empreitada']].map(function (c, i) { return { id: 'ci_' + i, categoria: c[0], item: c[1], unidade_pad: c[2], tipo_item: c[3], atualizado_em: a }; });
    Store.db.orc_itens = [['Estrutura', 'Material', 'Cimento', 40000], ['Hidráulica', 'Material', 'Tubos e conexões', 6000], ['Estrutura', 'Empreitada', 'Pedreiro', 30000]].map(function (o, i) {
      return { id: 'o_' + i, etapa: o[0], tipo_orc: o[1], item: o[2], qtd_orc: 1, valor_unit: o[3], valor_total: o[3], atualizado_em: a }; });
    function L(i, dias, forn, etapa, item, cat, un, q, vu, forma, nf) {
      return { id: 'l_' + i, data: d(dias), fornecedor: forn, tipo_forn: 'Fornecedor', etapa: etapa, tipo_lanc: 'Material', categoria: cat, item: item, unidade: un, qtd: q, valor_unit: vu,
        valor_total: Math.round(q * vu * 100) / 100, forma_pag: forma, cartao: '', comprovante: nf, obs: '', grupo: 'g_' + nf, atualizado_em: a };
    }
    Store.db.lancamentos = [
      L(1, 40, 'Megaforte', 'Estrutura', 'Cimento', 'Estrutura', 'SACO', 30, 41.5, 'Pix', '9001'), L(2, 40, 'Megaforte', 'Estrutura', 'Areia fina', 'Estrutura', 'M³', 4, 128, 'Pix', '9001'),
      L(3, 12, 'Megaforte', 'Estrutura', 'Cimento', 'Estrutura', 'SACO', 20, 42.9, 'Pix', '9002'), L(4, 5, 'Casa Show', 'Hidráulica', 'Tubo soldável', 'Hidráulica', 'UN', 10, 27.51, 'Boleto', '321'),
      { id: 'l_9', data: d(3), fornecedor: 'Jhone', tipo_forn: 'Pedreiro', etapa: 'Estrutura', tipo_lanc: 'Empreitada', categoria: 'Mão de obra', item: 'Pedreiro', unidade: 'DIÁRIA', qtd: 6, valor_unit: 250, valor_total: 1500, forma_pag: 'Pix', cartao: '', comprovante: '', obs: '', grupo: 'g_jhone1', atualizado_em: a }
    ];
    Store.db.parcelas = [{ id: 'pc_1', numero: 1, valor_liberado: 25000, data_prev: d(30), data_real: d(28), status: 'Liberada', atualizado_em: a }, { id: 'pc_2', numero: 2, valor_liberado: 25000, data_prev: d(-20), status: 'Aguardando medição', atualizado_em: a }];
  }
  Store.sairDoLocal = function () {
    // leva os dados criados no modo local para a nuvem
    Store.meta.modo = '';
    Store.fila = [];
    TABELAS.forEach(function (t) { Store.db[t].forEach(function (r) { Store.fila.push({ tabela: t, registro: r }); }); });
    Store.status = 'ok';
    persistir(); avisar(); Store.sync();
  };

  // ---------------------------------------------------------- login Google
  var Auth = Store.auth = {
    pronto: false,
    token: function () {
      var t = localStorage.getItem('co_token'), exp = Number(localStorage.getItem('co_exp') || 0);
      return t && exp > Date.now() + 60000 ? t : null;
    },
    email: function () { return localStorage.getItem('co_email') || ''; },
    iniciar: function () {
      if (!configurado()) return Promise.resolve();
      return new Promise(function (ok) {
        if (window.google && google.accounts) { configurarGIS(); ok(); return; }
        var s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
        s.onload = function () { configurarGIS(); ok(); };
        s.onerror = function () { ok(); };
        document.head.appendChild(s);
      });
    },
    pedir: function () { if (Auth.pronto) try { google.accounts.id.prompt(); } catch (e) {} },
    botao: function (el) { if (Auth.pronto && el) google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'pt-BR' }); },
    sair: function () {
      ['co_token', 'co_exp', 'co_email'].forEach(function (k) { localStorage.removeItem(k); });
      try { google.accounts.id.disableAutoSelect(); } catch (e) {}
      Store.status = 'login'; avisar();
    }
  };
  function configurarGIS() {
    google.accounts.id.initialize({
      client_id: CFG.CLIENT_ID,
      auto_select: true,
      cancel_on_tap_outside: false,
      use_fedcm_for_prompt: true,
      callback: function (resp) {
        try {
          var payload = JSON.parse(atob(resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          localStorage.setItem('co_token', resp.credential);
          localStorage.setItem('co_exp', String(payload.exp * 1000));
          localStorage.setItem('co_email', String(payload.email || '').toLowerCase());
          Store.meta.email = String(payload.email || '').toLowerCase();
          Store.status = 'ok'; avisar(); Store.sync();
        } catch (e) { console.error(e); }
      }
    });
    Auth.pronto = true;
  }

  // ---------------------------------------------------------- sincronização
  function api(acao, dados) {
    var corpo = Object.assign({ acao: acao, token: Auth.token() }, dados || {});
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) { var e = new Error(j.mensagem || j.erro); e.codigo = j.erro; throw e; } return j; });
  }

  var timer = null, rodando = false, deNovo = false;
  function agendarSync() { clearTimeout(timer); timer = setTimeout(Store.sync, 800); }

  Store.sync = function () {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.resolve();
    if (!navigator.onLine) { Store.status = 'offline'; avisar(); return Promise.resolve(); }
    if (!Auth.token()) { Store.status = 'login'; avisar(); Auth.pedir(); return Promise.resolve(); }
    if (rodando) { deNovo = true; return Promise.resolve(); }
    rodando = true; Store.status = 'sincronizando'; avisar();

    var enviando = Store.fila.slice(0, 300);
    var p = enviando.length ? api('push', { ops: enviando }).then(function () {
      var enviados = {};
      enviando.forEach(function (op) { enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em] = 1; });
      Store.fila = Store.fila.filter(function (op) { return !enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em]; });
    }) : Promise.resolve();

    return p.then(function () {
      var desde = Store.meta.ultimoPull ? new Date(new Date(Store.meta.ultimoPull).getTime() - MARGEM_PULL_MS).toISOString() : '';
      return api('pull', { desde: desde });
    }).then(function (j) {
      mesclar(j.dados || {});
      Store.meta.ultimoPull = j.agora;
      Store.meta.ultimaSync = Store.agora();
      Store.status = Store.fila.length ? 'sincronizando' : 'ok';
      Store.erro = '';
      return persistir();
    }).catch(function (e) {
      if (e.codigo === 'sem_login' || e.codigo === 'login_invalido') { localStorage.removeItem('co_token'); Store.status = 'login'; Auth.pedir(); }
      else if (e.codigo === 'sem_permissao') { Store.status = 'erro'; Store.erro = e.message; }
      else { Store.status = navigator.onLine ? 'erro' : 'offline'; Store.erro = e.message || 'Falha ao sincronizar'; }
    }).then(function () {
      rodando = false; avisar();
      if (deNovo || (Store.fila.length && Store.status !== 'erro' && Store.status !== 'login')) { deNovo = false; agendarSync(); }
    });
  };

  function mesclar(dados) {
    var naFila = {};
    Store.fila.forEach(function (op) { naFila[op.tabela + '|' + op.registro.id] = op.registro.atualizado_em; });
    TABELAS.forEach(function (t) {
      (dados[t] || []).forEach(function (r) {
        var local = naFila[t + '|' + r.id];
        if (local && local > r.atualizado_em) return; // alteração local mais nova ainda não enviada
        var lista = Store.db[t], i = lista.findIndex(function (x) { return x.id === r.id; });
        if (i >= 0) { if (!lista[i].atualizado_em || r.atualizado_em >= lista[i].atualizado_em) lista[i] = r; }
        else lista.push(r);
      });
    });
  }

  /** Envia um arquivo (base64) para a pasta do Drive. Devolve { id, url, nome }. */
  Store.upload = function (pasta, nome, mime, base64) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Anexos precisam da nuvem ligada (Drive).'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora — tente anexar de novo depois.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para anexar.')); }
    return api('upload', { pasta: pasta, nome: nome, mime: mime, base64: base64 }).then(function (j) { return j.anexo; });
  };

  /* IA (Gemini) pelo Apps Script. */
  Store.ia = function (acao, dados) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A IA precisa da nuvem ligada (entre com o Google).'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora — a IA precisa de conexão.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para usar a IA.')); }
    return api(acao, dados);
  };

  window.addEventListener('online', function () { Store.sync(); });
  window.addEventListener('offline', function () { if (Store.meta.modo !== 'local') { Store.status = 'offline'; avisar(); } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Store.sync(); });

  window.CO = window.CO || {}; window.CO.Store = Store;
})();
