// Listado de usuarios visibles: solo tabla + accesos a pantallas aparte de crear y editar.
import { API_URL } from '../../core/config.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading } from '../../core/ui.js';
import { loadCrearUsuario } from './crear.js';
import { loadEditarUsuario } from './editar.js';

export async function loadUsuarios() {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role === 'usuario') {
        container.innerHTML = `<div class="main-inner">
            <div class="alert alert-warning">No tienes permiso para acceder a esta sección.</div>
        </div>`;
        return;
    }

    const puedeCrear = usuario.role === 'admin' || usuario.role === 'tecnico';
    const puedeEditar = usuario.role === 'admin';

    container.innerHTML = `<div class="main-inner">
        ${pageHeading('Administración', 'Usuarios del sistema', 'Consulta los usuarios registrados según los permisos de tu rol.')}

        <article class="panel">
            <div class="panel-header with-tools">
                <div>
                    <h2>Listado de usuarios</h2>
                    <p id="usuariosSubtitulo">Cargando...</p>
                </div>
                ${puedeCrear ? `
                    <div class="table-tools">
                        <button type="button" id="btnIrCrearUsuario" class="btn btn-primary">+ Crear usuario</button>
                    </div>
                ` : ''}
            </div>
            <div id="tablaUsuarios">
                <div class="panel-body text-center py-4">Cargando usuarios...</div>
            </div>
        </article>
    </div>`;

    document.getElementById('btnIrCrearUsuario')?.addEventListener('click', loadCrearUsuario);

    await cargarListaUsuarios(puedeEditar);
}

async function cargarListaUsuarios(puedeEditar) {
    const caja = document.getElementById('tablaUsuarios');
    const subtitulo = document.getElementById('usuariosSubtitulo');

    try {
        const res = await fetch(`${API_URL}/usuarios/`, { headers: getHeaders() });
        if (!res.ok) throw new Error('No se pudo cargar la lista de usuarios');
        const data = await res.json();
        const usuarios = data.results || data || [];

        subtitulo.textContent = `${usuarios.length} ${usuarios.length === 1 ? 'usuario visible' : 'usuarios visibles'}`;

        const columnasExtra = puedeEditar ? '<th>Acciones</th>' : '';
        const colspan = puedeEditar ? 6 : 5;

        const filas = usuarios.map(u => `<tr>
            <td>${u.id}</td>
            <td>${esc(u.username)}</td>
            <td>${esc(`${u.first_name || ''} ${u.last_name || ''}`.trim() || '—')}</td>
            <td><span class="pill">${esc(u.role_display || u.role)}</span></td>
            <td>${esc(u.departamento || '—')}</td>
            ${puedeEditar ? `<td>
                <button type="button" class="btn-club" data-editar-usuario="${u.id}">Editar</button>
            </td>` : ''}
        </tr>`).join('');

        caja.innerHTML = `<div class="table-responsive"><table class="club-table">
            <thead><tr><th>ID</th><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Departamento</th>${columnasExtra}</tr></thead>
            <tbody>${filas || `<tr><td colspan="${colspan}" class="sin-datos">No hay usuarios.</td></tr>`}</tbody>
        </table></div>`;

        if (puedeEditar) {
            caja.querySelectorAll('[data-editar-usuario]').forEach(btn => {
                btn.addEventListener('click', function () {
                    loadEditarUsuario(Number(this.dataset.editarUsuario));
                });
            });
        }
    } catch (err) {
        subtitulo.textContent = 'Error al cargar';
        caja.innerHTML = `<div class="panel-body"><div class="alert alert-danger mb-0">Error: ${esc(err.message)}</div></div>`;
    }
}
