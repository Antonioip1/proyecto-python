// Pantalla aparte de seguimiento e historial de mantenimiento de un activo tecnológico.
import { API_URL } from '../../core/config.js';
import { mostrarAlerta } from '../../core/modal.js';
import { loadSection } from '../../core/navegacion.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading, panel } from '../../core/ui.js';
import { ESTADOS_ACTIVO } from './formulario.js';

export async function loadSeguimientoActivo(activoId) {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();
    const puedeRegistrar = usuario.role === 'admin' || usuario.role === 'tecnico';

    container.innerHTML = '<div class="main-inner py-4 text-center">Cargando seguimiento del activo...</div>';

    try {
        const [resActivo, resSeg] = await Promise.all([
            fetch(`${API_URL}/activos/${activoId}/`, { headers: getHeaders() }),
            fetch(`${API_URL}/activos/${activoId}/seguimiento/`, { headers: getHeaders() })
        ]);
        if (!resActivo.ok) throw new Error('No se pudo cargar el activo');

        const activo = await resActivo.json();
        const historial = resSeg.ok ? await resSeg.json() : [];

        const opcionesEstado = ESTADOS_ACTIVO.map(e =>
            `<option value="${e.value}">${esc(e.label)}</option>`
        ).join('');

        const historialHtml = historial.length
            ? historial.map(s => `
                <div class="border rounded p-3 mb-2 bg-white">
                    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                        <div>
                            <strong>${esc(s.usuario_nombre || 'Sistema')}</strong>
                            ${s.usuario_role_display ? `<span class="pill ms-2">${esc(s.usuario_role_display)}</span>` : ''}
                            ${s.estado_nuevo ? `<span class="pill pill-azul ms-2">Estado → ${esc(s.estado_nuevo_display || s.estado_nuevo)}</span>` : ''}
                        </div>
                        <small class="text-muted">${new Date(s.fecha).toLocaleString('es-ES')}</small>
                    </div>
                    <p class="mb-0">${esc(s.comentario)}</p>
                </div>
            `).join('')
            : '<p class="text-muted mb-0">Aún no hay registros de seguimiento para este activo.</p>';

        const formHtml = puedeRegistrar ? `
            <form id="formSeguimientoActivo" class="row g-3 mt-2 pt-3 border-top">
                <div class="col-md-4">
                    <label class="form-label" for="segEstadoNuevo">Actualizar estado (opcional)</label>
                    <select class="form-select" id="segEstadoNuevo">
                        <option value="">Mantener estado actual (${esc(activo.estado_display)})</option>
                        ${opcionesEstado}
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label" for="segComentario">Detalle del seguimiento *</label>
                    <textarea class="form-control" id="segComentario" rows="3" required placeholder="Describe la revisión, mantenimiento o novedad del equipo..."></textarea>
                </div>
                <div class="col-12">
                    <button type="submit" class="btn btn-primary">Registrar seguimiento</button>
                </div>
            </form>
        ` : '';

        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverActivos" class="btn-club">← Volver al listado</button>
            </div>
            ${pageHeading(`Activo ${esc(activo.codigo_inventario)}`, esc(activo.nombre), `${esc(activo.categoria_nombre || '')} · Modelo ${esc(activo.modelo)}`)}

            ${panel('Ficha del equipo', `Estado actual: ${esc(activo.estado_display)}`, `
                <div class="panel-body">
                    <div class="row g-3">
                        <div class="col-md-3"><strong>Código:</strong><br>${esc(activo.codigo_inventario)}</div>
                        <div class="col-md-3"><strong>Categoría:</strong><br>${esc(activo.categoria_nombre || '—')}</div>
                        <div class="col-md-3"><strong>Modelo / Serie:</strong><br>${esc(activo.modelo)} ${activo.serie ? `/ ${esc(activo.serie)}` : ''}</div>
                        <div class="col-md-3"><strong>Estado:</strong><br><span class="pill">${esc(activo.estado_display)}</span></div>
                        <div class="col-md-3"><strong>Ubicación:</strong><br>${esc(activo.ubicacion || '—')}</div>
                        <div class="col-md-3"><strong>Adquisición:</strong><br>${esc(activo.fecha_adquisicion || '—')}</div>
                        <div class="col-md-3"><strong>Último mantenimiento:</strong><br>${esc(activo.fecha_ultimo_mantenimiento || 'Sin registros')}</div>
                        <div class="col-md-3"><strong>Especificaciones:</strong><br>${esc([activo.procesador, activo.ram, activo.disco].filter(Boolean).join(' · ') || '—')}</div>
                        ${activo.observaciones ? `<div class="col-12"><strong>Observaciones:</strong><br>${esc(activo.observaciones)}</div>` : ''}
                    </div>
                </div>
            `)}

            <div class="mt-3">
                ${panel('Historial de seguimiento', `${historial.length} ${historial.length === 1 ? 'registro' : 'registros'}`, `
                    <div class="panel-body">
                        ${historialHtml}
                        ${formHtml}
                    </div>
                `)}
            </div>
        </div>`;

        document.getElementById('btnVolverActivos').addEventListener('click', () => loadSection('activos'));

        document.getElementById('formSeguimientoActivo')?.addEventListener('submit', async function (e) {
            e.preventDefault();
            const comentario = document.getElementById('segComentario').value.trim();
            const estado_nuevo = document.getElementById('segEstadoNuevo').value;
            if (!comentario) return;

            try {
                const res = await fetch(`${API_URL}/activos/${activoId}/seguimiento/`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ comentario, estado_nuevo })
                });
                const data = await res.json();
                if (!res.ok) {
                    await mostrarAlerta({
                        titulo: 'No se pudo registrar',
                        mensaje: data.error || 'No se pudo guardar el seguimiento.',
                        tipo: 'error'
                    });
                    return;
                }
                await mostrarAlerta({
                    titulo: 'Seguimiento registrado',
                    mensaje: estado_nuevo
                        ? 'Se guardó el seguimiento y se actualizó el estado del activo.'
                        : 'El seguimiento fue agregado al historial del equipo.',
                    tipo: 'exito'
                });
                loadSeguimientoActivo(activoId);
            } catch (err) {
                await mostrarAlerta({
                    titulo: 'Error de conexión',
                    mensaje: err.message,
                    tipo: 'error'
                });
            }
        });
    } catch (err) {
        container.innerHTML = `<div class="main-inner">
            <div class="mb-3"><button type="button" id="btnVolverActivos" class="btn-club">← Volver al listado</button></div>
            <div class="alert alert-danger">Error: ${esc(err.message)}</div>
        </div>`;
        document.getElementById('btnVolverActivos').addEventListener('click', () => loadSection('activos'));
    }
}
