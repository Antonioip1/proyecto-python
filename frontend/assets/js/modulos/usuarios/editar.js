// Pantalla aparte para editar un usuario existente (solo administrador).
import { API_URL } from '../../core/config.js';
import { mostrarAlerta } from '../../core/modal.js';
import { loadSection } from '../../core/navegacion.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading, panel } from '../../core/ui.js';

export async function loadEditarUsuario(userId) {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role !== 'admin') {
        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverUsuarios" class="btn-club">← Volver al listado</button>
            </div>
            <div class="alert alert-warning">Solo un administrador puede editar usuarios.</div>
        </div>`;
        document.getElementById('btnVolverUsuarios').addEventListener('click', () => loadSection('usuarios'));
        return;
    }

    container.innerHTML = '<div class="main-inner py-4 text-center">Cargando usuario...</div>';

    try {
        const res = await fetch(`${API_URL}/usuarios/${userId}/`, { headers: getHeaders() });
        if (!res.ok) throw new Error('No se pudo cargar el usuario');
        const u = await res.json();

        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverUsuarios" class="btn-club">← Volver al listado</button>
            </div>
            ${pageHeading('Administración', `Editar usuario: ${esc(u.username)}`, 'Actualiza los datos o el rol de esta cuenta.')}

            ${panel('Datos del usuario', `ID #${u.id}`, `
                <div class="panel-body">
                    <form id="formEditarUsuario" class="row g-3">
                        <div class="col-md-4">
                            <label class="form-label" for="eUsername">Usuario</label>
                            <input type="text" class="form-control" id="eUsername" value="${esc(u.username)}" disabled>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eRole">Rol *</label>
                            <select class="form-select" id="eRole">
                                <option value="tecnico" ${u.role === 'tecnico' ? 'selected' : ''}>Técnico de Soporte</option>
                                <option value="usuario" ${u.role === 'usuario' ? 'selected' : ''}>Usuario Final</option>
                                <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrador</option>
                            </select>
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eEmail">Correo electrónico</label>
                            <input type="email" class="form-control" id="eEmail" value="${esc(u.email || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eFirstName">Nombre</label>
                            <input type="text" class="form-control" id="eFirstName" value="${esc(u.first_name || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eLastName">Apellido</label>
                            <input type="text" class="form-control" id="eLastName" value="${esc(u.last_name || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eTelefono">Teléfono</label>
                            <input type="text" class="form-control" id="eTelefono" value="${esc(u.telefono || '')}">
                        </div>
                        <div class="col-md-4">
                            <label class="form-label" for="eDepartamento">Departamento</label>
                            <input type="text" class="form-control" id="eDepartamento" value="${esc(u.departamento || '')}">
                        </div>
                        <div class="col-12 d-flex gap-2">
                            <button type="submit" class="btn btn-primary">Guardar cambios</button>
                            <button type="button" id="btnCancelarEditar" class="btn-club">Cancelar</button>
                        </div>
                    </form>
                </div>
            `)}
        </div>`;

        document.getElementById('btnVolverUsuarios').addEventListener('click', () => loadSection('usuarios'));
        document.getElementById('btnCancelarEditar').addEventListener('click', () => loadSection('usuarios'));

        document.getElementById('formEditarUsuario').addEventListener('submit', async function (e) {
            e.preventDefault();
            const body = {
                role: document.getElementById('eRole').value,
                email: document.getElementById('eEmail').value.trim(),
                first_name: document.getElementById('eFirstName').value.trim(),
                last_name: document.getElementById('eLastName').value.trim(),
                telefono: document.getElementById('eTelefono').value.trim(),
                departamento: document.getElementById('eDepartamento').value.trim()
            };

            try {
                const resUpdate = await fetch(`${API_URL}/usuarios/${userId}/`, {
                    method: 'PATCH',
                    headers: getHeaders(),
                    body: JSON.stringify(body)
                });
                const data = await resUpdate.json();
                if (!resUpdate.ok) {
                    await mostrarAlerta({
                        titulo: 'No se pudo actualizar',
                        mensaje: data.error || JSON.stringify(data),
                        tipo: 'error'
                    });
                    return;
                }
                await mostrarAlerta({
                    titulo: 'Usuario actualizado',
                    mensaje: 'Los cambios se guardaron correctamente.',
                    tipo: 'exito'
                });
                loadSection('usuarios');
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
            <div class="mb-3"><button type="button" id="btnVolverUsuarios" class="btn-club">← Volver al listado</button></div>
            <div class="alert alert-danger">Error: ${esc(err.message)}</div>
        </div>`;
        document.getElementById('btnVolverUsuarios').addEventListener('click', () => loadSection('usuarios'));
    }
}
