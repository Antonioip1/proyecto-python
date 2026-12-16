// Activos tecnológicos: listado con acceso a registro, edición, seguimiento y eliminación por rol.
import { API_URL } from '../../core/config.js';
import { mostrarAlerta, mostrarConfirmacion } from '../../core/modal.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading } from '../../core/ui.js';
import { loadFormularioActivo } from './formulario.js';
import { loadSeguimientoActivo } from './seguimiento.js';

export async function loadActivos() {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role === 'usuario') {
        container.innerHTML = `<div class="main-inner">
            <div class="alert alert-warning">No tienes permiso para acceder a esta sección.</div>
        </div>`;
        return;
    }

    const puedeEditar = usuario.role === 'admin' || usuario.role === 'tecnico';
    const puedeEliminar = usuario.role === 'admin';

    container.innerHTML = `<div class="main-inner">
        ${pageHeading('Inventario', 'Activos tecnológicos', 'Equipos registrados, mantenimiento y seguimiento operativo.')}

        <article class="panel">
            <div class="panel-header with-tools">
                <div>
                    <h2>Listado de activos</h2>
                    <p id="activosSubtitulo">Cargando...</p>
                </div>
                ${puedeEditar ? `
                    <div class="table-tools">
                        <button type="button" id="btnIrRegistrarActivo" class="btn btn-primary">+ Registrar activo</button>
                    </div>
                ` : ''}
            </div>
            <div id="tablaActivos">
                <div class="panel-body text-center py-4">Cargando activos...</div>
            </div>
        </article>
    </div>`;

    document.getElementById('btnIrRegistrarActivo')?.addEventListener('click', () => loadFormularioActivo(null));

    await cargarTablaActivos(puedeEditar, puedeEliminar);
}

async function cargarTablaActivos(puedeEditar, puedeEliminar) {
    const caja = document.getElementById('tablaActivos');
    const subtitulo = document.getElementById('activosSubtitulo');

    try {
        const res = await fetch(`${API_URL}/activos/`, { headers: getHeaders() });
        if (!res.ok) throw new Error('No se pudo cargar el inventario de activos');
        const data = await res.json();
        const activos = data.results || data || [];

        subtitulo.textContent = `${activos.length} ${activos.length === 1 ? 'activo registrado' : 'activos registrados'}`;

        const tieneAcciones = puedeEditar || puedeEliminar;
        const colspan = tieneAcciones ? 7 : 6;

        const filas = activos.map(a => `<tr>
            <td>${esc(a.codigo_inventario)}</td>
            <td>${esc(a.nombre)}</td>
            <td>${esc(a.categoria_nombre || '—')}</td>
            <td>${esc(a.modelo)}</td>
            <td>${esc(a.ubicacion || '—')}</td>
            <td><span class="pill">${esc(a.estado_display)}</span></td>
            ${tieneAcciones ? `<td>
                <div class="d-flex gap-2 flex-wrap">
                    ${puedeEditar ? `<button type="button" class="btn-club" data-seguimiento-activo="${a.id}">Seguimiento</button>` : ''}
                    ${puedeEditar ? `<button type="button" class="btn-club" data-editar-activo="${a.id}">Editar</button>` : ''}
                    ${puedeEliminar ? `<button type="button" class="btn btn-sm btn-outline-danger" data-eliminar-activo="${a.id}" data-nombre-activo="${esc(a.codigo_inventario)} - ${esc(a.nombre)}">Eliminar</button>` : ''}
                </div>
            </td>` : ''}
        </tr>`).join('');

        caja.innerHTML = `<div class="table-responsive"><table class="club-table">
            <thead>
                <tr>
                    <th>Código</th>
                    <th>Nombre</th>
                    <th>Categoría</th>
                    <th>Modelo</th>
                    <th>Ubicación</th>
                    <th>Estado</th>
                    ${tieneAcciones ? '<th>Acciones</th>' : ''}
                </tr>
            </thead>
            <tbody>${filas || `<tr><td colspan="${colspan}" class="sin-datos">No hay activos registrados.</td></tr>`}</tbody>
        </table></div>`;

        caja.querySelectorAll('[data-seguimiento-activo]').forEach(btn => {
            btn.addEventListener('click', function () {
                loadSeguimientoActivo(Number(this.dataset.seguimientoActivo));
            });
        });

        caja.querySelectorAll('[data-editar-activo]').forEach(btn => {
            btn.addEventListener('click', function () {
                loadFormularioActivo(Number(this.dataset.editarActivo));
            });
        });

        caja.querySelectorAll('[data-eliminar-activo]').forEach(btn => {
            btn.addEventListener('click', async function () {
                const activoId = Number(this.dataset.eliminarActivo);
                const nombreActivo = this.dataset.nombreActivo;
                const confirmado = await mostrarConfirmacion({
                    titulo: 'Eliminar activo',
                    mensaje: `¿Seguro que deseas eliminar "${nombreActivo}"? También se borrará su historial de seguimiento.`,
                    tipo: 'eliminar',
                    textoConfirmar: 'Eliminar',
                    textoCancelar: 'Cancelar'
                });
                if (!confirmado) return;

                try {
                    const resDel = await fetch(`${API_URL}/activos/${activoId}/`, {
                        method: 'DELETE',
                        headers: getHeaders()
                    });
                    if (!resDel.ok) {
                        const errData = await resDel.json().catch(() => ({}));
                        await mostrarAlerta({
                            titulo: 'No se pudo eliminar',
                            mensaje: errData.error || 'No tienes permiso o ocurrió un error al eliminar.',
                            tipo: 'error'
                        });
                        return;
                    }
                    await mostrarAlerta({
                        titulo: 'Activo eliminado',
                        mensaje: 'El activo fue eliminado del inventario.',
                        tipo: 'exito'
                    });
                    loadActivos();
                } catch (err) {
                    await mostrarAlerta({
                        titulo: 'Error de conexión',
                        mensaje: err.message,
                        tipo: 'error'
                    });
                }
            });
        });
    } catch (err) {
        subtitulo.textContent = 'Error al cargar';
        caja.innerHTML = `<div class="panel-body"><div class="alert alert-danger mb-0">Error: ${esc(err.message)}</div></div>`;
    }
}
