// Pantalla aparte de seguimiento de un ticket: flujo, respuestas, cierre y calificación.
import { API_URL } from '../../core/config.js';
import { mostrarAlerta, mostrarConfirmacion } from '../../core/modal.js';
import { loadSection } from '../../core/navegacion.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, PRIORIDAD_PILL, pageHeading, panel } from '../../core/ui.js';

export async function loadDetalleTicket(ticketId) {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();
    container.innerHTML = '<div class="main-inner py-4 text-center">Cargando seguimiento...</div>';

    try {
        const [resTicket, resComentarios] = await Promise.all([
            fetch(`${API_URL}/tickets/${ticketId}/`, { headers: getHeaders() }),
            fetch(`${API_URL}/tickets/${ticketId}/comentarios/`, { headers: getHeaders() })
        ]);
        if (!resTicket.ok) throw new Error('No se pudo cargar el ticket');

        const ticket = await resTicket.json();
        const comentarios = resComentarios.ok ? await resComentarios.json() : [];

        const esStaff = usuario.role === 'admin' || usuario.role === 'tecnico';
        const estaFinalizado = ticket.estado === 'resuelto' || ticket.estado === 'cerrado';
        const esCreador = usuario.id === ticket.usuario;

        // Línea de tiempo visual del flujo del requerimiento
        const pasoTecnico = ticket.tecnico_asignado ? '✅' : '⏳';
        const pasoFinalizado = estaFinalizado ? '✅' : '⏳';
        const pasoCalificado = ticket.satisfaccion_usuario ? `✅ (${ticket.satisfaccion_usuario}/5 ⭐)` : '⏳';

        const timelineHtml = `
            <div class="alert alert-light border mb-3">
                <strong>Seguimiento del ticket:</strong>
                1. ✅ Creado por ${esc(ticket.usuario_nombre)} →
                2. ${pasoTecnico} Técnico (${esc(ticket.tecnico_nombre || 'Sin asignar')}) →
                3. 💬 Respuestas (${comentarios.length}) →
                4. ${pasoFinalizado} Finalizado →
                5. ${pasoCalificado} Calificado
            </div>
        `;

        // Hilo de conversación
        const hiloHtml = comentarios.length
            ? comentarios.map(c => `
                <div class="border rounded p-3 mb-2 ${c.usuario_role === 'usuario' ? 'bg-light' : 'bg-white'}">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                        <div>
                            <strong>${esc(c.usuario_nombre)}</strong>
                            <span class="pill ms-2">${esc(c.usuario_role_display || c.usuario_role)}</span>
                        </div>
                        <small class="text-muted">${new Date(c.fecha).toLocaleString('es-ES')}</small>
                    </div>
                    <p class="mb-0">${esc(c.texto)}</p>
                </div>
            `).join('')
            : '<p class="text-muted mb-0">Aún no hay respuestas en este ticket.</p>';

        // Formulario de nueva respuesta (si no está finalizado)
        const formRespuestaHtml = !estaFinalizado ? `
            <form id="formResponderTicket" class="mt-3">
                <label class="form-label" for="textoRespuesta">Nueva respuesta</label>
                <textarea class="form-control mb-2" id="textoRespuesta" rows="3" required placeholder="Escribe tu respuesta..."></textarea>
                <button type="submit" class="btn btn-primary">Enviar respuesta</button>
            </form>
        ` : '<div class="alert alert-success mt-3 mb-0">Este ticket ya fue finalizado y no admite más respuestas.</div>';

        const botonFinalizarHtml = (esStaff && !estaFinalizado)
            ? '<button type="button" id="btnFinalizarTicket" class="btn btn-success">Finalizar ticket</button>'
            : '';

        // Bloque de calificación (solo creador, cuando ya finalizó)
        let calificacionHtml = '';
        if (estaFinalizado && esCreador && ticket.satisfaccion_usuario === null) {
            calificacionHtml = panel('Calificar atención', 'El ticket fue finalizado. Selecciona una puntuación del 1 al 5.', `
                <div class="panel-body">
                    <div class="d-flex gap-2 flex-wrap">
                        ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="btn btn-outline-warning" data-calificar="${n}">⭐ ${n}</button>`).join('')}
                    </div>
                </div>
            `);
        } else if (ticket.satisfaccion_usuario !== null) {
            calificacionHtml = `<div class="alert alert-info mb-0">Calificación del usuario: <strong>${ticket.satisfaccion_usuario} / 5 ⭐</strong></div>`;
        }

        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverTickets" class="btn-club">← Volver al listado</button>
            </div>
            ${pageHeading(`Ticket #${ticket.id}`, esc(ticket.titulo), `Estado: ${esc(ticket.estado_display)} · Categoría: ${esc(ticket.categoria_display)}`)}
            ${timelineHtml}

            ${panel('Detalle de la solicitud', `Creado por ${esc(ticket.usuario_nombre)}`, `
                <div class="panel-body">
                    <p>${esc(ticket.descripcion)}</p>
                    <div class="d-flex gap-2 align-items-center flex-wrap">
                        <span class="pill ${PRIORIDAD_PILL[ticket.prioridad] || ''}">${esc(ticket.prioridad_display)}</span>
                        <span class="pill">${esc(ticket.estado_display)}</span>
                        ${botonFinalizarHtml}
                        ${esStaff && !estaFinalizado ? '<div id="cajaAsignarTecnico" class="d-flex gap-2 align-items-center"></div>' : ''}
                    </div>
                </div>
            `)}

            <div class="mt-3">
                ${panel('Conversación y seguimiento', 'Historial entre usuario y soporte técnico.', `<div class="panel-body">${hiloHtml}${formRespuestaHtml}</div>`)}
            </div>

            ${calificacionHtml ? `<div class="mt-3">${calificacionHtml}</div>` : ''}
        </div>`;

        document.getElementById('btnVolverTickets').addEventListener('click', () => loadSection('tickets'));

        if (esStaff && !estaFinalizado) {
            cargarSelectorTecnico(ticket);
        }

        document.getElementById('formResponderTicket')?.addEventListener('submit', async function (e) {
            e.preventDefault();
            const texto = document.getElementById('textoRespuesta').value.trim();
            if (!texto) return;

            try {
                const res = await fetch(`${API_URL}/tickets/${ticketId}/comentarios/`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ texto })
                });
                const data = await res.json();
                if (!res.ok) {
                    await mostrarAlerta({
                        titulo: 'Error al enviar respuesta',
                        mensaje: data.error || 'No se pudo enviar la respuesta.',
                        tipo: 'error'
                    });
                    return;
                }
                loadDetalleTicket(ticketId);
            } catch (err) {
                await mostrarAlerta({
                    titulo: 'Error de conexión',
                    mensaje: err.message,
                    tipo: 'error'
                });
            }
        });

        document.getElementById('btnFinalizarTicket')?.addEventListener('click', async function () {
            const confirmado = await mostrarConfirmacion({
                titulo: 'Finalizar ticket',
                mensaje: '¿Marcar este ticket como finalizado? Ya no admitirá nuevas respuestas.',
                tipo: 'advertencia',
                textoConfirmar: 'Sí, finalizar',
                textoCancelar: 'Cancelar'
            });
            if (!confirmado) return;
            try {
                const res = await fetch(`${API_URL}/tickets/${ticketId}/resolver/`, {
                    method: 'POST',
                    headers: getHeaders()
                });
                const data = await res.json();
                if (!res.ok) {
                    await mostrarAlerta({
                        titulo: 'No se pudo finalizar',
                        mensaje: data.error || 'No se pudo finalizar el ticket.',
                        tipo: 'error'
                    });
                    return;
                }
                await mostrarAlerta({
                    titulo: 'Ticket finalizado',
                    mensaje: 'El ticket fue marcado como resuelto correctamente.',
                    tipo: 'exito'
                });
                loadDetalleTicket(ticketId);
            } catch (err) {
                await mostrarAlerta({
                    titulo: 'Error de conexión',
                    mensaje: err.message,
                    tipo: 'error'
                });
            }
        });

        document.querySelectorAll('[data-calificar]').forEach(btn => {
            btn.addEventListener('click', async function () {
                const puntuacion = Number(this.dataset.calificar);
                try {
                    const res = await fetch(`${API_URL}/tickets/${ticketId}/calificar/`, {
                        method: 'POST',
                        headers: getHeaders(),
                        body: JSON.stringify({ puntuacion })
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        await mostrarAlerta({
                            titulo: 'No se pudo calificar',
                            mensaje: data.error || 'No se pudo guardar la calificación.',
                            tipo: 'error'
                        });
                        return;
                    }
                    await mostrarAlerta({
                        titulo: '¡Gracias por tu calificación!',
                        mensaje: 'Tu valoración fue guardada correctamente.',
                        tipo: 'exito'
                    });
                    loadDetalleTicket(ticketId);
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
        container.innerHTML = `<div class="main-inner">
            <div class="mb-3"><button type="button" id="btnVolverTickets" class="btn-club">← Volver al listado</button></div>
            <div class="alert alert-danger">Error: ${esc(err.message)}</div>
        </div>`;
        document.getElementById('btnVolverTickets').addEventListener('click', () => loadSection('tickets'));
    }
}

async function cargarSelectorTecnico(ticket) {
    const caja = document.getElementById('cajaAsignarTecnico');
    if (!caja) return;

    try {
        const res = await fetch(`${API_URL}/usuarios/tecnicos/`, { headers: getHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        const lista = data.results || data || [];

        caja.innerHTML = `
            <select id="selectTecnico" class="form-select form-select-sm" style="width:auto">
                <option value="">-- Asignar técnico --</option>
                ${lista.map(t => `<option value="${t.id}" ${t.id === ticket.tecnico_asignado ? 'selected' : ''}>${esc(t.username)}</option>`).join('')}
            </select>
            <button type="button" id="btnAsignarTecnico" class="btn-club">Asignar</button>
        `;

        document.getElementById('btnAsignarTecnico').addEventListener('click', async function () {
            const tecnico_id = document.getElementById('selectTecnico').value;
            if (!tecnico_id) return;
            const resAsig = await fetch(`${API_URL}/tickets/${ticket.id}/asignar_tecnico/`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ tecnico_id })
            });
            if (resAsig.ok) {
                loadDetalleTicket(ticket.id);
            } else {
                await mostrarAlerta({
                    titulo: 'Error al asignar',
                    mensaje: 'No se pudo asignar el técnico al ticket.',
                    tipo: 'error'
                });
            }
        });
    } catch (err) {
        // Si falla la carga de técnicos, el seguimiento sigue funcionando sin bloquear la pantalla
    }
}
