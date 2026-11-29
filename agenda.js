/* Equantis · agenda.js — Calendário, Tarefas, Notícias e Regras do portal.
   Fica na mesma pasta do index.html e é carregado ANTES do script principal. */
var AG = null, AGERR = '', calMes = null, calSel = '', calEq = null, tVisao = null, tFiltro = 'abertas', tTipo = '';
var AG_TABS = [['cal', 'Calendário'], ['tar', 'Tarefas'], ['not', 'Notícias'], ['reg', 'Regras']];
var AG_SECOES = ['cal', 'tar', 'not', 'reg'];
var AG_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
var AG_STATUS = ['Pendente', 'Em andamento', 'Concluída'];

(function () {
  var s = document.createElement('style');
  s.textContent =
    '.ag-cab{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}.ag-cab b{flex:1;text-align:center;font-size:17px;min-width:130px}' +
    '.ag-sem,.ag-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.ag-sem span{text-align:center;font-size:12px;color:var(--mut);padding:4px 0}' +
    '.ag-dia{display:flex;flex-direction:column;align-items:center;justify-content:space-between;min-height:54px;padding:6px 2px;border-radius:10px;background:transparent;border:1px solid var(--bd);color:var(--txt);font-weight:600}' +
    '.ag-dia.hoje{border-color:var(--pri);box-shadow:inset 0 0 0 1px var(--pri)}.ag-dia.sel{background:var(--pri);color:var(--on)}' +
    '.ag-dots{display:flex;gap:3px;height:6px}.ag-dots u{width:6px;height:6px;border-radius:50%}' +
    '.ag-leg{display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;font-size:12px;color:var(--mut)}.ag-leg u{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}' +
    '.ag-it{border-left:4px solid;padding:6px 0 6px 12px;margin:12px 0}.ag-it p{white-space:pre-wrap;margin:6px 0;line-height:1.45}' +
    '.ag-it-t{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline}.ag-ac{margin-top:8px;display:flex;gap:8px;flex-wrap:wrap}' +
    '.ag-tp{background:rgba(58,160,255,.18);color:var(--pri)}.ag-chk{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--mut);margin:0 0 12px}.ag-chk input{width:auto;margin:0}' +
    '.ag-bars{display:flex;gap:10px;align-items:flex-end;margin-top:12px}.ag-bars div{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:var(--mut)}' +
    '.ag-bars i{display:block;width:100%;max-width:40px;background:var(--pri);border-radius:6px 6px 0 0}.ag-bars b{color:var(--txt)}' +
    '.agbd{background:#EF4444;color:#fff;border-radius:99px;font-size:11px;padding:1px 7px;margin-left:6px}' +
    '.ag-st{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.ag-reg h4{margin:0 0 4px;font:700 16px var(--hf)}';
  document.head.appendChild(s);
})();

/* ---------- utilidades ---------- */
function agD(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
function agDH(s) { return s ? agD(s) + ' ' + s.slice(11, 16) : ''; }
function agP2(n) { return (n < 10 ? '0' : '') + n; }
function agDias(p) {
  var h = AG.hoje;
  return Math.round((Date.UTC(+p.slice(0, 4), +p.slice(5, 7) - 1, +p.slice(8, 10)) - Date.UTC(+h.slice(0, 4), +h.slice(5, 7) - 1, +h.slice(8, 10))) / 864e5);
}
function agEscRot(e) { return e === 'geral' ? 'Toda a liga' : e === 'diretoria' ? 'Diretoria' : String(e).replace('depto:', ''); }
function agEscCor(e) {
  if (e === 'geral') return '#3AA0FF';
  if (e === 'diretoria') return '#FBBF24';
  var d = AG.deptos.filter(function (x) { return 'depto:' + x.nome === e; })[0];
  return d ? d.cor : '#94A3B8';
}
function agOpts(lista, atual) {
  return lista.map(function (o) { var v = o[0], r = o[1]; return '<option value="' + esc(v) + '"' + (v === atual ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('');
}
function agPronto() { return AG && AG._tk === T; }

/* ---------- carga dos dados ---------- */
function agRecarregar() {
  return api('agCarregar', {token: T}).then(function (r) {
    r._t = Date.now(); r._tk = T; AG = r; AGERR = '';
    agBadges(); agRedesenhar(); agNotificarSistema();
  }).catch(function (e) { AGERR = e.message; agRedesenhar(); });
}
function agIniciar() { if (agPronto() && Date.now() - AG._t < 60000) return; agRecarregar(); }
function agRedesenhar() {
  if (!D || !(aba === 'geral' || agEhSecao(aba))) return;
  if (D.papel === 'gestao') telaGestao(); else telaMembro();
}
function agEhSecao(a) { return AG_SECOES.indexOf(a) !== -1; }
function agBadges() {
  var n = agPronto() ? AG.naoLidas : 0;
  Array.prototype.forEach.call(document.querySelectorAll('.agbd'), function (e) { e.textContent = n || ''; e.style.display = n ? 'inline-block' : 'none'; });
}
function agNotificarSistema() {
  try {
    if (!agPronto() || !AG.naoLidas || !('Notification' in window) || Notification.permission !== 'granted') return;
    var k = 'ag_notif_' + AG.naoLidas;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (r) { r.showNotification('Equantis', {body: AG.naoLidas + ' notícia(s) nova(s) na liga', icon: 'icon-192.png', tag: 'ag-news'}); });
    }
  } catch (e) {}
}
function agPermitirAvisos() { Notification.requestPermission().then(agRedesenhar); }

/* ---------- navegação (usada pelo index.html) ---------- */
function agTabsHtml(lista, fn) {
  var n = agPronto() ? AG.naoLidas : 0;
  var h = '';
  if (n && aba !== 'not') h += '<div class="aviso">Você tem <b>' + n + '</b> notícia(s) nova(s). <button class="mini" style="margin-left:8px" onclick="aba=\'not\';' + fn + '">Ver notícias</button></div>';
  return h + '<div class="tabs">' + lista.map(function (t) {
    return '<button class="' + (aba === t[0] ? 'on' : '') + '" onclick="aba=\'' + t[0] + '\';' + fn + '">' + t[1] +
      (t[0] === 'not' ? '<span class="agbd" style="display:' + (n ? 'inline-block' : 'none') + '">' + (n || '') + '</span>' : '') + '</button>';
  }).join('') + '</div>';
}
function agTabsGestao() { return agTabsHtml([['geral', 'Visão geral'], ['pessoas', 'Integrantes'], ['pareceres', 'Pareceres'], ['afast', 'Afastados']].concat(AG_TABS), 'telaGestao()'); }
function agTabsMembro() { return agTabsHtml([['geral', 'Início']].concat(AG_TABS), 'telaMembro()'); }

function agCorpo(a) {
  if (!agPronto()) {
    return '<div class="card mut">' + (AGERR ? esc(AGERR) + ' <button class="sec mini" onclick="AGERR=\'\';agRecarregar()">Tentar de novo</button>' : 'Carregando…') + '</div>';
  }
  return a === 'cal' ? agCalHtml() : a === 'tar' ? agTarefasHtml() : a === 'not' ? agNoticiasHtml() : agRegrasHtml();
}
function agPos(a) {
  if (a === 'not' && agPronto() && AG.naoLidas > 0) {
    api('agLerNoticias', {token: T}).catch(function () {});
    AG.naoLidas = 0; agBadges();   // os cartões continuam marcados como "Novo" até a próxima carga
  }
}

/* ---------- janela de formulário ---------- */
function agEl() {
  var m = $('agModal');
  if (!m) { m = document.createElement('div'); m.id = 'agModal'; m.className = 'modal'; document.body.appendChild(m); }
  return m;
}
function agFechar() { $('agModal').style.display = 'none'; }
function agModal(titulo, campos, salvar) {
  var m = agEl();
  m.innerHTML = '<div class="box"><h3 style="margin-top:0">' + esc(titulo) + '</h3>' + campos.map(function (c) {
    var v = c.val == null ? '' : c.val, id = 'agf_' + c.id;
    if (c.tipo === 'check') return '<label style="display:flex;gap:8px;align-items:center;margin:10px 0;font-size:14px;color:inherit"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + ' style="width:auto;margin:0"> ' + esc(c.rot) + '</label>';
    var h = '<label>' + esc(c.rot) + '</label>';
    if (c.tipo === 'textarea') return h + '<textarea id="' + id + '" rows="' + (c.rows || 4) + '" maxlength="' + (c.max || 2000) + '">' + esc(v) + '</textarea>';
    if (c.tipo === 'select') return h + '<select id="' + id + '">' + agOpts(c.opts, v) + '</select>';
    return h + '<input id="' + id + '" type="' + (c.tipo || 'text') + '" value="' + esc(v) + '" maxlength="' + (c.max || 120) + '">';
  }).join('') + '<button id="agOk" style="margin-top:6px">Salvar</button> <button class="sec" onclick="agFechar()">Cancelar</button><div id="agMsg" class="msg" style="margin-top:8px"></div></div>';
  m.style.display = 'flex';
  $('agOk').onclick = function () {
    var d = {};
    campos.forEach(function (c) { var e = $('agf_' + c.id); d[c.id] = c.tipo === 'check' ? e.checked : e.value; });
    $('agOk').disabled = true; $('agMsg').textContent = 'Salvando…';
    salvar(d).then(function (r) {
      agFechar(); agRecarregar();
      if (r && r.emails) alert(r.emails + ' e-mail(s) enviado(s).');
    }).catch(function (e) { $('agMsg').textContent = e.message; $('agOk').disabled = false; });
  };
}
function agApagar(tipo, id) {
  if (!confirm('Apagar este item?')) return;
  api('agExcluir', {token: T, tipo: tipo, id: id}).then(agRecarregar).catch(function (e) { alert(e.message); });
}

/* ---------- CALENDÁRIO ---------- */
function agItensCal() {
  var it = AG.eventos.map(function (e) {
    return {id: e.id, data: e.data, hora: e.hora, tit: e.titulo, cor: agEscCor(e.escopo), desc: e.desc, pode: e.pode,
            sub: agEscRot(e.escopo) + (e.local ? ' · ' + e.local : '')};
  });
  AG.tarefas.forEach(function (t) {
    if (!t.prazo || !(t.minha || calEq)) return;
    it.push({data: t.prazo, hora: '', tit: t.titulo, desc: '', pode: false,
      cor: t.status === 'Concluída' ? '#22C55E' : (t.atrasada ? '#EF4444' : '#F59E0B'),
      sub: 'Prazo · ' + t.tipo + (!t.minha ? ' · ' + t.nome : '') + ' · ' + t.status});
  });
  return it;
}
function agItemHtml(i) {
  return '<div class="ag-it" style="border-color:' + i.cor + '"><div class="ag-it-t"><b>' + esc(i.tit) + '</b><span class="mut">' + agD(i.data) + (i.hora ? ' · ' + esc(i.hora) : '') + '</span></div>' +
    '<div class="mut">' + esc(i.sub) + '</div>' + (i.desc ? '<p>' + esc(i.desc) + '</p>' : '') +
    (i.pode ? '<div class="ag-ac"><button class="sec mini" onclick="agNovoEvento(\'\',\'' + i.id + '\')">Editar</button><button class="sec mini" onclick="agApagar(\'evento\',\'' + i.id + '\')">Apagar</button></div>' : '') + '</div>';
}
function agCalHtml() {
  if (!calMes) calMes = {a: +AG.hoje.slice(0, 4), m: +AG.hoje.slice(5, 7) - 1};
  if (calEq === null) calEq = !D.k;
  var it = agItensCal(), por = {};
  it.forEach(function (i) { (por[i.data] = por[i.data] || []).push(i); });
  var a = calMes.a, m = calMes.m, prim = new Date(a, m, 1).getDay(), dias = new Date(a, m + 1, 0).getDate();

  var h = '<div class="card"><div class="ag-cab"><button class="sec mini" aria-label="Mês anterior" onclick="agMes(-1)">‹</button><b class="hf">' + AG_MESES[m] + ' ' + a + '</b>' +
    '<button class="sec mini" aria-label="Próximo mês" onclick="agMes(1)">›</button><button class="sec mini" onclick="agHojeCal()">Hoje</button>' +
    (AG.escopos.length ? '<button class="mini" onclick="agNovoEvento(\'' + calSel + '\')">Novo evento</button>' : '') + '</div>';
  if (D.papel === 'gestao') h += '<label class="ag-chk"><input type="checkbox"' + (calEq ? ' checked' : '') + ' onchange="calEq=this.checked;agRedesenhar()"> Incluir prazos da equipe</label>';
  h += '<div class="ag-sem">' + ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="ag-grid">';
  for (var i = 0; i < prim; i++) h += '<i></i>';
  for (var d = 1; d <= dias; d++) {
    var ch = a + '-' + agP2(m + 1) + '-' + agP2(d), l = por[ch] || [];
    h += '<button class="ag-dia' + (ch === AG.hoje ? ' hoje' : '') + (ch === calSel ? ' sel' : '') + '" onclick="agSelDia(\'' + ch + '\')" aria-label="Dia ' + d + (l.length ? ', ' + l.length + ' item(ns)' : '') + '"><span>' + d + '</span><span class="ag-dots">' +
      l.slice(0, 4).map(function (x) { return '<u style="background:' + x.cor + '"></u>'; }).join('') + '</span></button>';
  }
  h += '</div><div class="ag-leg"><span><u style="background:#3AA0FF"></u>Evento da liga</span><span><u style="background:#FBBF24"></u>Diretoria</span>' +
    '<span><u style="background:#F59E0B"></u>Prazo</span><span><u style="background:#EF4444"></u>Atrasado</span><span><u style="background:#22C55E"></u>Concluído</span></div></div>';

  var lista, tit;
  if (calSel) { lista = (por[calSel] || []); tit = 'Dia ' + agD(calSel); }
  else { lista = it.filter(function (i) { return i.data >= AG.hoje; }).sort(function (x, y) { return (x.data + x.hora) < (y.data + y.hora) ? -1 : 1; }).slice(0, 10); tit = 'Próximos compromissos'; }
  lista = lista.slice().sort(function (x, y) { return x.hora < y.hora ? -1 : x.hora > y.hora ? 1 : 0; });
  return h + '<div class="card"><b class="hf">' + tit + '</b>' + (lista.map(agItemHtml).join('') || '<p class="mut">Nada marcado' + (calSel ? ' neste dia.' : ' por enquanto.') + '</p>') + '</div>';
}
function agMes(n) { calMes.m += n; if (calMes.m < 0) { calMes.m = 11; calMes.a--; } if (calMes.m > 11) { calMes.m = 0; calMes.a++; } calSel = ''; agRedesenhar(); }
function agHojeCal() { calMes = null; calSel = AG.hoje; agRedesenhar(); }
function agSelDia(ch) { calSel = calSel === ch ? '' : ch; agRedesenhar(); }

function agNovoEvento(data, id) {
  var e = id ? AG.eventos.filter(function (x) { return x.id === id; })[0] : null;
  var ops = AG.escopos.map(function (x) { return [x.v, x.r]; });
  if (e && !ops.some(function (o) { return o[0] === e.escopo; })) ops.push([e.escopo, agEscRot(e.escopo)]);
  agModal(e ? 'Editar evento' : 'Novo evento', [
    {id: 'titulo', rot: 'Título', val: e && e.titulo},
    {id: 'data', rot: 'Data', tipo: 'date', val: e ? e.data : (data || AG.hoje)},
    {id: 'hora', rot: 'Hora (opcional)', tipo: 'time', val: e && e.hora},
    {id: 'local', rot: 'Local (opcional)', val: e && e.local},
    {id: 'escopo', rot: 'Quem vê', tipo: 'select', opts: ops, val: e && e.escopo},
    {id: 'desc', rot: 'Descrição (opcional)', tipo: 'textarea', val: e && e.desc}
  ], function (d) { d.id = e && e.id; return api('agSalvar', {token: T, tipo: 'evento', dados: d}); });
}

/* ---------- TAREFAS ---------- */
function agStatsHtml(s) {
  var mx = Math.max.apply(null, s.meses.map(function (m) { return m.n; }).concat([1]));
  return '<div class="grid">' + [['Total', s.total], ['Concluídas', s.concluidas], ['Em aberto', s.andamento + s.pendentes], ['Atrasadas', s.atrasadas],
      ['Taxa de conclusão', s.taxa + '%'], ['Pontualidade', s.pontualidade === null ? '—' : s.pontualidade + '%']]
    .map(function (x) { return '<div class="kpi"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
    '<div class="card"><b class="hf">Conclusões nos últimos 6 meses</b><div class="ag-bars">' +
    s.meses.map(function (m) { return '<div><b>' + m.n + '</b><i style="height:' + Math.round(4 + m.n / mx * 64) + 'px"></i><span>' + m.r + '</span></div>'; }).join('') +
    '</div><div class="mut" style="margin-top:10px">Pontualidade: concluídas dentro do prazo ÷ concluídas que tinham prazo.</div></div>';
}
function agEquipeHtml() {
  if (!AG.equipe.length) return '';
  return '<div class="card scroll"><b class="hf">Desempenho por pessoa</b><table><thead><tr><th>Pessoa</th><th>Depto.</th><th>Tarefas</th><th>Concluídas</th><th>Atrasadas</th><th>Conclusão</th></tr></thead><tbody>' +
    AG.equipe.map(function (p) {
      return '<tr><td><b>' + esc(p.nome) + '</b></td><td>' + esc(p.depto || '—') + '</td><td>' + p.total + '</td><td>' + p.concl + '</td><td>' + (p.atras ? '<span class="pill URGENTE">' + p.atras + '</span>' : '0') +
        '</td><td style="min-width:110px"><div class="bar"><i style="width:' + p.taxa + '%"></i></div><span class="mut">' + p.taxa + '%</span></td></tr>';
    }).join('') + '</tbody></table></div>';
}
function agTarefaHtml(t) {
  var feita = t.status === 'Concluída', pz = '';
  if (t.prazo && !feita) {
    var n = agDias(t.prazo);
    pz = n < 0 ? '<span class="pill URGENTE">atrasada há ' + (-n) + ' dia(s)</span>' : n === 0 ? '<span class="pill ATENÇÃO">vence hoje</span>' : '<span class="mut">vence em ' + n + ' dia(s)</span>';
  }
  var prCls = {Alta: 'URGENTE', 'Média': 'ATENÇÃO', Baixa: 'REGULAR'}[t.prioridade] || 'ATENÇÃO';
  var det = [];
  if (t.prazo) det.push('Prazo ' + agD(t.prazo));
  if (tVisao === 'equipe') det.push(esc(t.nome));
  if (t.por && t.por !== t.nome) det.push('atribuída por ' + esc(t.por));
  if (t.rec !== 'Nenhuma') det.push('repete ' + (t.rec === 'Semanal' ? 'toda semana' : 'todo mês'));
  if (feita) det.push('concluída em ' + agDH(t.concluido) + (t.noPrazo === 'sim' ? ' (no prazo)' : t.noPrazo === 'nao' ? ' (com atraso)' : ''));
  var h = '<div class="ag-it" style="border-color:' + (feita ? '#22C55E' : t.atrasada ? '#EF4444' : '#3AA0FF') + '"><div class="ag-it-t"><b>' + esc(t.titulo) + '</b><span><span class="pill ag-tp">' + esc(t.tipo) +
    '</span> <span class="pill ' + prCls + '">' + esc(t.prioridade) + '</span></span></div><div class="mut">' + det.join(' · ') + ' ' + pz + '</div>' + (t.desc ? '<p>' + esc(t.desc) + '</p>' : '');
  if (t.minha || t.pode) {
    h += '<div class="ag-st">' + AG_STATUS.map(function (s, i) { return '<button class="mini' + (t.status === s ? '' : ' sec') + '" onclick="agSt(\'' + t.id + '\',' + i + ')">' + s + '</button>'; }).join('') + '</div>';
  }
  if (t.pode) h += '<div class="ag-ac"><button class="sec mini" onclick="agNovaTarefa(\'' + t.id + '\')">Editar</button><button class="sec mini" onclick="agApagar(\'tarefa\',\'' + t.id + '\')">Apagar</button></div>';
  return h + '</div>';
}
function agTarefasHtml() {
  var gest = D.papel === 'gestao';
  if (!D.k) tVisao = 'equipe'; else if (tVisao === null || !gest) tVisao = 'minhas';
  var st = tVisao === 'minhas' ? AG.stats : AG.statsEquipe;
  var PR = {Alta: 0, 'Média': 1, Baixa: 2};
  var l = AG.tarefas.filter(function (t) {
    return (tVisao === 'equipe' || t.minha) && (!tTipo || t.tipo === tTipo) &&
      (tFiltro === 'todas' || (tFiltro === 'abertas' ? t.status !== 'Concluída' : t.status === 'Concluída'));
  }).sort(function (a, b) {
    if (tFiltro === 'concluidas') return (b.concluido || '').localeCompare(a.concluido || '');
    var pa = a.prazo || '9', pb = b.prazo || '9';
    return (b.atrasada - a.atrasada) || (pa < pb ? -1 : pa > pb ? 1 : 0) || (PR[a.prioridade] - PR[b.prioridade]);
  });
  var h = '<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between"><b class="hf">' +
    (tVisao === 'minhas' ? 'Meus deveres e objetivos' : D.superG || D.dono ? 'Tarefas da liga' : 'Tarefas da equipe') + '</b><span>';
  if (gest && D.k) h += '<button class="mini' + (tVisao === 'minhas' ? '' : ' sec') + '" onclick="tVisao=\'minhas\';agRedesenhar()">Minhas</button> <button class="mini' + (tVisao === 'equipe' ? '' : ' sec') + '" onclick="tVisao=\'equipe\';agRedesenhar()">Equipe</button> ';
  if (AG.alvos.length) h += '<button class="mini" onclick="agNovaTarefa()">Nova tarefa</button>';
  h += '</span></div>';
  if (st) h += agStatsHtml(st);
  if (tVisao === 'equipe') h += agEquipeHtml();
  h += '<div class="card"><div class="filtros"><select aria-label="Situação" onchange="tFiltro=this.value;agRedesenhar()">' +
    agOpts([['abertas', 'Em aberto'], ['concluidas', 'Histórico (concluídas)'], ['todas', 'Todas']], tFiltro) + '</select><select aria-label="Tipo" onchange="tTipo=this.value;agRedesenhar()"><option value="">Todos os tipos</option>' +
    agOpts(AG.tiposTarefa.map(function (x) { return [x, x]; }), tTipo) + '</select></div>' +
    (l.map(agTarefaHtml).join('') || '<p class="mut">Nenhuma tarefa aqui.' + (AG.alvos.length && tFiltro === 'abertas' ? ' Use “Nova tarefa” para criar a primeira.' : '') + '</p>') + '</div>';
  return h;
}
function agSt(id, i) {
  api('agStatus', {token: T, id: id, status: AG_STATUS[i]}).then(function (r) {
    if (r.proxima) alert('A próxima repetição foi criada para ' + agD(r.proxima) + '.');
    agRecarregar();
  }).catch(function (e) { alert(e.message); });
}
function agNovaTarefa(id) {
  var t = id ? AG.tarefas.filter(function (x) { return x.id === id; })[0] : null;
  var op = AG.alvos.map(function (a) { return [a.k, a.nome + (a.depto ? ' · ' + a.depto : '')]; });
  if (!op.length) return alert('Não há ninguém disponível para receber tarefas.');
  var campos = [{id: 'titulo', rot: 'Título', val: t && t.titulo}];
  if (op.length > 1) campos.push({id: 'k', rot: 'Responsável', tipo: 'select', opts: op, val: t ? t.k : (D.k || op[0][0])});
  campos.push(
    {id: 'tipo', rot: 'Tipo', tipo: 'select', opts: AG.tiposTarefa.map(function (x) { return [x, x]; }), val: t ? t.tipo : 'Tarefa'},
    {id: 'prioridade', rot: 'Prioridade', tipo: 'select', opts: AG.prioridades.map(function (x) { return [x, x]; }), val: t ? t.prioridade : 'Média'},
    {id: 'prazo', rot: 'Prazo (opcional)', tipo: 'date', val: t && t.prazo},
    {id: 'rec', rot: 'Repetição', tipo: 'select', opts: [['Nenhuma', 'Não repete'], ['Semanal', 'Toda semana'], ['Mensal', 'Todo mês']], val: t ? t.rec : 'Nenhuma'},
    {id: 'desc', rot: 'Detalhes (opcional)', tipo: 'textarea', val: t && t.desc});
  agModal(t ? 'Editar tarefa' : 'Nova tarefa', campos, function (d) { d.k = d.k || op[0][0]; d.id = t && t.id; return api('agSalvar', {token: T, tipo: 'tarefa', dados: d}); });
}

/* ---------- NOTÍCIAS ---------- */
function agNoticiasHtml() {
  var h = '<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between"><b class="hf">Notícias da liga</b><span>';
  if ('Notification' in window && Notification.permission === 'default') h += '<button class="sec mini" onclick="agPermitirAvisos()">Ativar avisos neste aparelho</button> ';
  if (AG.escopos.length) h += '<button class="mini" onclick="agNovaNoticia()">Nova notícia</button>';
  h += '</span></div>';
  if (!AG.noticias.length) return h + '<div class="card mut">Nenhuma notícia por enquanto.</div>';
  return h + AG.noticias.map(function (n) {
    return '<div class="card"><div class="ag-it" style="border-color:' + (n.importante ? '#EF4444' : 'var(--pri)') + ';margin:0"><div class="ag-it-t"><b>' + esc(n.titulo) + '</b><span>' +
      (n.novo ? '<span class="pill REGULAR">Novo</span> ' : '') + (n.importante ? '<span class="pill URGENTE">Importante</span>' : '') + '</span></div>' +
      '<div class="mut">' + esc(n.autor) + ' · ' + agDH(n.criado) + ' · ' + esc(agEscRot(n.escopo)) + '</div><p>' + esc(n.corpo) + '</p>' +
      (n.pode ? '<div class="ag-ac"><button class="sec mini" onclick="agNovaNoticia(\'' + n.id + '\')">Editar</button><button class="sec mini" onclick="agApagar(\'noticia\',\'' + n.id + '\')">Apagar</button></div>' : '') + '</div></div>';
  }).join('');
}
function agNovaNoticia(id) {
  var n = id ? AG.noticias.filter(function (x) { return x.id === id; })[0] : null;
  var ops = AG.escopos.map(function (x) { return [x.v, x.r]; });
  if (n && !ops.some(function (o) { return o[0] === n.escopo; })) ops.push([n.escopo, agEscRot(n.escopo)]);
  var campos = [
    {id: 'titulo', rot: 'Título', val: n && n.titulo},
    {id: 'corpo', rot: 'Mensagem', tipo: 'textarea', rows: 6, val: n && n.corpo},
    {id: 'escopo', rot: 'Quem recebe', tipo: 'select', opts: ops, val: n && n.escopo},
    {id: 'importante', rot: 'Marcar como importante', tipo: 'check', val: n && n.importante}];
  if (!n) campos.push({id: 'email', rot: 'Enviar também por e-mail', tipo: 'check', val: false});
  agModal(n ? 'Editar notícia' : 'Nova notícia', campos, function (d) { d.id = n && n.id; return api('agSalvar', {token: T, tipo: 'noticia', dados: d}); });
}

/* ---------- REGRAS ---------- */
function agRegrasHtml() {
  var s = AG.sistema;
  var linhas = [['Pontuação no início do mês', s.ini + ' pontos'], ['Presença e falta justificada', 'sem desconto'], ['Atraso', '−' + s.atraso + ' pontos'],
    ['Falta não justificada', '−' + s.falta + ' pontos'], ['Entrega registrada', '+' + s.entrega + ' pontos'], ['Não entregou', '−' + s.naoEntrega + ' pontos'],
    ['Penalidade (atraso ou comunicação)', '−' + s.penal + ' pontos'], ['Penalidade anti ético', '−' + s.antietico + ' pontos'],
    ['Status', 'Urgente abaixo de ' + s.urg + ' · Atenção abaixo de ' + s.aten + ' · Regular a partir de ' + s.aten],
    ['Afastamento', 'até ' + s.afMeses + ' meses' + (s.afMax > 0 ? ', ' + s.afMax + ' vez(es) por pessoa' : '')]];
  var h = '<div class="card"><b class="hf">Como funciona a pontuação</b><table>' + linhas.map(function (l) { return '<tr><td class="mut">' + l[0] + '</td><td>' + esc(l[1]) + '</td></tr>'; }).join('') + '</table></div>';
  h += '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><b class="hf">Regras da liga</b>' +
    (AG.podeRegras ? '<button class="mini" onclick="agNovaRegra()">Nova regra</button>' : '') + '</div>';
  if (!AG.regras.length) return h + '<div class="card mut">' + (AG.podeRegras ? 'Nenhuma regra publicada. Use “Nova regra” para escrever a primeira.' : 'O gestor ainda não publicou as regras.') + '</div>';
  return h + AG.regras.map(function (r) {
    return '<div class="card ag-reg"><h4>' + esc(r.ordem) + '. ' + esc(r.titulo) + '</h4><p style="white-space:pre-wrap;line-height:1.5;margin:6px 0">' + esc(r.texto) + '</p>' +
      (AG.podeRegras ? '<div class="ag-ac"><button class="sec mini" onclick="agNovaRegra(\'' + r.id + '\')">Editar</button><button class="sec mini" onclick="agApagar(\'regra\',\'' + r.id + '\')">Apagar</button></div>' : '') + '</div>';
  }).join('');
}
function agNovaRegra(id) {
  var r = id ? AG.regras.filter(function (x) { return x.id === id; })[0] : null;
  agModal(r ? 'Editar regra' : 'Nova regra', [
    {id: 'ordem', rot: 'Número (ordem)', tipo: 'number', val: r && r.ordem},
    {id: 'titulo', rot: 'Título', val: r && r.titulo},
    {id: 'texto', rot: 'Texto da regra', tipo: 'textarea', rows: 8, max: 4000, val: r && r.texto}
  ], function (d) { d.id = r && r.id; return api('agSalvar', {token: T, tipo: 'regra', dados: d}); });
}
