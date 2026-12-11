/* Congreso bicameral · Ushnu. Página estática: lee datos/{camara}.json y dibuja según la dirección (#/...). */
(() => {
  'use strict';
  const CAMARAS = { senado: 'Senado', diputados: 'Cámara de Diputados' };
  const VOTO = {
    S: ['Sí', '#2e7d32'], N: ['No', '#c62828'], A: ['Abstención', '#f2c94c'], R: ['Sin respuesta', '#9e9e9e'],
    P: ['Presidencia', '#1f2a68'], p: ['Presente', '#2e7d32'], a: ['Ausente', '#e6e6e9'], u: ['Suspendido', '#5d4037'],
    e: ['Licencia por enfermedad', '#90caf9'], o: ['Licencia oficial', '#64b5f6'], l: ['Licencia personal', '#bbdefb'],
    v: ['Licencia por viaje', '#42a5f5'], g: ['Licencia sin goce', '#b3e5fc'], c: ['Licencia por sesión de comisión', '#81d4fa'],
    m: ['Licencia por Mesa Directiva', '#4fc3f7'], '-': ['Sin dato', '#ffffff'], '?': ['Código desconocido', '#000000'],
  };
  const LICENCIA = 'eolvgcmu';
  // Paleta de Okabe e Ito (distinguible con daltonismo); no son los colores de los partidos.
  const PALETA = ['#E69F00', '#56B4E9', '#009E73', '#0072B2', '#D55E00', '#CC79A7', '#F0E442', '#999999'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  const cache = {};
  let proyectos = {};
  const app = document.getElementById('app');

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fecha = (f) => { const [y, m, d] = f.split('-'); return `${+d} de ${MESES[m - 1]} de ${y}`; };
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '—');
  const pdf = (e) => `${e.url}#page=${e.pagina}`;
  const corto = (s, n = 140) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  async function cargar(c) {
    if (cache[c]) return cache[c];
    const [d, p] = await Promise.all([
      fetch(`datos/${c}.json`).then((r) => r.json()),
      Object.keys(proyectos).length ? proyectos : fetch('datos/proyectos.json').then((r) => r.json()),
    ]);
    proyectos = p;
    d.c = c;
    d.color = Object.fromEntries(d.siglas.map((s, i) => [s.sigla, PALETA[i % PALETA.length]]));
    d.sigla = (e, i) => (e.b[i] === '-' ? '' : d.siglas[e.b.charCodeAt(i) - 65].sigla);
    d.votaciones = d.eventos.filter((e) => e.tipo === 'votacion');
    d.porId = Object.fromEntries(d.eventos.map((e) => [e.id, e]));
    d.idx = Object.fromEntries(d.parlamentarios.map((m, i) => [m.id, i]));
    resumir(d);
    return (cache[c] = d);
  }

  // Asistencia, votos, coincidencia con su bancada y cambios de bancada de cada parlamentario.
  function resumir(d) {
    d.parlamentarios.forEach((m, i) => {
      Object.assign(m, { asis: { p: 0, a: 0, l: 0, n: 0 }, votos: {}, coinc: 0, compar: 0, tramos: [] });
      for (const e of d.eventos) {
        const v = e.v[i], s = d.sigla(e, i);
        if (v === '-') continue;
        const t = m.tramos[m.tramos.length - 1];
        if (!t || t.sigla !== s) m.tramos.push({ sigla: s, desde: e.fecha, hasta: e.fecha });
        else t.hasta = e.fecha;
        if (e.tipo === 'asistencia') {
          m.asis.n++;
          if (v === 'p' || v === 'P') m.asis.p++; else if (v === 'a') m.asis.a++; else m.asis.l++;
        } else {
          m.votos[v] = (m.votos[v] || 0) + 1;
          const may = mayoria(d, e, s, i);
          if ('SNA'.includes(v) && may) { m.compar++; if (may === v) m.coinc++; }
        }
      }
      m.bancada = m.tramos.length ? m.tramos[m.tramos.length - 1].sigla : '';
    });
  }

  // Opción mayoritaria (Sí, No o Abstención) de una bancada en una votación, sin contar a quien se compara.
  function mayoria(d, e, s, salvo) {
    const n = { S: 0, N: 0, A: 0 };
    for (let j = 0; j < e.v.length; j++) if (j !== salvo && d.sigla(e, j) === s && n[e.v[j]] !== undefined) n[e.v[j]]++;
    const orden = Object.entries(n).sort((a, b) => b[1] - a[1]);
    return orden[0][1] > 0 && orden[0][1] > orden[1][1] ? orden[0][0] : null;
  }

  function cuenta(e) {
    const n = {};
    for (const v of e.v) n[v] = (n[v] || 0) + 1;
    return n;
  }

  function resultado(e) {
    const n = cuenta(e);
    return e.tipo === 'votacion'
      ? `Sí ${n.S || 0} · No ${n.N || 0} · Abst. ${n.A || 0}`
      : `Presentes ${(n.p || 0) + (n.P || 0)} de ${e.v.length}`;
  }

  // Hemiciclo: filas concéntricas, asientos repartidos según el largo de cada arco y ordenados de izquierda a derecha.
  function asientos(n) {
    const filas = n <= 60 ? 5 : 8, r0 = 0.4;
    const radios = Array.from({ length: filas }, (_, k) => r0 + ((1 - r0) * k) / (filas - 1));
    const suma = radios.reduce((a, b) => a + b, 0);
    let por = radios.map((r) => Math.round((n * r) / suma));
    por[filas - 1] += n - por.reduce((a, b) => a + b, 0);
    const out = [];
    radios.forEach((r, k) => {
      for (let j = 0; j < por[k]; j++) {
        const t = Math.PI * (1 - (por[k] === 1 ? 0.5 : j / (por[k] - 1)));
        out.push({ x: r * Math.cos(t), y: -r * Math.sin(t), t });
      }
    });
    out.sort((a, b) => b.t - a.t);
    return { out, radio: ((1 - r0) / (filas - 1)) * 0.42 };
  }

  function hemiciclo(d, e, modo) {
    const orden = d.siglas.map((s) => s.sigla);
    const prio = 'SNARPp' + LICENCIA + 'a-?';
    const gente = d.parlamentarios.map((m, i) => ({ m, i, s: d.sigla(e, i), v: e.v[i] }))
      .filter((g) => g.v !== '-')
      .sort((a, b) => (orden.indexOf(a.s) - orden.indexOf(b.s)) || (prio.indexOf(a.v) - prio.indexOf(b.v)) || a.m.nombre.localeCompare(b.m.nombre));
    const { out, radio } = asientos(gente.length);
    const puntos = gente.map((g, k) => {
      const color = modo === 'bancada' ? d.color[g.s] : VOTO[g.v][1];
      const borde = color === '#ffffff' || color === '#e6e6e9' ? ' stroke="#b5b5bb" stroke-width="0.004"' : '';
      return `<a href="#/${d.c}/p/${g.m.id}"><circle cx="${out[k].x.toFixed(4)}" cy="${out[k].y.toFixed(4)}" r="${radio.toFixed(4)}" fill="${color}"${borde}><title>${esc(g.m.nombre)} (${g.s}): ${VOTO[g.v][0]}</title></circle></a>`;
    }).join('');
    const n = {};
    gente.forEach((g) => { const k = modo === 'bancada' ? g.s : g.v; n[k] = (n[k] || 0) + 1; });
    const claves = modo === 'bancada' ? orden.filter((s) => n[s]) : prio.split('').filter((v) => n[v]);
    const leyenda = claves.map((k) => modo === 'bancada'
      ? `<li><span class="punto" style="background:${d.color[k]}"></span>${esc(d.siglas.find((s) => s.sigla === k).nombre)} (${k})<b>${n[k]}</b></li>`
      : `<li><span class="punto" style="background:${VOTO[k][1]}"></span>${VOTO[k][0]}<b>${n[k]}</b></li>`).join('');
    return `<div class="hemi"><svg viewBox="-1.06 -1.06 2.12 1.12" role="img" aria-label="Hemiciclo con ${gente.length} escaños">${puntos}</svg><ul class="leyenda">${leyenda}</ul></div>`;
  }

  // ---------- Vistas ----------

  async function inicio() {
    const ds = await Promise.all(Object.keys(CAMARAS).map(cargar));
    const tarjetas = ds.map((d) => {
      const ult = d.eventos[d.eventos.length - 1];
      const vots = d.votaciones.filter((e) => e.fecha === ult.fecha);
      return `<section class="tarjeta"><h2><a href="#/${d.c}">${CAMARAS[d.c]}</a></h2>
        <p class="meta">Última sesión con datos: <a href="#/${d.c}/sesion/${ult.fecha}">${fecha(ult.fecha)}</a> · ${d.parlamentarios.length} escaños</p>
        ${hemiciclo(d, ult, 'bancada')}
        ${vots.length ? `<ul class="lista">${vots.slice(-4).map((e) => `<li><a href="#/${d.c}/v/${e.id}">${esc(corto(e.asunto || 'Votación'))}</a><br><span class="meta">${e.hora} · ${resultado(e)}</span></li>`).join('')}</ul>` : '<p class="meta">Esa sesión no tuvo votaciones.</p>'}
      </section>`;
    }).join('');
    return `<h1>El Congreso bicameral, voto a voto</h1>
      <p>Asistencia y votaciones nominales del Senado y la Cámara de Diputados desde julio de 2026, leídas de las actas oficiales y actualizadas dos veces al día.</p>
      <div class="tarjetas">${tarjetas}</div>`;
  }

  async function sesiones(c) {
    const d = await cargar(c);
    const fechas = [...new Set(d.eventos.map((e) => e.fecha))].reverse();
    const filas = fechas.map((f) => {
      const es = d.eventos.filter((e) => e.fecha === f);
      const nv = es.filter((e) => e.tipo === 'votacion').length;
      return `<tr><td><a href="#/${c}/sesion/${f}">${fecha(f)}</a></td><td class="n">${es.length - nv}</td><td class="n">${nv}</td><td>${[...new Set(es.map((e) => e.version))].join(', ')}</td></tr>`;
    }).join('');
    return `<h1>${CAMARAS[c]}: sesiones del Pleno</h1>
      <div class="filtros"><input type="search" id="buscar" placeholder="Buscar una votación por su asunto o por proyecto (p. ej. «26» o «impuesto»)" aria-label="Buscar votaciones"></div>
      <div id="hallados"></div>
      <div class="tabla"><table><thead><tr><th>Fecha</th><th class="n">Asistencias</th><th class="n">Votaciones</th><th>Versión del acta</th></tr></thead><tbody>${filas}</tbody></table></div>`;
  }

  function buscador(c) {
    const campo = document.getElementById('buscar');
    if (!campo) return;
    campo.addEventListener('input', () => {
      const d = cache[c], q = norm(campo.value.trim());
      const caja = document.getElementById('hallados');
      if (q.length < 2) { caja.innerHTML = ''; return; }
      const hall = d.votaciones.filter((e) => norm(e.asunto + ' ' + e.proyectos.map((p) => p + ' ' + (proyectos[p]?.titulo || '')).join(' ')).includes(q)).reverse();
      caja.innerHTML = `<h2>${hall.length} votaciones</h2><ul class="lista">${hall.slice(0, 50).map((e) => `<li><a href="#/${c}/v/${e.id}">${esc(corto(e.asunto, 200))}</a><br><span class="meta">${fecha(e.fecha)}, ${e.hora} · ${resultado(e)}</span></li>`).join('')}</ul>`;
    });
  }
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  async function sesion(c, f) {
    const d = await cargar(c);
    const es = d.eventos.filter((e) => e.fecha === f);
    if (!es.length) return noHay();
    const docs = [...new Map(es.map((e) => [e.url, e])).values()];
    return `<p class="meta"><a href="#/${c}">${CAMARAS[c]}</a></p><h1>Sesión del ${fecha(f)}</h1>
      <p class="meta">Documentos: ${docs.map((e) => `<a href="${esc(e.url)}">${esc(e.url.split('/').pop())}</a> (${e.version})`).join(' · ')}</p>
      <ul class="lista">${es.map((e) => `<li><span class="etq">${e.hora}</span><span class="etq">${e.tipo === 'votacion' ? 'Votación' : 'Asistencia'}</span>${e.estado !== 'ok' ? '<span class="etq aviso">por revisar</span>' : ''}
        <a href="#/${c}/v/${e.id}">${esc(e.tipo === 'votacion' ? corto(e.asunto || 'Votación', 220) : 'Llamado de asistencia')}</a><br><span class="meta">${resultado(e)}</span></li>`).join('')}</ul>`;
  }

  async function evento(c, id, modo) {
    const d = await cargar(c);
    const e = d.porId[id];
    if (!e) return noHay();
    const vot = e.tipo === 'votacion';
    modo = modo || (vot ? 'voto' : 'voto');
    const filas = d.siglas.map((s) => {
      const n = {};
      for (let i = 0; i < e.v.length; i++) if (d.sigla(e, i) === s.sigla) n[e.v[i]] = (n[e.v[i]] || 0) + 1;
      const total = Object.values(n).reduce((a, b) => a + b, 0);
      if (!total) return '';
      const lic = [...LICENCIA].reduce((a, k) => a + (n[k] || 0), 0);
      return vot
        ? `<tr><td><span class="punto" style="background:${d.color[s.sigla]}"></span> ${esc(s.nombre)}</td><td class="n">${n.S || 0}</td><td class="n">${n.N || 0}</td><td class="n">${n.A || 0}</td><td class="n">${(n.R || 0) + (n.P || 0)}</td><td class="n">${n.a || 0}</td><td class="n">${lic}</td><td class="n">${total}</td></tr>`
        : `<tr><td><span class="punto" style="background:${d.color[s.sigla]}"></span> ${esc(s.nombre)}</td><td class="n">${(n.p || 0) + (n.P || 0)}</td><td class="n">${n.a || 0}</td><td class="n">${lic}</td><td class="n">${total}</td></tr>`;
    }).join('');
    const cab = vot
      ? '<th>Bancada</th><th class="n">Sí</th><th class="n">No</th><th class="n">Abst.</th><th class="n">Sin resp.</th><th class="n">Ausentes</th><th class="n">Licencias</th><th class="n">Total</th>'
      : '<th>Bancada</th><th class="n">Presentes</th><th class="n">Ausentes</th><th class="n">Licencias</th><th class="n">Total</th>';
    const proys = e.proyectos.map((p) => proyectos[p]
      ? `<li><b>${esc(p)}</b>: ${esc(corto(proyectos[p].titulo, 260))}<br><span class="meta">Presentado el ${fecha(proyectos[p].fecha)} por ${esc(proyectos[p].proponente)} · Estado en SPLEY: ${esc(proyectos[p].estado)}</span></li>` : '').join('');
    const nominal = d.parlamentarios.map((m, i) => [m, i]).filter(([, i]) => e.v[i] !== '-')
      .map(([m, i]) => `<tr><td><a href="#/${c}/p/${m.id}">${esc(m.nombre)}</a></td><td>${d.sigla(e, i)}</td><td>${VOTO[e.v[i]][0]}</td></tr>`).join('');
    return `<p class="meta"><a href="#/${c}">${CAMARAS[c]}</a> › <a href="#/${c}/sesion/${e.fecha}">${fecha(e.fecha)}</a></p>
      <h1${vot ? ' class="asunto"' : ''}>${vot ? esc(e.asunto || 'Votación') : 'Llamado de asistencia'}</h1>
      <p class="meta">${fecha(e.fecha)}, ${e.hora}${e.presidente ? ` · Preside: ${esc(e.presidente)}` : ''} · Fuente: <a href="${esc(pdf(e))}">acta ${e.version}, página ${e.pagina}</a>${e.estado !== 'ok' ? ' · <span class="etq aviso">por revisar: no cuadra con los totales impresos</span>' : ''}</p>
      ${proys ? `<h2>Proyectos de ley</h2><ul class="lista">${proys}</ul>` : ''}
      <div class="botones" role="group" aria-label="Colorear por"><button data-modo="voto" aria-pressed="${modo === 'voto'}">${vot ? 'Por voto' : 'Por asistencia'}</button><button data-modo="bancada" aria-pressed="${modo === 'bancada'}">Por bancada</button></div>
      ${hemiciclo(d, e, modo)}
      <h2>Por bancada</h2><div class="tabla"><table><thead><tr>${cab}</tr></thead><tbody>${filas}</tbody></table></div>
      <details><summary><h2 style="display:inline">${vot ? 'Votación nominal' : 'Lista de asistencia'}</h2></summary><div class="tabla"><table><thead><tr><th>Nombre</th><th>Bancada</th><th>${vot ? 'Voto' : 'Asistencia'}</th></tr></thead><tbody>${nominal}</tbody></table></div></details>`;
  }

  async function composicion(c, f) {
    const d = await cargar(c);
    const fechas = [...new Set(d.eventos.map((e) => e.fecha))];
    f = f && fechas.includes(f) ? f : fechas[fechas.length - 1];
    const e = d.eventos.filter((x) => x.fecha === f).pop();
    const cambios = d.parlamentarios.filter((m) => m.tramos.length > 1);
    return `<h1>${CAMARAS[c]}: composición por fecha</h1>
      <div class="filtros"><label>Fecha <select id="fecha-comp">${fechas.map((x) => `<option value="${x}"${x === f ? ' selected' : ''}>${fecha(x)}</option>`).join('')}</select></label></div>
      <p class="meta">Bancada de cada parlamentario según la sigla impresa en el último acta de ese día (${e.hora}).</p>
      ${hemiciclo(d, e, 'bancada')}
      <h2>Cambios de bancada</h2>
      ${cambios.length ? `<ul class="lista">${cambios.map((m) => `<li><a href="#/${c}/p/${m.id}">${esc(m.nombre)}</a>: ${m.tramos.map((t) => `${t.sigla} (${fecha(t.desde)} – ${fecha(t.hasta)})`).join(' → ')}</li>`).join('')}</ul>` : '<p>Ninguno en las actas leídas.</p>'}`;
  }

  async function parlamentarios(c) {
    const d = await cargar(c);
    const filas = d.parlamentarios.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((m) => {
      const a = m.asis.n ? m.asis.p / m.asis.n : 0;
      return `<tr data-q="${esc(norm(m.nombre + ' ' + m.bancada + ' ' + m.distrito))}"><td><a href="#/${c}/p/${m.id}">${esc(m.nombre)}</a></td><td>${m.bancada}</td><td>${esc(m.distrito)}</td>
        <td class="n">${pct(m.asis.p, m.asis.n)}</td><td><div class="barra"><i style="width:${Math.round(a * 100)}%"></i></div></td><td class="n">${pct(m.coinc, m.compar)}</td></tr>`;
    }).join('');
    return `<h1>${CAMARAS[c]}: parlamentarios</h1>
      <p class="meta">Asistencia: presentes sobre los llamados de asistencia en que figura (las licencias cuentan como no presentes). Coincidencia: votaciones en que votó como la mayoría del resto de su bancada, sobre las que votó Sí, No o Abstención.</p>
      <div class="filtros"><input type="search" id="filtro-p" placeholder="Filtrar por nombre, bancada o región" aria-label="Filtrar parlamentarios"></div>
      <div class="tabla"><table id="tabla-p"><thead><tr><th>Nombre</th><th>Bancada</th><th>Distrito electoral</th><th class="n">Asistencia</th><th></th><th class="n">Coincidencia con su bancada</th></tr></thead><tbody>${filas}</tbody></table></div>`;
  }

  async function parlamentario(c, id) {
    const d = await cargar(c);
    const i = d.idx[id], m = d.parlamentarios[i];
    if (!m) return noHay();
    const votos = 'SNARPa' + LICENCIA;
    const totalV = Object.values(m.votos).reduce((a, b) => a + b, 0);
    const lista = d.votaciones.filter((e) => e.v[i] !== '-').reverse().map((e) => {
      const may = mayoria(d, e, d.sigla(e, i), i);
      return `<tr><td>${e.fecha}</td><td><a href="#/${c}/v/${e.id}">${esc(corto(e.asunto || 'Votación', 110))}</a></td><td>${VOTO[e.v[i]][0]}</td><td>${may ? VOTO[may][0] : '—'}</td></tr>`;
    }).join('');
    return `<p class="meta"><a href="#/${c}/parlamentarios">${CAMARAS[c]}: parlamentarios</a></p>
      <h1>${esc(m.nombre)}</h1>
      <p class="meta">${m.bancada ? esc(d.siglas.find((s) => s.sigla === m.bancada)?.nombre || m.bancada) + ' · ' : ''}${esc(m.distrito)} · <a href="${esc(m.link)}">Ficha oficial</a></p>
      <div class="tarjetas">
        <section class="tarjeta"><h2>Asistencia</h2><p><b>${pct(m.asis.p, m.asis.n)}</b> de ${m.asis.n} llamados</p><p class="meta">Ausente ${m.asis.a} · con licencia ${m.asis.l}</p></section>
        <section class="tarjeta"><h2>Votos</h2><ul class="leyenda">${[...votos].filter((v) => m.votos[v]).map((v) => `<li><span class="punto" style="background:${VOTO[v][1]}"></span>${VOTO[v][0]}<b>${m.votos[v]}</b></li>`).join('')}</ul><p class="meta">${totalV} votaciones</p></section>
        <section class="tarjeta"><h2>Coincidencia con su bancada</h2><p><b>${pct(m.coinc, m.compar)}</b> de ${m.compar} votaciones</p><p class="meta">Bancada: ${m.tramos.map((t) => `${t.sigla} desde el ${fecha(t.desde)}`).join(' → ') || '—'}</p></section>
      </div>
      <h2>Sus votaciones</h2><div class="tabla"><table><thead><tr><th>Fecha</th><th>Asunto</th><th>Su voto</th><th>Mayoría de su bancada</th></tr></thead><tbody>${lista}</tbody></table></div>`;
  }

  async function estado(c) {
    const d = await cargar(c);
    const fechas = [...new Set(d.eventos.map((e) => e.fecha))];
    const filas = fechas.map((f) => {
      const es = d.eventos.filter((e) => e.fecha === f);
      const ap = es.filter((e) => e.version === 'aprobada').length, rev = es.filter((e) => e.estado !== 'ok').length;
      return `<tr><td><a href="#/${c}/sesion/${f}">${fecha(f)}</a></td><td class="n">${es.length}</td><td class="n">${ap}</td><td class="n">${es.length - ap}</td><td class="n">${rev || ''}</td></tr>`;
    }).join('');
    const ocr = d.avisos.filter((a) => /pendiente de OCR|no reconocido/.test(a.aviso));
    const otros = d.avisos.filter((a) => !ocr.includes(a));
    return `<h1>${CAMARAS[c]}: estado de los datos</h1>
      <p>Cada acta se lee por coordenadas y se comprueba que las filas cuadren con los totales impresos y que estén todos los parlamentarios. Lo que no cuadra no se descarta: queda «por revisar».</p>
      <div class="tabla"><table><thead><tr><th>Sesión</th><th class="n">Eventos</th><th class="n">De la versión aprobada</th><th class="n">De la provisional</th><th class="n">Por revisar</th></tr></thead><tbody>${filas}</tbody></table></div>
      <h2>Documentos pendientes de lectura (${ocr.length})</h2>
      <p class="meta">Escaneos sin texto, que esperan OCR, o formatos que el lector aún no reconoce.</p>
      <ul class="lista">${ocr.map((a) => `<li>${esc(a.aviso)}</li>`).join('') || '<li>Ninguno.</li>'}</ul>
      <h2>Otros avisos (${otros.length})</h2>
      <ul class="lista">${otros.map((a) => `<li>${a.evento ? `<a href="#/${c}/v/${a.evento}">${a.evento}</a>: ` : ''}${esc(a.aviso)}</li>`).join('') || '<li>Ninguno.</li>'}</ul>
      <h2>Diferencias entre la versión provisional y la aprobada (${d.diferencias.length})</h2>
      <ul class="lista">${d.diferencias.map((x) => `<li><a href="#/${c}/v/${x.evento}">${x.evento}</a>: ${esc(d.parlamentarios[d.idx[x.parlamentario]]?.nombre || x.parlamentario)}, «${esc(x.provisional || 'sin fila')}» en la provisional y «${esc(x.aprobada || 'sin fila')}» en la aprobada</li>`).join('') || '<li>Ninguna.</li>'}</ul>
      <p class="meta"><a href="datos/${c}.json">Descargar los datos de ${CAMARAS[c]} (JSON)</a></p>`;
  }

  const noHay = () => '<h1>No encontramos esa página</h1><p><a href="#/">Volver al inicio</a></p>';

  // ---------- Navegación ----------

  function subnav(c, sec) {
    const nav = document.getElementById('sub');
    if (!c) { nav.hidden = true; return; }
    const secciones = [['', 'Sesiones'], ['composicion', 'Composición'], ['parlamentarios', 'Parlamentarios'], ['estado', 'Estado de los datos']];
    nav.innerHTML = `<div>${secciones.map(([k, t]) => `<a href="#/${c}${k ? '/' + k : ''}"${k === sec ? ' class="activo" aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
    nav.hidden = false;
  }

  async function rutear() {
    const [c, sec = '', arg, modo] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    document.querySelectorAll('[data-cam]').forEach((a) => a.classList.toggle('activo', a.dataset.cam === c));
    const cam = CAMARAS[c] ? c : '';
    const seccion = { sesion: '', v: '', p: 'parlamentarios' }[sec] ?? sec;
    subnav(cam, seccion);
    let html;
    try {
      if (!c) html = await inicio();
      else if (!cam) html = noHay();
      else if (sec === '') html = await sesiones(c);
      else if (sec === 'sesion') html = await sesion(c, arg);
      else if (sec === 'v') html = await evento(c, arg, modo);
      else if (sec === 'composicion') html = await composicion(c, arg);
      else if (sec === 'parlamentarios') html = await parlamentarios(c);
      else if (sec === 'p') html = await parlamentario(c, arg);
      else if (sec === 'estado') html = await estado(c);
      else html = noHay();
    } catch (err) {
      html = `<h1>No se pudieron cargar los datos</h1><p>${esc(err.message)}</p>`;
    }
    app.innerHTML = html;
    document.title = corto(app.querySelector('h1')?.textContent || '', 70) + ' · Congreso bicameral · Ushnu';
    const d = cache[cam] || Object.values(cache)[0];
    if (d) document.getElementById('pie-act').textContent = `Última actualización de los datos: ${new Date(d.actualizado).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima' })} (hora de Lima).`;
    if (cam) buscador(cam);
    app.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/${c}/v/${arg}/${b.dataset.modo}`; }));
    const sel = document.getElementById('fecha-comp');
    if (sel) sel.addEventListener('change', () => { location.hash = `#/${c}/composicion/${sel.value}`; });
    const filtro = document.getElementById('filtro-p');
    if (filtro) filtro.addEventListener('input', () => {
      const q = norm(filtro.value.trim());
      document.querySelectorAll('#tabla-p tbody tr').forEach((tr) => { tr.hidden = q && !tr.dataset.q.includes(q); });
    });
    if (!modo) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
  }

  window.addEventListener('hashchange', rutear);
  rutear();
})();
