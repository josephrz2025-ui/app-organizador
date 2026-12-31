/* =========================================================
   Organizador personal
   Rutinas, tareas, metas con fecha límite, inventario y notas.
   Todo se guarda en el navegador con localStorage.

   Índice del archivo:
     1. Constantes y utilidades
     2. Datos: cargar, guardar, validar y ejemplo
     3. Cálculos (rutinas, metas, tareas)
     4. Dibujar cada sección (render)
     5. Formularios (agregar y editar)
     6. Acciones (clics, filtros, navegación)
     7. Ajustes: tema, exportar, importar, borrar
     8. Arranque
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTES Y UTILIDADES
   ========================================================= */

const CLAVE_DATOS = 'organizador-datos-v1'; // nombre con el que se guarda en localStorage
const CLAVE_TEMA = 'organizador-tema';
const VISTAS = ['inicio', 'rutinas', 'tareas', 'metas', 'inventario', 'notas', 'ajustes'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_LETRA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const PRIORIDADES = { alta: 'Alta', media: 'Media', baja: 'Baja' };
const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

/** Atajo para buscar un elemento por su id. */
const $ = (id) => document.getElementById(id);

/**
 * Convierte una fecha a texto "AAAA-MM-DD" usando la hora local
 * (no se usa toISOString porque esa función usa la hora de Londres, UTC).
 */
function aISO(fecha) {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

/** Fecha de hoy como "AAAA-MM-DD". */
function hoyISO() {
  return aISO(new Date());
}

/** Convierte "AAAA-MM-DD" en un objeto Date (a medianoche, hora local). */
function deISO(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

/** Suma (o resta) días a una fecha "AAAA-MM-DD". */
function sumarDias(iso, dias) {
  const fecha = deISO(iso);
  fecha.setDate(fecha.getDate() + dias);
  return aISO(fecha);
}

/** Días que hay desde una fecha hasta otra (positivo si "hasta" es después). */
function diasEntre(desde, hasta) {
  const [a1, m1, d1] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  // Date.UTC evita errores con los cambios de horario de verano
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
}

/** ¿Es un texto con forma de fecha válida "AAAA-MM-DD"? */
function esFechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  return aISO(deISO(texto)) === texto; // descarta fechas como 2026-02-31
}

/** Ejemplo: "jueves, 31 de diciembre". */
function fechaLarga(iso) {
  return deISO(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Ejemplo: "31 dic 2026" (o "31 dic" si es este año). */
function fechaCorta(iso) {
  const fecha = deISO(iso);
  const opciones = { day: 'numeric', month: 'short' };
  if (fecha.getFullYear() !== new Date().getFullYear()) opciones.year = 'numeric';
  return fecha.toLocaleDateString('es', opciones).replace('.', '');
}

/** Texto amigable para una fecha cercana: "Hoy", "Mañana", "Ayer" o la fecha corta. */
function fechaRelativa(iso) {
  const dif = diasEntre(hoyISO(), iso);
  if (dif === 0) return 'Hoy';
  if (dif === 1) return 'Mañana';
  if (dif === -1) return 'Ayer';
  return fechaCorta(iso);
}

/** Crea un identificador único para cada elemento. */
function nuevoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Escapa los caracteres especiales de HTML.
 * MUY IMPORTANTE: todo texto escrito por el usuario pasa por aquí antes de
 * ponerse en la página, así nadie puede meter código con un archivo importado.
 */
function esc(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "1 día" o "5 días". */
function plural(n, singular, varios) {
  return `${n} ${n === 1 ? singular : varios}`;
}

/** Muestra un aviso corto abajo de la pantalla. */
let temporizadorAviso = null;
function avisar(mensaje, duracion = 2200) {
  const aviso = $('aviso');
  aviso.textContent = mensaje;
  aviso.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.remove('visible'), duracion);
}

/**
 * Pregunta "¿Seguro?" con una ventana propia de la app.
 * Devuelve una promesa: true si la persona toca "Sí", false si cancela.
 * Uso: if (!(await confirmar('¿Borrar?'))) return;
 */
function confirmar(mensaje, textoSi = 'Sí, continuar') {
  return new Promise((resolver) => {
    const ventana = $('confirmar');
    $('confirmar-texto').textContent = mensaje;
    $('confirmar-si').textContent = textoSi;
    const terminar = (respuesta) => {
      $('confirmar-si').onclick = null;
      $('confirmar-no').onclick = null;
      ventana.onclose = null;
      if (ventana.open) ventana.close();
      resolver(respuesta);
    };
    $('confirmar-si').onclick = () => terminar(true);
    $('confirmar-no').onclick = () => terminar(false);
    ventana.onclose = () => terminar(false); // tecla Esc
    ventana.showModal();
    $('confirmar-no').focus();
  });
}

/* =========================================================
   2. DATOS: CARGAR, GUARDAR, VALIDAR Y EJEMPLO
   ========================================================= */

/** Estructura de datos vacía. */
function datosVacios() {
  return { version: 1, rutinas: [], tareas: [], metas: [], inventario: [], notas: [] };
}

/**
 * Datos de ejemplo para la primera visita. Las fechas se calculan desde hoy
 * para que la demo siempre se vea "viva".
 */
function datosEjemplo() {
  const hoy = hoyISO();
  const anio = new Date().getFullYear();
  // Fin de año; si faltan menos de 30 días, se usa el del año siguiente
  let finDeAnio = `${anio}-12-31`;
  if (diasEntre(hoy, finDeAnio) < 30) finDeAnio = `${anio + 1}-12-31`;

  // Marca algunos días pasados como hechos para que se vean las rachas
  const hechas = (dias) => {
    const registro = {};
    dias.forEach((d) => { registro[sumarDias(hoy, -d)] = true; });
    return registro;
  };

  return {
    version: 1,
    rutinas: [
      { id: nuevoId(), nombre: 'Tomar 2 litros de agua', frecuencia: 'diaria', dias: [], hechas: hechas([1, 2, 3, 4, 5]) },
      { id: nuevoId(), nombre: 'Estudiar inglés 20 minutos', frecuencia: 'diaria', dias: [], hechas: hechas([1, 2, 4, 5, 6]) },
      { id: nuevoId(), nombre: 'Ir al gimnasio', frecuencia: 'semanal', dias: [1, 3, 5], hechas: {} },
      { id: nuevoId(), nombre: 'Repasar la semana y planear la siguiente', frecuencia: 'semanal', dias: [0], hechas: {} }
    ],
    tareas: [
      { id: nuevoId(), titulo: 'Subir el portafolio a GitHub Pages', proyecto: 'Portafolio', prioridad: 'alta', fecha: hoy, hecha: false, creada: hoy },
      { id: nuevoId(), titulo: 'Escribir el README de este proyecto', proyecto: 'Portafolio', prioridad: 'media', fecha: sumarDias(hoy, 2), hecha: false, creada: hoy },
      { id: nuevoId(), titulo: 'Entregar informe de la universidad', proyecto: 'UBV', prioridad: 'alta', fecha: sumarDias(hoy, -1), hecha: false, creada: hoy },
      { id: nuevoId(), titulo: 'Comprar el casco', proyecto: 'Moto', prioridad: 'baja', fecha: '', hecha: false, creada: hoy },
      { id: nuevoId(), titulo: 'Actualizar el CV', proyecto: 'Trabajo', prioridad: 'media', fecha: sumarDias(hoy, -3), hecha: true, creada: hoy }
    ],
    metas: [
      { id: nuevoId(), titulo: 'Tener mi propia moto', descripcion: 'Ahorrar y comprarla antes de fin de año.', fechaLimite: finDeAnio, progreso: 35, creada: sumarDias(hoy, -60) },
      { id: nuevoId(), titulo: 'Conseguir trabajo remoto', descripcion: 'Como asistente virtual o programador.', fechaLimite: sumarDias(hoy, 90), progreso: 50, creada: sumarDias(hoy, -30) },
      { id: nuevoId(), titulo: 'Terminar 5 proyectos para el portafolio', descripcion: '', fechaLimite: sumarDias(hoy, 45), progreso: 80, creada: sumarDias(hoy, -40) }
    ],
    inventario: [
      { id: nuevoId(), articulo: 'Arroz', cantidad: 1, unidad: 'kg', minimo: 2 },
      { id: nuevoId(), articulo: 'Café', cantidad: 3, unidad: 'paquetes', minimo: 1 },
      { id: nuevoId(), articulo: 'Huevos', cantidad: 12, unidad: 'unidades', minimo: 6 },
      { id: nuevoId(), articulo: 'Aceite de motor', cantidad: 0, unidad: 'litros', minimo: 1 }
    ],
    notas: [
      { id: nuevoId(), titulo: 'Ideas para la app', texto: 'Agregar recordatorios con notificaciones.\nUn asistente con IA que cambie tareas y rutinas cuando se lo pida.', actualizada: hoy },
      { id: nuevoId(), titulo: 'Lista del mercado', texto: 'Arroz\nHarina\nQueso\nPlátanos', actualizada: sumarDias(hoy, -2) }
    ]
  };
}

/** Convierte un valor a número entero dentro de un rango. */
function entero(valor, minimo, maximo, porDefecto) {
  const n = Math.round(Number(valor));
  if (!Number.isFinite(n)) return porDefecto;
  return Math.min(maximo, Math.max(minimo, n));
}

/** Convierte un valor a texto recortado con un largo máximo. */
function texto(valor, largo = 200) {
  return typeof valor === 'string' ? valor.trim().slice(0, largo) : '';
}

/**
 * Revisa y limpia datos que vienen de localStorage o de un archivo importado.
 * Descarta lo que no tenga el formato correcto. Lanza un error si el archivo
 * no parece ser del organizador.
 */
function validarDatos(entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    throw new Error('El archivo no tiene el formato del organizador.');
  }
  const secciones = ['rutinas', 'tareas', 'metas', 'inventario', 'notas'];
  if (!secciones.some((s) => Array.isArray(entrada[s]))) {
    throw new Error('El archivo no tiene rutinas, tareas, metas, inventario ni notas.');
  }
  const lista = (nombre) => (Array.isArray(entrada[nombre]) ? entrada[nombre] : [])
    .filter((x) => x && typeof x === 'object');
  const id = (x) => (typeof x.id === 'string' && x.id ? x.id.slice(0, 40) : nuevoId());
  const hoy = hoyISO();

  return {
    version: 1,
    rutinas: lista('rutinas').map((r) => {
      const hechas = {};
      if (r.hechas && typeof r.hechas === 'object') {
        Object.keys(r.hechas).forEach((f) => { if (esFechaValida(f) && r.hechas[f] === true) hechas[f] = true; });
      }
      const dias = Array.isArray(r.dias) ? [...new Set(r.dias.map(Number).filter((d) => d >= 0 && d <= 6))] : [];
      const frecuencia = r.frecuencia === 'semanal' && dias.length ? 'semanal' : 'diaria';
      return { id: id(r), nombre: texto(r.nombre, 120), frecuencia, dias: frecuencia === 'semanal' ? dias.sort() : [], hechas };
    }).filter((r) => r.nombre),

    tareas: lista('tareas').map((t) => ({
      id: id(t),
      titulo: texto(t.titulo, 160),
      proyecto: texto(t.proyecto, 60),
      prioridad: PRIORIDADES[t.prioridad] ? t.prioridad : 'media',
      fecha: esFechaValida(t.fecha) ? t.fecha : '',
      hecha: t.hecha === true,
      creada: esFechaValida(t.creada) ? t.creada : hoy
    })).filter((t) => t.titulo),

    metas: lista('metas').map((m) => ({
      id: id(m),
      titulo: texto(m.titulo, 120),
      descripcion: texto(m.descripcion, 400),
      fechaLimite: esFechaValida(m.fechaLimite) ? m.fechaLimite : sumarDias(hoy, 30),
      progreso: entero(m.progreso, 0, 100, 0),
      creada: esFechaValida(m.creada) ? m.creada : hoy
    })).filter((m) => m.titulo),

    inventario: lista('inventario').map((a) => ({
      id: id(a),
      articulo: texto(a.articulo, 100),
      cantidad: entero(a.cantidad, 0, 999999, 0),
      unidad: texto(a.unidad, 30),
      minimo: entero(a.minimo, 0, 999999, 0)
    })).filter((a) => a.articulo),

    notas: lista('notas').map((n) => ({
      id: id(n),
      titulo: texto(n.titulo, 120),
      texto: texto(n.texto, 5000),
      actualizada: esFechaValida(n.actualizada) ? n.actualizada : hoy
    })).filter((n) => n.titulo || n.texto)
  };
}

/** Lee los datos guardados. La primera vez carga el ejemplo. */
function cargarDatos() {
  let guardado = null;
  try {
    guardado = localStorage.getItem(CLAVE_DATOS);
  } catch (e) {
    console.warn('No se puede leer localStorage:', e);
  }
  if (guardado === null) return datosEjemplo(); // primera visita
  try {
    return validarDatos(JSON.parse(guardado));
  } catch (e) {
    console.warn('Datos guardados dañados, se empieza vacío:', e);
    return datosVacios();
  }
}

/** Guarda todo en localStorage. Se llama después de cada cambio. */
function guardarDatos() {
  // Borra registros de rutinas de hace más de un año para no llenar el almacenamiento
  const limite = sumarDias(hoyISO(), -400);
  datos.rutinas.forEach((r) => {
    Object.keys(r.hechas).forEach((f) => { if (f < limite) delete r.hechas[f]; });
  });
  try {
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
  } catch (e) {
    avisar('No se pudo guardar. Revisa el espacio del navegador.');
  }
}

/** Todos los datos de la app viven en esta variable. */
let datos = cargarDatos();

/* =========================================================
   3. CÁLCULOS
   ========================================================= */

/** ¿Le toca a esta rutina el día indicado? */
function tocaRutina(rutina, iso) {
  if (rutina.frecuencia === 'diaria') return true;
  return rutina.dias.includes(deISO(iso).getDay());
}

/**
 * Racha: cuántas veces seguidas se cumplió la rutina en los días que tocaba.
 * Si hoy toca y todavía no se marca, la racha cuenta desde ayer.
 */
function rachaRutina(rutina) {
  let dia = hoyISO();
  if (tocaRutina(rutina, dia) && !rutina.hechas[dia]) dia = sumarDias(dia, -1);
  let racha = 0;
  for (let i = 0; i < 400; i++) {
    if (tocaRutina(rutina, dia)) {
      if (!rutina.hechas[dia]) break;
      racha++;
    }
    dia = sumarDias(dia, -1);
  }
  return racha;
}

/** Texto de los días de una rutina: "Todos los días" o "Lun, Mié, Vie". */
function textoFrecuencia(rutina) {
  if (rutina.frecuencia === 'diaria') return 'Todos los días';
  // Ordena de lunes a domingo, como se acostumbra en español
  const orden = [1, 2, 3, 4, 5, 6, 0];
  return orden.filter((d) => rutina.dias.includes(d)).map((d) => DIAS_CORTOS[d]).join(', ');
}

/** Estado de una meta: días que faltan, si va a buen ritmo, etc. */
function estadoMeta(meta) {
  const hoy = hoyISO();
  const faltan = diasEntre(hoy, meta.fechaLimite);
  const total = Math.max(1, diasEntre(meta.creada, meta.fechaLimite));
  const pasados = Math.min(total, Math.max(0, diasEntre(meta.creada, hoy)));
  const tiempoPct = Math.round((pasados / total) * 100); // % del tiempo que ya pasó

  if (meta.progreso >= 100) {
    return { faltan, clase: 'exito', titulo: '¡Lograda!', detalle: 'Meta cumplida', ritmo: 'Lograda' };
  }
  let titulo;
  let detalle;
  if (faltan > 0) {
    titulo = plural(faltan, 'día', 'días');
    detalle = `faltan · fecha límite: ${fechaCorta(meta.fechaLimite)}`;
  } else if (faltan === 0) {
    titulo = 'Hoy';
    detalle = 'es la fecha límite';
  } else {
    titulo = plural(-faltan, 'día', 'días');
    detalle = `de retraso · venció el ${fechaCorta(meta.fechaLimite)}`;
  }
  let clase = 'exito';
  let ritmo = 'A buen ritmo';
  if (faltan < 0) {
    clase = 'peligro';
    ritmo = 'Vencida';
  } else if (meta.progreso < tiempoPct) {
    clase = 'alerta';
    ritmo = 'Atrasada';
  }
  return { faltan, clase, titulo, detalle, ritmo, tiempoPct };
}

/** Ordena tareas: pendientes primero, luego por fecha (sin fecha al final) y prioridad. */
function ordenarTareas(a, b) {
  if (a.hecha !== b.hecha) return a.hecha ? 1 : -1;
  if (a.fecha !== b.fecha) {
    if (!a.fecha) return 1;
    if (!b.fecha) return -1;
    return a.fecha < b.fecha ? -1 : 1;
  }
  return ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad];
}

/** ¿El artículo está por acabarse? */
function estaBajo(articulo) {
  return articulo.minimo > 0 ? articulo.cantidad <= articulo.minimo : articulo.cantidad === 0;
}

/** Lista de proyectos usados en las tareas, sin repetir. */
function listaProyectos() {
  return [...new Set(datos.tareas.map((t) => t.proyecto).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'));
}

/* =========================================================
   4. DIBUJAR CADA SECCIÓN
   ========================================================= */

/** Botones de editar y borrar que se repiten en todas las secciones. */
function botonesEditar(tipo, id, nombre) {
  return `
    <button class="mini" type="button" data-accion="editar" data-tipo="${tipo}" data-id="${esc(id)}" aria-label="Editar ${esc(nombre)}" title="Editar">✏️</button>
    <button class="mini" type="button" data-accion="borrar" data-tipo="${tipo}" data-id="${esc(id)}" aria-label="Borrar ${esc(nombre)}" title="Borrar">🗑️</button>`;
}

/** Mensaje cuando una lista está vacía. */
function vacio(mensaje, etiqueta = 'li') {
  return `<${etiqueta} class="vacio">${mensaje}</${etiqueta}>`;
}

/** Fila de una rutina (se usa en Rutinas y en el Inicio). */
function htmlRutina(rutina, completa) {
  const hoy = hoyISO();
  const toca = tocaRutina(rutina, hoy);
  const hecha = Boolean(rutina.hechas[hoy]);
  const racha = rachaRutina(rutina);

  // Cuadritos de los últimos 7 días (de más antiguo a hoy)
  let semana = '';
  if (completa) {
    for (let i = 6; i >= 0; i--) {
      const dia = sumarDias(hoy, -i);
      const letra = DIAS_LETRA[deISO(dia).getDay()];
      let clase = 'libre';
      let estado = 'no tocaba';
      if (tocaRutina(rutina, dia)) {
        if (rutina.hechas[dia]) { clase = 'si'; estado = 'hecha'; }
        else if (i > 0) { clase = 'no'; estado = 'no hecha'; }
        else { clase = ''; estado = 'pendiente'; }
      }
      semana += `<span class="dia ${clase}" title="${esc(fechaCorta(dia))}: ${estado}">${letra}</span>`;
    }
    semana = `<span class="semana" aria-label="Últimos 7 días">${semana}</span>`;
  }

  const textoRacha = racha > 0 ? `<span>🔥 ${plural(racha, 'vez seguida', 'veces seguidas')}</span>` : '';
  const noToca = !toca ? '<span class="etiqueta">Hoy no toca</span>' : '';

  return `
    <li class="fila ${hecha ? 'hecha' : ''}">
      <input class="check" type="checkbox" data-accion="marcar-rutina" data-id="${esc(rutina.id)}"
        ${hecha ? 'checked' : ''} ${toca ? '' : 'disabled'} aria-label="Marcar ${esc(rutina.nombre)} como hecha hoy">
      <div class="fila-texto">
        <span class="fila-titulo">${esc(rutina.nombre)}</span>
        <span class="fila-detalle">
          <span>${esc(textoFrecuencia(rutina))}</span>${textoRacha}${noToca}
        </span>
      </div>
      ${completa ? `${semana}<div class="acciones">${botonesEditar('rutina', rutina.id, rutina.nombre)}</div>` : ''}
    </li>`;
}

/** Fila de una tarea (se usa en Tareas y en el Inicio). */
function htmlTarea(tarea, completa) {
  const hoy = hoyISO();
  let fecha = '';
  if (tarea.fecha) {
    const vencida = !tarea.hecha && tarea.fecha < hoy;
    const clase = vencida ? 'texto-peligro' : (tarea.fecha === hoy && !tarea.hecha ? 'texto-alerta' : '');
    fecha = `<span class="${clase}">📅 ${esc(fechaRelativa(tarea.fecha))}${vencida ? ' (vencida)' : ''}</span>`;
  }
  const proyecto = tarea.proyecto ? `<span class="etiqueta">${esc(tarea.proyecto)}</span>` : '';
  const prioridad = `<span class="etiqueta etiqueta-${tarea.prioridad}">${PRIORIDADES[tarea.prioridad]}</span>`;

  return `
    <li class="fila ${tarea.hecha ? 'hecha' : ''}">
      <input class="check" type="checkbox" data-accion="marcar-tarea" data-id="${esc(tarea.id)}"
        ${tarea.hecha ? 'checked' : ''} aria-label="Marcar ${esc(tarea.titulo)} como hecha">
      <div class="fila-texto">
        <span class="fila-titulo">${esc(tarea.titulo)}</span>
        <span class="fila-detalle">${proyecto}${prioridad}${fecha}</span>
      </div>
      ${completa ? `<div class="acciones">${botonesEditar('tarea', tarea.id, tarea.titulo)}</div>` : ''}
    </li>`;
}

/* ---------- Inicio ---------- */
function dibujarInicio() {
  const hoy = hoyISO();
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  $('saludo').textContent = saludo;
  $('fecha-hoy').textContent = fechaLarga(hoy);

  // Datos para el resumen
  const rutinasHoy = datos.rutinas.filter((r) => tocaRutina(r, hoy));
  const rutinasHechas = rutinasHoy.filter((r) => r.hechas[hoy]).length;
  const tareasHoy = datos.tareas.filter((t) => !t.hecha && t.fecha && t.fecha <= hoy).sort(ordenarTareas);
  const metasActivas = datos.metas.filter((m) => m.progreso < 100);
  const bajos = datos.inventario.filter(estaBajo);

  $('resumen').innerHTML = `
    <a class="dato" href="#rutinas"><span class="dato-numero">${rutinasHechas}/${rutinasHoy.length}</span><span class="dato-texto">rutinas hechas hoy</span></a>
    <a class="dato" href="#tareas"><span class="dato-numero">${tareasHoy.length}</span><span class="dato-texto">tareas para hoy o vencidas</span></a>
    <a class="dato" href="#metas"><span class="dato-numero">${metasActivas.length}</span><span class="dato-texto">metas en camino</span></a>
    <a class="dato" href="#inventario"><span class="dato-numero">${bajos.length}</span><span class="dato-texto">artículos por acabarse</span></a>`;

  $('inicio-rutinas').innerHTML = rutinasHoy.length
    ? rutinasHoy.map((r) => htmlRutina(r, false)).join('')
    : vacio('Hoy no tienes rutinas. <a href="#rutinas">Crea una</a>.');

  $('inicio-tareas').innerHTML = tareasHoy.length
    ? tareasHoy.map((t) => htmlTarea(t, false)).join('')
    : vacio('Nada pendiente para hoy. 🎉');

  // Las 3 metas sin lograr con la fecha límite más cercana
  const cercanas = [...metasActivas].sort((a, b) => (a.fechaLimite < b.fechaLimite ? -1 : 1)).slice(0, 3);
  $('inicio-metas').innerHTML = cercanas.length
    ? cercanas.map((m) => {
      const e = estadoMeta(m);
      return `
        <div class="meta-corta">
          <div class="meta-corta-cabecera">
            <strong>${esc(m.titulo)}</strong>
            <span class="${e.faltan < 0 ? 'texto-peligro' : ''}">${e.faltan > 0 ? `Faltan ${esc(e.titulo)}` : e.faltan < 0 ? `${esc(e.titulo)} de retraso` : 'Vence hoy'}</span>
          </div>
          <div class="barra" role="progressbar" aria-valuenow="${m.progreso}" aria-valuemin="0" aria-valuemax="100" aria-label="Avance de ${esc(m.titulo)}">
            <div class="barra-relleno" style="width:${m.progreso}%"></div>
          </div>
        </div>`;
    }).join('')
    : `<p class="vacio">No tienes metas activas. <a href="#metas">Ponte una</a>.</p>`;

  $('inicio-inventario').innerHTML = bajos.length
    ? bajos.map((a) => `
      <li class="fila">
        <div class="fila-texto"><span class="fila-titulo">${esc(a.articulo)}</span></div>
        <span class="etiqueta ${a.cantidad === 0 ? 'etiqueta-peligro' : 'etiqueta-alerta'}">${a.cantidad === 0 ? 'Se acabó' : `Quedan ${a.cantidad} ${esc(a.unidad)}`}</span>
      </li>`).join('')
    : vacio('Tienes de todo. 👍');
}

/* ---------- Rutinas ---------- */
function dibujarRutinas() {
  const hoy = hoyISO();
  // Primero las que tocan hoy y no están hechas
  const orden = [...datos.rutinas].sort((a, b) => {
    const pa = tocaRutina(a, hoy) ? (a.hechas[hoy] ? 1 : 0) : 2;
    const pb = tocaRutina(b, hoy) ? (b.hechas[hoy] ? 1 : 0) : 2;
    return pa - pb;
  });
  $('lista-rutinas').innerHTML = orden.length
    ? orden.map((r) => htmlRutina(r, true)).join('')
    : vacio('Todavía no tienes rutinas. Toca "+ Nueva rutina" para crear la primera.');
}

/* ---------- Tareas ---------- */
function dibujarTareas() {
  // Lista de proyectos para el filtro (se conserva lo que estaba elegido)
  const selector = $('filtro-proyecto');
  const elegido = selector.value || 'todos';
  const proyectos = listaProyectos();
  selector.innerHTML = '<option value="todos">Todos</option><option value="sin">Sin proyecto</option>'
    + proyectos.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
  selector.value = [...selector.options].some((o) => o.value === elegido) ? elegido : 'todos';

  const estado = $('filtro-estado').value;
  const lista = datos.tareas
    .filter((t) => (selector.value === 'todos' ? true : selector.value === 'sin' ? !t.proyecto : t.proyecto === selector.value))
    .filter((t) => (estado === 'todas' ? true : estado === 'hechas' ? t.hecha : !t.hecha))
    .sort(ordenarTareas);

  const mensaje = datos.tareas.length
    ? 'No hay tareas con estos filtros.'
    : 'Todavía no tienes tareas. Toca "+ Nueva tarea" para crear la primera.';
  $('lista-tareas').innerHTML = lista.length ? lista.map((t) => htmlTarea(t, true)).join('') : vacio(mensaje);
}

/* ---------- Metas ---------- */
function dibujarMetas() {
  // Primero las que no se han logrado, ordenadas por fecha límite
  const lista = [...datos.metas].sort((a, b) => {
    if ((a.progreso >= 100) !== (b.progreso >= 100)) return a.progreso >= 100 ? 1 : -1;
    return a.fechaLimite < b.fechaLimite ? -1 : 1;
  });

  $('lista-metas').innerHTML = lista.length
    ? lista.map((m) => {
      const e = estadoMeta(m);
      const lograda = m.progreso >= 100;
      return `
        <article class="meta ${lograda ? 'lograda' : ''}">
          <div class="meta-cabecera">
            <h3>${esc(m.titulo)}</h3>
            <div class="acciones">${botonesEditar('meta', m.id, m.titulo)}</div>
          </div>
          ${m.descripcion ? `<p class="meta-descripcion">${esc(m.descripcion)}</p>` : ''}
          <div class="meta-dias ${e.faltan < 0 && !lograda ? 'texto-peligro' : ''}">${esc(e.titulo)}<small>${esc(e.detalle)}</small></div>
          <div class="barra" role="progressbar" aria-valuenow="${m.progreso}" aria-valuemin="0" aria-valuemax="100" aria-label="Avance de ${esc(m.titulo)}">
            <div class="barra-relleno" style="width:${m.progreso}%"></div>
          </div>
          <div class="meta-pie">
            <span><strong>${m.progreso}%</strong> de avance <span class="etiqueta etiqueta-${e.clase}">${e.ritmo}</span></span>
            <span class="acciones">
              <button class="mini mini-borde" type="button" data-accion="meta-menos" data-id="${esc(m.id)}" aria-label="Restar 10% a ${esc(m.titulo)}">−10</button>
              <button class="mini mini-borde" type="button" data-accion="meta-mas" data-id="${esc(m.id)}" aria-label="Sumar 10% a ${esc(m.titulo)}">+10</button>
            </span>
          </div>
        </article>`;
    }).join('')
    : vacio('Todavía no tienes metas. Ejemplo: "Tener mi propia moto" antes de fin de año.', 'p');
}

/* ---------- Inventario ---------- */
function dibujarInventario() {
  const busqueda = $('buscar-inventario').value.trim().toLowerCase();
  const lista = datos.inventario
    .filter((a) => a.articulo.toLowerCase().includes(busqueda))
    .sort((a, b) => a.articulo.localeCompare(b.articulo, 'es'));

  const mensaje = datos.inventario.length
    ? 'No se encontró ese artículo.'
    : 'Tu inventario está vacío. Toca "+ Nuevo artículo" para agregar algo.';

  $('lista-inventario').innerHTML = lista.length
    ? lista.map((a) => {
      const bajo = estaBajo(a);
      const aviso = bajo ? `<span class="etiqueta ${a.cantidad === 0 ? 'etiqueta-peligro' : 'etiqueta-alerta'}">${a.cantidad === 0 ? 'Se acabó' : 'Por acabarse'}</span>` : '';
      const minimo = a.minimo > 0 ? `<span>Mínimo: ${a.minimo}</span>` : '';
      return `
        <li class="fila ${bajo ? 'bajo' : ''}">
          <div class="fila-texto">
            <span class="fila-titulo">${esc(a.articulo)}</span>
            <span class="fila-detalle">${a.unidad ? `<span>${esc(a.unidad)}</span>` : ''}${minimo}${aviso}</span>
          </div>
          <div class="cantidad">
            <button class="mini mini-borde" type="button" data-accion="cantidad-menos" data-id="${esc(a.id)}" aria-label="Restar uno a ${esc(a.articulo)}">−</button>
            <span class="cantidad-numero" aria-label="Cantidad">${a.cantidad}</span>
            <button class="mini mini-borde" type="button" data-accion="cantidad-mas" data-id="${esc(a.id)}" aria-label="Sumar uno a ${esc(a.articulo)}">+</button>
          </div>
          <div class="acciones">${botonesEditar('articulo', a.id, a.articulo)}</div>
        </li>`;
    }).join('')
    : vacio(mensaje);
}

/* ---------- Notas ---------- */
function dibujarNotas() {
  const busqueda = $('buscar-notas').value.trim().toLowerCase();
  const lista = datos.notas
    .filter((n) => `${n.titulo} ${n.texto}`.toLowerCase().includes(busqueda))
    .sort((a, b) => (a.actualizada < b.actualizada ? 1 : a.actualizada > b.actualizada ? -1 : 0));

  const mensaje = datos.notas.length
    ? 'Ninguna nota tiene ese texto.'
    : 'Todavía no tienes notas. Toca "+ Nueva nota" para escribir la primera.';

  $('lista-notas').innerHTML = lista.length
    ? lista.map((n) => `
      <article class="nota">
        ${n.titulo ? `<h3>${esc(n.titulo)}</h3>` : ''}
        ${n.texto ? `<p class="nota-texto">${esc(n.texto)}</p>` : ''}
        <div class="nota-pie">
          <span>${esc(fechaRelativa(n.actualizada))}</span>
          <span class="acciones">${botonesEditar('nota', n.id, n.titulo || 'nota')}</span>
        </div>
      </article>`).join('')
    : vacio(mensaje, 'p');
}

/** Vuelve a dibujar todo. Es rápido porque son pocos datos. */
function dibujarTodo() {
  dibujarInicio();
  dibujarRutinas();
  dibujarTareas();
  dibujarMetas();
  dibujarInventario();
  dibujarNotas();
}

/* =========================================================
   5. FORMULARIOS (AGREGAR Y EDITAR)
   Cada tipo describe sus campos; la función abrirFormulario
   construye la ventana a partir de esta descripción.
   ========================================================= */

const FORMULARIOS = {
  rutina: {
    nombre: 'rutina',
    lista: 'rutinas',
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'text', requerido: true, ayuda: 'Ej.: Tomar 2 litros de agua' },
      { clave: 'frecuencia', etiqueta: '¿Cada cuánto?', tipo: 'select', opciones: [['diaria', 'Todos los días'], ['semanal', 'Algunos días de la semana']] },
      { clave: 'dias', etiqueta: 'Días', tipo: 'dias' }
    ]
  },
  tarea: {
    nombre: 'tarea',
    lista: 'tareas',
    campos: [
      { clave: 'titulo', etiqueta: 'Tarea', tipo: 'text', requerido: true, ayuda: 'Ej.: Entregar el informe' },
      { clave: 'proyecto', etiqueta: 'Proyecto (opcional)', tipo: 'text', sugerencias: true, ayuda: 'Escribe uno nuevo o elige uno que ya tengas' },
      { clave: 'prioridad', etiqueta: 'Prioridad', tipo: 'select', opciones: [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']] },
      { clave: 'fecha', etiqueta: 'Fecha (opcional)', tipo: 'date' }
    ]
  },
  meta: {
    nombre: 'meta',
    lista: 'metas',
    campos: [
      { clave: 'titulo', etiqueta: 'Meta', tipo: 'text', requerido: true, ayuda: 'Ej.: Tener mi propia moto' },
      { clave: 'descripcion', etiqueta: 'Descripción (opcional)', tipo: 'textarea' },
      { clave: 'fechaLimite', etiqueta: 'Fecha límite', tipo: 'date', requerido: true },
      { clave: 'progreso', etiqueta: 'Avance', tipo: 'rango' }
    ]
  },
  articulo: {
    nombre: 'artículo',
    lista: 'inventario',
    campos: [
      { clave: 'articulo', etiqueta: 'Artículo', tipo: 'text', requerido: true, ayuda: 'Ej.: Arroz' },
      { clave: 'cantidad', etiqueta: 'Cantidad', tipo: 'number' },
      { clave: 'unidad', etiqueta: 'Unidad (opcional)', tipo: 'text', ayuda: 'Ej.: kg, litros, paquetes' },
      { clave: 'minimo', etiqueta: 'Avisarme cuando queden (opcional)', tipo: 'number', ayuda: 'Si la cantidad llega a este número, sale en "Por acabarse"' }
    ]
  },
  nota: {
    nombre: 'nota',
    lista: 'notas',
    campos: [
      { clave: 'titulo', etiqueta: 'Título', tipo: 'text' },
      { clave: 'texto', etiqueta: 'Texto', tipo: 'textarea', filas: 8 }
    ]
  }
};

/** Valores con los que empieza un formulario nuevo. */
function valoresNuevos(tipo) {
  const hoy = hoyISO();
  switch (tipo) {
    case 'rutina': return { nombre: '', frecuencia: 'diaria', dias: [] };
    case 'tarea': return { titulo: '', proyecto: '', prioridad: 'media', fecha: '' };
    case 'meta': return { titulo: '', descripcion: '', fechaLimite: sumarDias(hoy, 30), progreso: 0 };
    case 'articulo': return { articulo: '', cantidad: 1, unidad: '', minimo: 0 };
    case 'nota': return { titulo: '', texto: '' };
    default: return {};
  }
}

/** Qué se está editando en la ventana abierta. */
let edicion = { tipo: null, id: null };

/** Crea un elemento HTML con atributos. */
function crear(etiqueta, atributos = {}, contenido = '') {
  const el = document.createElement(etiqueta);
  Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v));
  if (contenido) el.textContent = contenido;
  return el;
}

/** Construye un campo del formulario según su tipo. */
function crearCampo(campo, valor) {
  const caja = crear('div', { class: 'campo', 'data-campo': campo.clave });
  const idCampo = `campo-${campo.clave}`;

  if (campo.tipo === 'dias') {
    // Botones para elegir los días de la semana (empieza en lunes)
    caja.appendChild(crear('span', {}, campo.etiqueta));
    const grupo = crear('div', { class: 'selector-dias', role: 'group', 'aria-label': 'Días de la semana' });
    [1, 2, 3, 4, 5, 6, 0].forEach((d) => {
      const etiqueta = crear('label');
      const casilla = crear('input', { type: 'checkbox', name: 'dias', value: String(d) });
      casilla.checked = Array.isArray(valor) && valor.includes(d);
      etiqueta.append(casilla, crear('span', {}, DIAS_CORTOS[d]));
      grupo.appendChild(etiqueta);
    });
    caja.appendChild(grupo);
    return caja;
  }

  caja.appendChild(crear('label', { for: idCampo }, campo.etiqueta));
  let control;

  if (campo.tipo === 'select') {
    control = crear('select', { id: idCampo, name: campo.clave });
    campo.opciones.forEach(([v, t]) => control.appendChild(crear('option', { value: v }, t)));
    control.value = valor;
  } else if (campo.tipo === 'textarea') {
    control = crear('textarea', { id: idCampo, name: campo.clave, rows: String(campo.filas || 3) });
    control.value = valor ?? '';
  } else if (campo.tipo === 'rango') {
    const fila = crear('div', { class: 'campo-rango' });
    control = crear('input', { id: idCampo, name: campo.clave, type: 'range', min: '0', max: '100', step: '5' });
    control.value = valor;
    const salida = crear('output', { for: idCampo }, `${valor}%`);
    control.addEventListener('input', () => { salida.textContent = `${control.value}%`; });
    fila.append(control, salida);
    caja.appendChild(fila);
    return caja;
  } else {
    control = crear('input', { id: idCampo, name: campo.clave, type: campo.tipo });
    if (campo.tipo === 'number') {
      control.min = '0';
      control.step = '1';
      control.inputMode = 'numeric';
    }
    if (campo.tipo === 'text') control.maxLength = 160;
    if (campo.sugerencias) {
      // Lista de proyectos existentes para elegir rápido
      const lista = crear('datalist', { id: `${idCampo}-lista` });
      listaProyectos().forEach((p) => lista.appendChild(crear('option', { value: p })));
      control.setAttribute('list', lista.id);
      caja.appendChild(lista);
    }
    control.value = valor ?? '';
  }
  if (campo.requerido) control.required = true;
  if (campo.ayuda) control.setAttribute('aria-describedby', `${idCampo}-ayuda`);
  caja.appendChild(control);
  if (campo.ayuda) caja.appendChild(crear('span', { class: 'campo-ayuda', id: `${idCampo}-ayuda` }, campo.ayuda));
  return caja;
}

/** Muestra u oculta los días según la frecuencia elegida (solo rutinas). */
function actualizarCampoDias() {
  const frecuencia = $('modal-form').elements.frecuencia;
  const caja = document.querySelector('[data-campo="dias"]');
  if (frecuencia && caja) caja.hidden = frecuencia.value !== 'semanal';
}

/** Abre la ventana para crear (id = null) o editar un elemento. */
function abrirFormulario(tipo, id = null) {
  const config = FORMULARIOS[tipo];
  if (!config) return;
  const existente = id ? datos[config.lista].find((x) => x.id === id) : null;
  if (id && !existente) return;

  edicion = { tipo, id };
  const valores = existente ? { ...existente } : valoresNuevos(tipo);

  $('modal-titulo').textContent = `${existente ? 'Editar' : 'Nueva'} ${config.nombre}`
    .replace('Nueva artículo', 'Nuevo artículo');
  $('modal-error').textContent = '';
  const contenedor = $('modal-campos');
  contenedor.innerHTML = '';
  config.campos.forEach((campo) => contenedor.appendChild(crearCampo(campo, valores[campo.clave])));

  if (tipo === 'rutina') {
    $('modal-form').elements.frecuencia.addEventListener('change', actualizarCampoDias);
    actualizarCampoDias();
  }

  $('modal').showModal();
  const primero = contenedor.querySelector('input:not([type="checkbox"]), textarea, select');
  if (primero) primero.focus();
}

function cerrarFormulario() {
  $('modal').close();
  edicion = { tipo: null, id: null };
}

/** Lee el formulario, revisa los datos y guarda. */
function guardarFormulario(evento) {
  evento.preventDefault();
  const { tipo, id } = edicion;
  const config = FORMULARIOS[tipo];
  if (!config) return;
  const f = $('modal-form').elements;
  const valor = (clave) => (f[clave] ? f[clave].value.trim() : '');
  const error = (mensaje) => { $('modal-error').textContent = mensaje; };
  let nuevo;

  if (tipo === 'rutina') {
    const dias = [...document.querySelectorAll('input[name="dias"]:checked')].map((c) => Number(c.value)).sort();
    if (!valor('nombre')) return error('Escribe el nombre de la rutina.');
    if (valor('frecuencia') === 'semanal' && dias.length === 0) return error('Elige al menos un día.');
    nuevo = { nombre: valor('nombre'), frecuencia: valor('frecuencia'), dias: valor('frecuencia') === 'semanal' ? dias : [] };
  } else if (tipo === 'tarea') {
    if (!valor('titulo')) return error('Escribe la tarea.');
    if (valor('fecha') && !esFechaValida(valor('fecha'))) return error('La fecha no es válida.');
    nuevo = { titulo: valor('titulo'), proyecto: valor('proyecto'), prioridad: valor('prioridad'), fecha: valor('fecha') };
  } else if (tipo === 'meta') {
    if (!valor('titulo')) return error('Escribe tu meta.');
    if (!esFechaValida(valor('fechaLimite'))) return error('Elige una fecha límite.');
    nuevo = { titulo: valor('titulo'), descripcion: valor('descripcion'), fechaLimite: valor('fechaLimite'), progreso: entero(valor('progreso'), 0, 100, 0) };
  } else if (tipo === 'articulo') {
    if (!valor('articulo')) return error('Escribe el nombre del artículo.');
    nuevo = {
      articulo: valor('articulo'),
      cantidad: entero(valor('cantidad'), 0, 999999, 0),
      unidad: valor('unidad'),
      minimo: entero(valor('minimo'), 0, 999999, 0)
    };
  } else if (tipo === 'nota') {
    if (!valor('titulo') && !valor('texto')) return error('Escribe un título o un texto.');
    nuevo = { titulo: valor('titulo'), texto: f.texto.value.trimEnd(), actualizada: hoyISO() };
  }

  const lista = datos[config.lista];
  if (id) {
    // Editar: se mezclan los datos nuevos con los que ya tenía (por ejemplo, el historial de una rutina)
    const indice = lista.findIndex((x) => x.id === id);
    if (indice >= 0) lista[indice] = { ...lista[indice], ...nuevo };
  } else {
    // Crear: se agregan los campos que solo existen al crear
    const extra = { id: nuevoId() };
    if (tipo === 'rutina') extra.hechas = {};
    if (tipo === 'tarea') { extra.hecha = false; extra.creada = hoyISO(); }
    if (tipo === 'meta') extra.creada = hoyISO();
    lista.push({ ...extra, ...nuevo });
  }

  guardarDatos();
  dibujarTodo();
  cerrarFormulario();
  const nombre = config.nombre.charAt(0).toUpperCase() + config.nombre.slice(1);
  avisar(`${nombre} guardada`.replace('Artículo guardada', 'Artículo guardado'));
}

/* =========================================================
   6. ACCIONES (CLICS, FILTROS, NAVEGACIÓN)
   ========================================================= */

/** Busca un elemento por tipo e id. */
function buscar(tipo, id) {
  const config = FORMULARIOS[tipo];
  return config ? datos[config.lista].find((x) => x.id === id) : null;
}

/** Borra un elemento después de confirmar. */
async function borrar(tipo, id) {
  const config = FORMULARIOS[tipo];
  const elemento = buscar(tipo, id);
  if (!elemento) return;
  const nombre = elemento.nombre || elemento.titulo || elemento.articulo || 'este elemento';
  if (!(await confirmar(`¿Borrar "${nombre}"? Esto no se puede deshacer.`, 'Sí, borrar'))) return;
  datos[config.lista] = datos[config.lista].filter((x) => x.id !== id);
  guardarDatos();
  dibujarTodo();
  avisar('Borrado');
}

/** Un solo "escuchador" de clics para toda la página (delegación de eventos). */
document.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-accion]');
  if (!boton) return;
  const { accion, tipo, id } = boton.dataset;

  switch (accion) {
    case 'nuevo':
      abrirFormulario(tipo);
      break;
    case 'editar':
      abrirFormulario(tipo, id);
      break;
    case 'borrar':
      borrar(tipo, id);
      break;
    case 'cerrar-modal':
      cerrarFormulario();
      break;
    case 'meta-mas':
    case 'meta-menos': {
      const meta = buscar('meta', id);
      if (!meta) return;
      const antes = meta.progreso;
      meta.progreso = entero(meta.progreso + (accion === 'meta-mas' ? 10 : -10), 0, 100, 0);
      guardarDatos();
      dibujarTodo();
      if (antes < 100 && meta.progreso === 100) avisar('¡Felicidades! Meta lograda 🎉');
      break;
    }
    case 'cantidad-mas':
    case 'cantidad-menos': {
      const articulo = buscar('articulo', id);
      if (!articulo) return;
      articulo.cantidad = entero(articulo.cantidad + (accion === 'cantidad-mas' ? 1 : -1), 0, 999999, 0);
      guardarDatos();
      dibujarTodo();
      break;
    }
    default:
      break;
  }
});

/** Las casillas (rutinas y tareas) se manejan con "change". */
document.addEventListener('change', (evento) => {
  const casilla = evento.target.closest('[data-accion]');
  if (!casilla) return;
  const { accion, id } = casilla.dataset;

  if (accion === 'marcar-rutina') {
    const rutina = buscar('rutina', id);
    if (!rutina) return;
    const hoy = hoyISO();
    if (casilla.checked) rutina.hechas[hoy] = true;
    else delete rutina.hechas[hoy];
    guardarDatos();
    dibujarTodo();
  } else if (accion === 'marcar-tarea') {
    const tarea = buscar('tarea', id);
    if (!tarea) return;
    tarea.hecha = casilla.checked;
    guardarDatos();
    dibujarTodo();
    if (tarea.hecha) avisar('Tarea hecha ✔');
  }
});

/* Filtros y buscadores */
$('filtro-proyecto').addEventListener('change', dibujarTareas);
$('filtro-estado').addEventListener('change', dibujarTareas);
$('buscar-inventario').addEventListener('input', dibujarInventario);
$('buscar-notas').addEventListener('input', dibujarNotas);

/* Ventana modal */
$('modal-form').addEventListener('submit', guardarFormulario);
$('modal').addEventListener('close', () => { edicion = { tipo: null, id: null }; });
// Cerrar al tocar fuera de la ventana
$('modal').addEventListener('click', (evento) => {
  if (evento.target === $('modal')) cerrarFormulario();
});

/**
 * Navegación: cada sección tiene su dirección (#inicio, #tareas...).
 * Así funcionan los botones de atrás/adelante y al recargar sigues en la misma sección.
 */
function mostrarVista() {
  const nombre = location.hash.replace('#', '');
  const vista = VISTAS.includes(nombre) ? nombre : 'inicio';
  document.querySelectorAll('.vista').forEach((s) => { s.hidden = s.dataset.vista !== vista; });
  document.querySelectorAll('.menu-enlace').forEach((a) => {
    const activo = a.dataset.vista === vista;
    a.classList.toggle('activo', activo);
    if (activo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (vista === 'inicio') dibujarInicio(); // actualiza el saludo y la fecha
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', mostrarVista);

/* =========================================================
   7. AJUSTES: TEMA, EXPORTAR, IMPORTAR, BORRAR
   ========================================================= */

function aplicarTema(tema) {
  document.documentElement.setAttribute('data-tema', tema);
  const boton = $('boton-tema');
  boton.textContent = tema === 'oscuro' ? '☀️' : '🌙';
  boton.setAttribute('aria-label', tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', tema === 'oscuro' ? '#1a2232' : '#2f5fe0');
}

$('boton-tema').addEventListener('click', () => {
  const nuevo = document.documentElement.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro';
  aplicarTema(nuevo);
  try { localStorage.setItem(CLAVE_TEMA, nuevo); } catch (e) { /* sin almacenamiento: solo dura esta visita */ }
});

/** Descarga todos los datos como archivo JSON. */
$('boton-exportar').addEventListener('click', () => {
  const contenido = JSON.stringify({ ...datos, exportado: new Date().toISOString() }, null, 2);
  const archivo = new Blob([contenido], { type: 'application/json' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = `organizador-${hoyISO()}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  avisar('Datos exportados');
});

/** Lee un archivo JSON exportado antes y reemplaza los datos actuales. */
$('archivo-importar').addEventListener('change', (evento) => {
  const archivo = evento.target.files[0];
  evento.target.value = ''; // permite volver a elegir el mismo archivo
  if (!archivo) return;
  if (archivo.size > 5 * 1024 * 1024) {
    avisar('El archivo es demasiado grande.');
    return;
  }
  const lector = new FileReader();
  lector.onload = async () => {
    try {
      const nuevos = validarDatos(JSON.parse(lector.result));
      const total = nuevos.rutinas.length + nuevos.tareas.length + nuevos.metas.length + nuevos.inventario.length + nuevos.notas.length;
      if (!(await confirmar(`El archivo tiene ${total} elementos. ¿Reemplazar tus datos actuales con los del archivo?`, 'Sí, importar'))) return;
      datos = nuevos;
      guardarDatos();
      dibujarTodo();
      avisar('Datos importados');
    } catch (e) {
      avisar(`No se pudo importar: ${e instanceof SyntaxError ? 'el archivo no es un JSON válido.' : e.message}`, 5000);
    }
  };
  lector.onerror = () => avisar('No se pudo leer el archivo.', 5000);
  lector.readAsText(archivo);
});

$('boton-ejemplo').addEventListener('click', async () => {
  if (!(await confirmar('¿Reemplazar tus datos con los de ejemplo? Exporta primero si quieres guardarlos.', 'Sí, cargar ejemplo'))) return;
  datos = datosEjemplo();
  guardarDatos();
  dibujarTodo();
  avisar('Ejemplo cargado');
});

$('boton-borrar-todo').addEventListener('click', async () => {
  if (!(await confirmar('¿Borrar TODOS tus datos? Esto no se puede deshacer.', 'Sí, borrar todo'))) return;
  datos = datosVacios();
  guardarDatos();
  dibujarTodo();
  avisar('Todo borrado');
});

/* =========================================================
   8. ARRANQUE
   ========================================================= */

aplicarTema(document.documentElement.getAttribute('data-tema') || 'claro');
guardarDatos(); // la primera visita guarda el ejemplo, así no vuelve a aparecer
dibujarTodo();
mostrarVista();

// Si la app queda abierta y cambia el día, se actualiza sola
let diaActual = hoyISO();
setInterval(() => {
  if (hoyISO() !== diaActual) {
    diaActual = hoyISO();
    dibujarTodo();
  }
}, 60 * 1000);
