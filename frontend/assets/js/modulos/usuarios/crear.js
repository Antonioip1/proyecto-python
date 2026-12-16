// Pantalla aparte para registrar un nuevo usuario según los permisos del rol conectado.
import { API_URL } from '../../core/config.js';
import { mostrarAlerta } from '../../core/modal.js';
import { loadSection } from '../../core/navegacion.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { pageHeading, panel } from '../../core/ui.js';

export function loadCrearUsuario() {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role === 'usuario') {
        container.innerHTML = `<div class="main-inner">
            <div class="alert alert-warning">No tienes permiso para crear usuarios.</div>
        </div>`;
        return;
    }

    // Opciones del selector según el rol conectado
    let opcionesRol = '<option value="usuario">Usuario Final</option>';
    if (usuario.role === 'admin') {
        opcionesRol = `
            <option value="tecnico">Técnico de Soporte</option>
            <option value="usuario">Usuario Final</option>
            <option value="admin">Administrador</option>
        `;
    }

    container.innerHTML = `<div class="main-inner">
        <div class="mb-3">
            <button type="button" id="btnVolverUsuarios" class="btn-club">← Volver al listado</button>
        </div>
        ${pageHeading('Administración', 'Crear nuevo usuario', 'La contraseña inicial deberá cambiarse en el primer inicio de sesión.')}

        ${panel('Datos del usuario', 'Completa los campos obligatorios (*) para registrar la cuenta.', `
            <div class="panel-body">
                <form id="formNuevoUsuario" class="row g-3">
                    <div class="col-md-4">
                        <label class="form-label" for="uUsername">Usuario *</label>
                        <input type="text" class="form-control" id="uUsername" required>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uPassword">Contraseña inicial *</label>
                        <input type="password" class="form-control" id="uPassword" minlength="6" required>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uRole">Rol *</label>
                        <select class="form-select" id="uRole">${opcionesRol}</select>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uFirstName">Nombre</label>
                        <input type="text" class="form-control" id="uFirstName">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uLastName">Apellido</label>
                        <input type="text" class="form-control" id="uLastName">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uEmail">Correo electrónico</label>
                        <input type="email" class="form-control" id="uEmail">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uTelefono">Teléfono</label>
                        <input type="text" class="form-control" id="uTelefono">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label" for="uDepartamento">Departamento</label>
                        <input type="text" class="form-control" id="uDepartamento">
                    </div>
                    <div class="col-12 d-flex gap-2">
                        <button type="submit" class="btn btn-primary">Guardar usuario</button>
                        <button type="button" id="btnCancelarCrear" class="btn-club">Cancelar</button>
                    </div>
                </form>
            </div>
        `)}
    </div>`;

    document.getElementById('btnVolverUsuarios').addEventListener('click', () => loadSection('usuarios'));
    document.getElementById('btnCancelarCrear').addEventListener('click', () => loadSection('usuarios'));

    document.getElementById('formNuevoUsuario').addEventListener('submit', async function (e) {
        e.preventDefault();
        const body = {
            username: document.getElementById('uUsername').value.trim(),
            password: document.getElementById('uPassword').value,
            role: document.getElementById('uRole').value,
            first_name: document.getElementById('uFirstName').value.trim(),
            last_name: document.getElementById('uLastName').value.trim(),
            email: document.getElementById('uEmail').value.trim(),
            telefono: document.getElementById('uTelefono').value.trim(),
            departamento: document.getElementById('uDepartamento').value.trim()
        };

        try {
            const res = await fetch(`${API_URL}/usuarios/`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) {
                await mostrarAlerta({
                    titulo: 'No se pudo crear el usuario',
                    mensaje: data.error || JSON.stringify(data),
                    tipo: 'error'
                });
                return;
            }
            await mostrarAlerta({
                titulo: 'Usuario creado',
                mensaje: 'El usuario fue registrado correctamente.',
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
}
