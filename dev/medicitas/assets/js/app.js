/* =========================================================
   MEDICITAS WEB - Comportamiento de la maqueta
   Maquetación GA5-220501095-AA1-EV04
   Nota: es una maqueta navegable. Los datos son de ejemplo y
   se guardan solo en memoria; en el desarrollo real vendrán
   de la API REST y de la base de datos citas_medicas_db.
   ========================================================= */
'use strict';

/* ---------- Datos de ejemplo (simulan la base de datos) ---------- */
const PACIENTES = {
  '1234567890': { nombre: 'Juan Pérez', citas: ['25/10/2026 10:00 a. m. - Atendida', '05/11/2026 10:00 a. m. - Programada'] },
  '52345678':   { nombre: 'Ana María Rojas', citas: ['05/11/2026 08:00 a. m. - Atendida'] },
  '1098765432': { nombre: 'Sofía Herrera', citas: ['05/11/2026 11:00 a. m. - Cancelada'] }
};

const MEDICOS = [
  { nombre: 'Dr. Carlos Gómez', especialidad: 'Medicina general' },
  { nombre: 'Dr. Jorge Silva', especialidad: 'Medicina general' },
  { nombre: 'Dra. Paula Ríos', especialidad: 'Pediatría' },
  { nombre: 'Dra. Laura Castro', especialidad: 'Cardiología' },
  { nombre: 'Dr. Mateo Vargas', especialidad: 'Dermatología' }
];

const CITAS_PROGRAMADAS = [
  { codigo: 'CIT-2026-0148', documento: '1234567890', paciente: 'Juan Pérez', fecha: '12/11/2026', hora: '10:00 a. m.', medico: 'Dr. Carlos Gómez', consultorio: '101', estado: 'Programada' },
  { codigo: 'CIT-2026-0152', documento: '1234567890', paciente: 'Juan Pérez', fecha: '20/11/2026', hora: '03:30 p. m.', medico: 'Dra. Laura Castro', consultorio: '204', estado: 'Programada' },
  { codigo: 'CIT-2026-0161', documento: '1234567890', paciente: 'Juan Pérez', fecha: '02/12/2026', hora: '08:00 a. m.', medico: 'Dr. Mateo Vargas', consultorio: '105', estado: 'Programada' }
];

/* ---------- Utilidades ---------- */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

function fechaCorta(fecha = new Date()) {
  const d = String(fecha.getDate()).padStart(2, '0');
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${fecha.getFullYear()}`;
}
function isoAFecha(iso) { // 2026-11-05 -> 05/11/2026
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
function hoyISO() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}
function textoSeleccionado(select) {
  return select && select.selectedIndex > 0 ? select.options[select.selectedIndex].text : '';
}

/** Muestra un mensaje en la región viva (aria-live) de la página. */
function anunciar(texto, tipo = 'success') {
  const zona = $('#zonaMensajes');
  if (!zona) return;
  const iconos = { success: 'bi-check-circle-fill', danger: 'bi-exclamation-triangle-fill', warning: 'bi-question-circle-fill' };
  zona.innerHTML = `
    <div class="alert alert-${tipo} alert-dismissible fade show d-flex align-items-center gap-2" role="alert">
      <i class="bi ${iconos[tipo] || iconos.success}" aria-hidden="true"></i>
      <div>${texto}</div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar mensaje"></button>
    </div>`;
  zona.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/** Valida un formulario con las reglas HTML5 + estilos de Bootstrap. */
function validar(form) {
  const ok = form.checkValidity();
  form.classList.add('was-validated');
  if (!ok) {
    const primero = form.querySelector(':invalid');
    if (primero) primero.focus();
  }
  return ok;
}

function abrirModal(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  const modal = bootstrap.Modal.getOrCreateInstance(el);
  modal.show();
  return modal;
}

/* ---------- Comportamiento común a todas las páginas ---------- */
function iniciarComun() {
  // Fecha de hoy en los títulos que la piden
  $$('[data-fecha-hoy]').forEach(el => { el.textContent = fechaCorta(); });
  // Año del pie de página
  $$('[data-anio]').forEach(el => { el.textContent = new Date().getFullYear(); });
  // No se pueden elegir fechas pasadas en los campos marcados
  $$('input[type="date"][data-desde-hoy]').forEach(el => { el.min = hoyISO(); });

  // Formularios genéricos de registro: validan y muestran mensaje de éxito
  $$('form[data-registro]').forEach(form => {
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!validar(form)) return;
      const entidad = form.dataset.registro;
      anunciar(`<strong>${entidad} registrado con éxito.</strong> Los datos quedaron guardados en el sistema.`);
      form.reset();
      form.classList.remove('was-validated');
    });
    form.addEventListener('reset', () => form.classList.remove('was-validated'));
  });

  // Formulario de ingreso (login)
  const login = $('#formIngreso');
  if (login) {
    login.addEventListener('submit', ev => {
      ev.preventDefault();
      if (validar(login)) window.location.href = 'index.html';
    });
  }
}

/* ---------- Registrar cita (RF05) ---------- */
function iniciarRegistrarCita() {
  const form = $('#formCita');
  if (!form) return;
  const doc = $('#citaDocumento');
  const nombre = $('#citaPaciente');
  const esp = $('#citaEspecialidad');
  const med = $('#citaMedico');
  let pacienteEncontrado = false;

  function buscar() {
    const valor = doc.value.trim();
    if (!valor) { doc.focus(); validar(form); return; }
    const p = PACIENTES[valor];
    if (p) {
      nombre.value = p.nombre;
      pacienteEncontrado = true;
      doc.setCustomValidity('');
      anunciar(`Paciente encontrado: <strong>${p.nombre}</strong>.`);
    } else {
      nombre.value = '';
      pacienteEncontrado = false;
      $('#docNoExiste').textContent = valor;
      $('#btnIrRegistrarPaciente').href = `pacientes-registrar.html?documento=${encodeURIComponent(valor)}`;
      abrirModal('modalNoExiste');
    }
  }
  $('#btnBuscarPaciente').addEventListener('click', buscar);
  doc.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); buscar(); } });
  doc.addEventListener('input', () => { pacienteEncontrado = false; nombre.value = ''; });

  // El médico se filtra según la especialidad (prevención de errores)
  esp.addEventListener('change', () => {
    med.innerHTML = '<option value="">Seleccione un médico</option>';
    MEDICOS.filter(m => m.especialidad === esp.value)
      .forEach(m => med.insertAdjacentHTML('beforeend', `<option>${m.nombre}</option>`));
    med.disabled = !esp.value;
  });

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    doc.setCustomValidity(pacienteEncontrado ? '' : 'Busque un paciente registrado.');
    if (!validar(form)) return;
    $('#resPaciente').textContent = nombre.value;
    $('#resMedico').textContent = `${med.value} (${esp.value})`;
    $('#resConsultorio').textContent = textoSeleccionado($('#citaConsultorio'));
    $('#resFecha').textContent = isoAFecha($('#citaFecha').value);
    $('#resHora').textContent = textoSeleccionado($('#citaHora'));
    $('#resCodigo').textContent = 'CIT-2026-' + String(Math.floor(Math.random() * 9000) + 1000);
    abrirModal('modalCitaRegistrada');
  });
  form.addEventListener('reset', () => {
    pacienteEncontrado = false;
    form.classList.remove('was-validated');
    med.disabled = true;
  });
  $('#modalCitaRegistrada').addEventListener('hidden.bs.modal', () => form.reset());
}

/* ---------- Cancelar cita (RF06) ---------- */
function iniciarCancelarCita() {
  const form = $('#formBuscarCita');
  if (!form) return;
  const cuerpo = $('#tablaCitas tbody');
  let citaSeleccionada = null;

  function pintar(lista) {
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="6" class="text-center texto-suave py-4">No hay citas programadas para ese paciente.</td></tr>';
      return;
    }
    cuerpo.innerHTML = lista.map(c => `
      <tr data-codigo="${c.codigo}">
        <td>${c.fecha}</td>
        <td>${c.hora}</td>
        <td>${c.medico}</td>
        <td>${c.consultorio}</td>
        <td><span class="estado ${c.estado === 'Cancelada' ? 'estado-cancelada' : 'estado-programada'}">
          <i class="bi ${c.estado === 'Cancelada' ? 'bi-x-circle' : 'bi-clock'}" aria-hidden="true"></i>${c.estado}</span></td>
        <td class="text-end">
          <button type="button" class="btn btn-mc-peligro btn-sm" data-cancelar="${c.codigo}" ${c.estado === 'Cancelada' ? 'disabled' : ''}
            aria-label="Cancelar la cita del ${c.fecha} a las ${c.hora} con ${c.medico}">
            <i class="bi bi-x-lg" aria-hidden="true"></i> Cancelar
          </button>
        </td>
      </tr>`).join('');
  }

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    if (!validar(form)) return;
    const documento = $('#cancDocumento').value.trim();
    const fecha = isoAFecha($('#cancFecha').value);
    const lista = CITAS_PROGRAMADAS.filter(c => c.documento === documento && (!fecha || c.fecha === fecha));
    $('#resultadoBusqueda').hidden = false;
    $('#cantidadCitas').textContent = lista.length;
    pintar(lista);
  });

  cuerpo.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-cancelar]');
    if (!btn) return;
    citaSeleccionada = CITAS_PROGRAMADAS.find(c => c.codigo === btn.dataset.cancelar);
    $('#confTexto').textContent = `la cita del ${citaSeleccionada.fecha} a las ${citaSeleccionada.hora} con ${citaSeleccionada.medico}`;
    const motivo = $('#cancMotivo');
    motivo.value = '';
    $('#formMotivo').classList.remove('was-validated');
    abrirModal('modalConfirmar');
  });

  $('#btnConfirmarCancelacion').addEventListener('click', () => {
    const fm = $('#formMotivo');
    if (!validar(fm)) return;
    citaSeleccionada.estado = 'Cancelada'; // la cita NO se borra: cambia de estado
    bootstrap.Modal.getInstance($('#modalConfirmar')).hide();
    pintar(CITAS_PROGRAMADAS.filter(c => c.documento === $('#cancDocumento').value.trim()));
    anunciar(`<strong>Cita cancelada.</strong> La cita ${citaSeleccionada.codigo} quedó en estado Cancelada.`);
  });
}

/* ---------- Registrar paciente (RF01) ---------- */
function iniciarRegistrarPaciente() {
  const form = $('#formPaciente');
  if (!form) return;
  const doc = $('#pacDocumento');
  // Si llega desde "El paciente no existe", el documento viene en la URL
  const desdeCita = new URLSearchParams(location.search).get('documento');
  if (desdeCita) {
    doc.value = desdeCita;
    anunciar(`Registre los datos del paciente con documento <strong>${desdeCita}</strong> y luego vuelva a Registrar cita.`, 'warning');
  }
  $('#pacNacimiento').max = hoyISO();
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const valor = doc.value.trim();
    doc.setCustomValidity(PACIENTES[valor] ? 'existe' : '');
    $('#pacDocumentoError').textContent = PACIENTES[valor]
      ? `El documento ${valor} ya está registrado.`
      : 'Escriba el número de documento (solo números, de 6 a 12 dígitos).';
    if (!validar(form)) return;
    PACIENTES[valor] = { nombre: `${$('#pacNombre1').value} ${$('#pacApellido1').value}`, citas: [] };
    anunciar(`<strong>Paciente registrado con éxito.</strong> <a href="citas-registrar.html" class="alert-link">Registrar una cita para este paciente</a>.`);
    form.reset();
    form.classList.remove('was-validated');
  });
}

/* ---------- Registrar consultorio (RF03) ---------- */
function iniciarRegistrarConsultorio() {
  const form = $('#formConsultorio');
  if (!form) return;
  const numero = $('#consNumero');
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const existentes = $$('#tablaConsultorios tbody tr td:first-child').map(td => td.textContent.trim());
    numero.setCustomValidity(existentes.includes(numero.value.trim()) ? 'repetido' : '');
    $('#consNumeroError').textContent = existentes.includes(numero.value.trim())
      ? `El consultorio ${numero.value} ya existe.` : 'Escriba el número del consultorio.';
    if (!validar(form)) return;
    const activo = $('#consEstado').value === 'Activo';
    $('#tablaConsultorios tbody').insertAdjacentHTML('beforeend', `
      <tr class="table-success">
        <td>${numero.value}</td><td>${$('#consPiso').value}</td><td>${$('#consDescripcion').value || '—'}</td>
        <td><span class="estado ${activo ? 'estado-activo' : 'estado-inactivo'}"><i class="bi ${activo ? 'bi-check-circle' : 'bi-slash-circle'}" aria-hidden="true"></i>${activo ? 'Activo' : 'Inactivo'}</span></td>
      </tr>`);
    anunciar(`<strong>Consultorio ${numero.value} registrado con éxito.</strong> Aparece al final de la tabla.`);
    form.reset();
    form.classList.remove('was-validated');
  });
}

/* ---------- Registrar empleado (RF04) ---------- */
function iniciarRegistrarEmpleado() {
  const clave = $('#empClave');
  const confirma = $('#empConfirmar');
  if (!clave) return;
  const revisar = () => confirma.setCustomValidity(confirma.value && confirma.value !== clave.value ? 'no coincide' : '');
  clave.addEventListener('input', revisar);
  confirma.addEventListener('input', revisar);
  $('#btnVerClave').addEventListener('click', ev => {
    const visible = clave.type === 'text';
    clave.type = visible ? 'password' : 'text';
    ev.currentTarget.setAttribute('aria-pressed', String(!visible));
    ev.currentTarget.querySelector('i').className = visible ? 'bi bi-eye' : 'bi bi-eye-slash';
  });
}

/* ---------- Registrar tratamiento (RF07) ---------- */
function iniciarRegistrarTratamiento() {
  const form = $('#formTratamiento');
  if (!form) return;
  const cuerpo = $('#tablaMedicamentos tbody');
  const plantilla = $('#plantillaFila');

  function renumerar() {
    $$('tr', cuerpo).forEach((tr, i) => {
      const sel = $('select', tr);
      const nombre = textoSeleccionado(sel) || `fila ${i + 1}`;
      $('[data-quitar]', tr).setAttribute('aria-label', `Quitar ${nombre}`);
      $$('[data-etiqueta]', tr).forEach(c => c.setAttribute('aria-label', `${c.dataset.etiqueta} del medicamento ${i + 1}`));
    });
    $('#sinMedicamentos').hidden = cuerpo.children.length > 0;
  }
  function agregar() {
    cuerpo.appendChild(plantilla.content.cloneNode(true));
    renumerar();
    $('tr:last-child select', cuerpo).focus();
  }
  $('#btnAgregarMed').addEventListener('click', agregar);
  cuerpo.addEventListener('click', ev => {
    const b = ev.target.closest('[data-quitar]');
    if (b) { b.closest('tr').remove(); renumerar(); $('#btnAgregarMed').focus(); }
  });
  cuerpo.addEventListener('change', renumerar);
  renumerar();

  // Buscar paciente y cargar sus citas
  $('#btnBuscarTrat').addEventListener('click', () => {
    const valor = $('#tratDocumento').value.trim();
    const p = PACIENTES[valor];
    const citas = $('#tratCita');
    if (!p) {
      anunciar(`El paciente con documento <strong>${valor || '(vacío)'}</strong> no existe. <a href="pacientes-registrar.html?documento=${encodeURIComponent(valor)}" class="alert-link">Registrar paciente</a>.`, 'danger');
      return;
    }
    $('#tratPaciente').value = p.nombre;
    citas.innerHTML = '<option value="">Seleccione la cita</option>' + p.citas.map(c => `<option>${c}</option>`).join('');
    citas.disabled = false;
    anunciar(`Paciente encontrado: <strong>${p.nombre}</strong>. Elija la cita asociada.`);
  });

  // La fecha de fin no puede ser anterior a la de inicio
  // Si el documento ya viene escrito, se busca al cargar la página
  if ($('#tratDocumento').value.trim()) $('#btnBuscarTrat').click();
  $('#zonaMensajes').innerHTML = '';

  const ini = $('#tratInicio'), fin = $('#tratFin');
  const revisarFechas = () => { fin.min = ini.value; fin.setCustomValidity(fin.value && ini.value && fin.value < ini.value ? 'antes' : ''); };
  ini.addEventListener('change', revisarFechas);
  fin.addEventListener('change', revisarFechas);

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    revisarFechas();
    if (!validar(form)) return;
    if (!cuerpo.children.length) {
      anunciar('Agregue al menos un medicamento al tratamiento.', 'danger');
      $('#btnAgregarMed').focus();
      return;
    }
    anunciar(`<strong>Tratamiento registrado con éxito</strong> para ${$('#tratPaciente').value} con ${cuerpo.children.length} medicamento(s).`);
  });
}

/* ---------- Arranque ---------- */
document.addEventListener('DOMContentLoaded', () => {
  iniciarComun();
  iniciarRegistrarCita();
  iniciarCancelarCita();
  iniciarRegistrarPaciente();
  iniciarRegistrarConsultorio();
  iniciarRegistrarEmpleado();
  iniciarRegistrarTratamiento();
});
