// Pantalla aparte para registrar o editar un activo tecnológico (solo admin y técnico).
import { API_URL } from '../../core/config.js';
import { mostrarAlerta } from '../../core/modal.js';
import { loadSection } from '../../core/navegacion.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading, panel } from '../../core/ui.js';

export const ESTADOS_ACTIVO = [
    { value: 'operativo', label: 'Operativo' },
    { value: 'mantenimiento', label: 'En Mantenimiento' },
    { value: 'reparacion', label: 'En Reparación' },
    { value: 'obsoleto', label: 'Obsoleto' },
    { value: 'baja', label: 'Dado de Baja' }
];

export async function loadFormularioActivo(activoId = null) {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();
    const esEdicion = activoId !== null;

    if (usuario.role !== 'admin' && usuario.role !== 'tecnico') {
        container.innerHTML = `<div class="main-inner">
            <div class="mb-3"><button type="button" id="btnVolverActivos" class="btn-club">← Volver al listado</button></div>
            <div class="alert alert-warning">No tienes permiso para gestionar activos.</div>
        </div>`;
        document.getElementById('btnVolverActivos').addEventListener('click', () => loadSection('activos'));
        return;
    }

    container.innerHTML = '<div class="main-inner py-4 text-center">Cargando formulario...</div>';

    try {
        const peticiones = [fetch(`${API_URL}/categorias/`, { headers: getHeaders() })];
        if (esEdicion) {
            peticiones.push(fetch(`${API_URL}/activos/${activoId}/`, { headers: getHeaders() }));
        }

        const [resCategorias, resActivo] = await Promise.all(peticiones);
        if (!resCategorias.ok) throw new Error('No se pudieron cargar las categorías');
        if (esEdicion && !resActivo.ok) throw new Error('No se pudo cargar el activo');

        const dataCat = await resCategorias.json();
        const categorias = dataCat.results || dataCat || [];
        const activo = esEdicion ? await resActivo.json() : {};
        const hoy = new Date().toISOString().slice(0, 10);

        const opcionesCategoria = categorias.length
            ? categorias.map(c => `<option value="${c.id}" ${c.id === activo.categoria ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')
            : '<option value="">Sin categorías registradas</option>';

        const estadoActual = activo.estado || 'operativo';
        const opcionesEstado = ESTADOS_ACTIVO.map(e =>
            `<option value="${e.value}" ${e.value === estadoActual ? 'selected' : ''}>${esc(e.label)}</option>`
        ).join('');

        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverActivos" class="btn-club">← Volver al listado</button>
            </div>
            ${pageHeading(
                'Inventario',
                esEdicion ? `Editar activo: ${esc(activo.codigo_inventario)}` : 'Registrar nuevo activo',
                esEdicion ? 'Actualiza los datos técnicos o el estado del equipo.' : 'Completa los campos obligatorios (*) para registrar el equipo.'
            )}

            ${panel('Datos del activo', esEdicion ? `ID #${activo.id}` : 'Ficha técnica del equipo', `
                <div class="panel-body">
                    ${!categorias.length ? '<div class="alert alert-warning">No hay categorías creadas. Registra al menos una categoría en /admin/ antes de guardar.</div>' : ''}
                    <form id="formActivo" class="row g-3">
                        <div class="col-md-4">
                            <label class="form-label" for="aCodigo">Código de inventario *</label>
                            <input type="text" class="form-control" id="aCodigo" value="${esc(activo.codigo_inventario || '')}" required>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aNombre">Nombre del equipo *</label>
                            <input type="text" class="form-control" id="aNombre" value="${esc(activo.nombre || '')}" required>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aCategoria">Categoría *</label>
                            <select class="form-select" id="aCategoria" required>${opcionesCategoria}</select>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aModelo">Modelo *</label>
                            <input type="text" class="form-control" id="aModelo" value="${esc(activo.modelo || '')}" required>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aSerie">Número de serie</label>
                            <input type="text" class="form-control" id="aSerie" value="${esc(activo.serie || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aEstado">Estado *</label>
                            <select class="form-select" id="aEstado" required>${opcionesEstado}</select>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aFechaAdq">Fecha de adquisición *</label>
                            <input type="date" class="form-control" id="aFechaAdq" value="${esc(activo.fecha_adquisicion || hoy)}" required>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aGarantia">Garantía hasta</label>
                            <input type="date" class="form-control" id="aGarantia" value="${esc(activo.garantia_hasta || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aUbicacion">Ubicación</label>
                            <input type="text" class="form-control" id="aUbicacion" value="${esc(activo.ubicacion || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aProcesador">Procesador</label>
                            <input type="text" class="form-control" id="aProcesador" value="${esc(activo.procesador || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aRam">RAM</label>
                            <input type="text" class="form-control" id="aRam" value="${esc(activo.ram || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="aDisco">Disco</label>
                            <input type="text" class="form-control" id="aDisco" value="${esc(activo.disco || '')}">
                        </div>
                        <div class="col-12">
                            <label class="form-label" for="aObservaciones">Observaciones</label>
                            <textarea class="form-control" id="aObservaciones" rows="3">${esc(activo.observaciones || '')}</textarea>
                        </div>
                        <div class="col-12 d-flex gap-2">
                            <button type="submit" class="btn btn-primary">${esEdicion ? 'Guardar cambios' : 'Registrar activo'}</button>
                            <button type="button" id="btnCancelarActivo" class="btn-club">Cancelar</button>
                        </div>
                    </form>
                </div>
            `)}
        </div>`;

        document.getElementById('btnVolverActivos').addEventListener('click', () => loadSection('activos'));
        document.getElementById('btnCancelarActivo').addEventListener('click', () => loadSection('activos'));

        document.getElementById('formActivo').addEventListener('submit', async function (e) {
            e.preventDefault();
            const categoriaVal = document.getElementById('aCategoria').value;
            if (!categoriaVal) {
                await mostrarAlerta({
                    titulo: 'Categoría requerida',
                    mensaje: 'Debes seleccionar una categoría válida.',
                    tipo: 'advertencia'
                });
                return;
            }

            const body = {
                codigo_inventario: document.getElementById('aCodigo').value.trim(),
                nombre: document.getElementById('aNombre').value.trim(),
                categoria: Number(categoriaVal),
                modelo: document.getElementById('aModelo').value.trim(),
                serie: document.getElementById('aSerie').value.trim(),
                estado: document.getElementById('aEstado').value,
                fecha_adquisicion: document.getElementById('aFechaAdq').value,
                garantia_hasta: document.getElementById('aGarantia').value || null,
                ubicacion: document.getElementById('aUbicacion').value.trim(),
                procesador: document.getElementById('aProcesador').value.trim(),
                ram: document.getElementById('aRam').value.trim(),
                disco: document.getElementById('aDisco').value.trim(),
                observaciones: document.getElementById('aObservaciones').value.trim()
            };

            const url = esEdicion ? `${API_URL}/activos/${activoId}/` : `${API_URL}/activos/`;
            const method = esEdicion ? 'PATCH' : 'POST';

            try {
                const res = await fetch(url, {
                    method,
                    headers: getHeaders(),
                    body: JSON.stringify(body)
                });
                const data = await res.json();
                if (!res.ok) {
                    await mostrarAlerta({
                        titulo: esEdicion ? 'No se pudo actualizar' : 'No se pudo registrar',
                        mensaje: data.error || JSON.stringify(data),
                        tipo: 'error'
                    });
                    return;
                }
                await mostrarAlerta({
                    titulo: esEdicion ? 'Activo actualizado' : 'Activo registrado',
                    mensaje: esEdicion
                        ? 'Los datos del equipo se guardaron correctamente.'
                        : 'El equipo fue registrado en el inventario.',
                    tipo: 'exito'
                });
                loadSection('activos');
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
