# Fase 3 — Listado de Tickets y Vista de Seguimiento

**Fecha:** 2026-12-07  
**Estado:** ✅ Completada  
**Objetivo:** Ajustar la visibilidad del listado de tickets por rol y construir la pantalla aparte de **Seguimiento** con el ciclo completo: creación, conversación entre técnico y usuario, finalización y calificación.

> **Nota de trabajo:** La implementación documentada en este archivo ya fue programada y verificada por API. Puedes revisar cada archivo implementado y probar la vista **Ver seguimiento** en `https://proyecto-python.test/`.

---

## 1. Reglas de negocio (según `docs/requerimiento.txt`)

### 1.1 Visibilidad y permisos por rol

| Rol | Qué tickets ve en el listado | Qué puede hacer en Seguimiento | Qué responde la API si no tiene permiso |
| :--- | :--- | :--- | :--- |
| **`admin`** | **Todos** los tickets del sistema | Ver todo, asignar técnico, responder, finalizar ticket, eliminar ticket | — |
| **`tecnico`** | **Todos** los tickets del sistema *(y si el Dashboard pide `?solo_asignados=1`, solo los asignados a él)* | Ver todo, asignar técnico, responder, **finalizar ticket** (NO puede calificar ni eliminar) | `HTTP 403 Forbidden` si intenta calificar o eliminar |
| **`usuario`** | **Solamente** los tickets que él creó | Ver seguimiento de sus tickets, responder mensajes y **calificar** (1 a 5 ⭐) cuando ya fue finalizado | `HTTP 403 Forbidden` si intenta ver/comentar un ticket ajeno, asignar, finalizar o eliminar |

### 1.2 Flujo de seguimiento dentro del ticket

```text
1. Usuario crea el ticket          (estado: abierto)
        ↓
2. Técnico asignado / responde     (estado: asignado → en_progreso)
        ↓
3. Usuario responde al técnico     (estado: en_progreso)
        ↓
4. Técnico vuelve a responder      (pueden intercambiar varias respuestas)
        ↓
5. Técnico (o admin) finaliza      (estado: resuelto)
        ↓
6. Usuario califica (1 a 5 ⭐)      (guarda satisfaccion_usuario)
```

---

## 2. Archivos que se tocarán al programar la Fase 3

| Archivo | Acción | Propósito |
| :--- | :--- | :--- |
| [api/tickets/serializers.py](file:///c:/laragon/www/proyecto-python/api/tickets/serializers.py) | Modificar | Agregar `usuario_role` y `usuario_role_display` a `ComentarioSerializer` para distinguir en el hilo si respondió un Usuario o un Técnico. |
| [api/tickets/views.py](file:///c:/laragon/www/proyecto-python/api/tickets/views.py) | Modificar | Ajustar `get_queryset` (`tecnico` ve todos + soporte `?solo_asignados=1`), mejorar `comentarios`, proteger `resolver`, `calificar` y `destroy`. |
| [frontend/assets/js/modulos/tickets/lista.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/tickets/lista.js) | Modificar | Agregar la columna **Seguimiento** con el botón **`Ver seguimiento`** en cada fila. |
| `frontend/assets/js/modulos/tickets/detalle.js` | Crear | **Pantalla aparte** de seguimiento del ticket: línea de tiempo, asignación de técnico, hilo de respuestas, botón **Finalizar ticket** y bloque **Calificar**. |

*(Nota: No hace falta tocar [main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js) porque la nueva pantalla `detalle.js` se abre desde el botón de `lista.js` y regresa al listado llamando a `loadSection('tickets')`.)*

---

## 3. Explicación detallada archivo por archivo

### Archivo 1: `api/tickets/serializers.py` (Backend)

#### Cómo está hoy
Actualmente `ComentarioSerializer` ([L53-L59](file:///c:/laragon/www/proyecto-python/api/tickets/serializers.py#L53-L59)) solo devuelve `usuario` (ID) y `usuario_nombre` (`username`), pero el frontend no sabe si ese comentario lo escribió un **Técnico** o un **Usuario Final**.

#### Qué vamos a cambiar
Agregaremos dos campos de solo lectura (`read_only=True`) a `ComentarioSerializer`:

```python
class ComentarioSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    usuario_role = serializers.CharField(source='usuario.role', read_only=True)
    usuario_role_display = serializers.CharField(source='usuario.get_role_display', read_only=True)

    class Meta:
        model = ComentarioTicket
        fields = [
            'id', 'ticket', 'usuario', 'usuario_nombre',
            'usuario_role', 'usuario_role_display',
            'texto', 'fecha', 'es_interno'
        ]
        read_only_fields = ['id', 'fecha', 'usuario']
```

---

### Archivo 2: `api/tickets/views.py` → `TicketViewSet` (Backend)

#### Cómo está hoy
Revisando [api/tickets/views.py](file:///c:/laragon/www/proyecto-python/api/tickets/views.py#L71-L185):
- `get_queryset()` ([L71-L89](file:///c:/laragon/www/proyecto-python/api/tickets/views.py#L71-L89)): hoy un `tecnico` solo ve tickets asignados a él o en estado `'abierto'` (no ve los asignados a otros técnicos o resueltos).
- `resolver()` ([L120-L135](file:///c:/laragon/www/proyecto-python/api/tickets/views.py#L120-L135)): **no valida el rol**; cualquier usuario creador podría llamar a `/resolver/` directamente.
- `calificar()` ([L137-L155](file:///c:/laragon/www/proyecto-python/api/tickets/views.py#L137-L155)): permite calificar aunque el ticket siga `'abierto'` y no usa `try/except` si llega texto en lugar de número.
- `comentarios()` ([L157-L184](file:///c:/laragon/www/proyecto-python/api/tickets/views.py#L157-L184)): deja comentar incluso si el ticket ya está `'resuelto'` o `'cerrado'`, y no cambia el estado a `'en_progreso'` cuando responde un técnico.
- `destroy()`: no está restringido (cualquier usuario podría intentar `DELETE /api/tickets/{id}/`).

#### Qué vamos a cambiar (con `if / elif / else` simples)

1. **`get_queryset()`:**
   - `admin`: ve todos.
   - `tecnico`: ve **todos** los tickets en el listado. Si la petición trae `?solo_asignados=1` (que usará el Dashboard del técnico en Fase 4), filtra por `tecnico_asignado=user`.
   - `usuario`: solo ve `usuario=user`.

2. **`destroy()`:**
   - Solo `admin` puede eliminar un ticket (`HTTP 403` para técnicos y usuarios).

3. **`comentarios()`:**
   - Si el ticket ya está en `['resuelto', 'cerrado', 'rechazado']` → responde `HTTP 400` (*"El ticket ya fue finalizado y no admite nuevas respuestas."*).
   - Limpia espacios con `.strip()`; si está vacío → `HTTP 400`.
   - Si responde un `tecnico` (y no es nota interna): si el ticket no tenía técnico asignado se lo asigna automáticamente, y si estaba `'abierto'` o `'asignado'` lo pasa a `'en_progreso'`.

4. **`resolver()`:**
   - Si `request.user.role not in ['admin', 'tecnico']` → responde `HTTP 403`.
   - Si el ticket no tenía técnico asignado y lo finaliza un `tecnico`, lo asigna automáticamente antes de marcarlo `'resuelto'`.

5. **`calificar()`:**
   - Solo el creador (`request.user == ticket.usuario`), de lo contrario `HTTP 403`.
   - Exige que `ticket.estado in ['resuelto', 'cerrado']`; si no → `HTTP 400`.
   - Si `ticket.satisfaccion_usuario is not None` → `HTTP 400` (*"Este ticket ya fue calificado."*).
   - Convierte `puntuacion` con `try / except (TypeError, ValueError)` y valida que esté entre `1` y `5`.

#### Código propuesto para estos métodos en `TicketViewSet`

```python
    def get_queryset(self):
        queryset = super().get_queryset().select_related('usuario', 'tecnico_asignado').annotate(
            prioridad_orden=Case(
                When(prioridad='critica', then=Value(0)),
                When(prioridad='alta', then=Value(1)),
                When(prioridad='media', then=Value(2)),
                When(prioridad='baja', then=Value(3)),
                default=Value(4),
                output_field=IntegerField(),
            )
        )
        user = self.request.user
        if user.role == 'admin':
            return queryset
        elif user.role == 'tecnico':
            if self.request.query_params.get('solo_asignados') == '1':
                return queryset.filter(tecnico_asignado=user)
            return queryset
        return queryset.filter(usuario=user)

    def destroy(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede eliminar tickets.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def resolver(self, request, pk=None):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo técnicos o administradores pueden finalizar un ticket.'},
                status=status.HTTP_403_FORBIDDEN
            )

        ticket = self.get_object()
        if ticket.estado in ['resuelto', 'cerrado']:
            return Response(
                {'error': f'El ticket ya está {ticket.get_estado_display()}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        ticket.estado = 'resuelto'
        ticket.fecha_resolucion = timezone.now()
        if ticket.tecnico_asignado is None and request.user.role == 'tecnico':
            ticket.tecnico_asignado = request.user
            ticket.fecha_asignacion = ticket.fecha_asignacion or timezone.now()
        if ticket.fecha_creacion:
            delta = ticket.fecha_resolucion - ticket.fecha_creacion
            ticket.tiempo_respuesta_minutos = int(delta.total_seconds() / 60)
        ticket.save()
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=['post'])
    def calificar(self, request, pk=None):
        ticket = self.get_object()
        if request.user != ticket.usuario:
            return Response(
                {'error': 'Solo el creador puede calificar'},
                status=status.HTTP_403_FORBIDDEN
            )

        if ticket.estado not in ['resuelto', 'cerrado']:
            return Response(
                {'error': 'Solo puedes calificar cuando el ticket esté finalizado.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if ticket.satisfaccion_usuario is not None:
            return Response(
                {'error': 'Este ticket ya fue calificado.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            puntuacion = int(request.data.get('puntuacion'))
        except (TypeError, ValueError):
            puntuacion = 0

        if puntuacion not in range(1, 6):
            return Response(
                {'error': 'Puntuación entre 1 y 5'},
                status=status.HTTP_400_BAD_REQUEST
            )

        ticket.satisfaccion_usuario = puntuacion
        ticket.save()
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=['get', 'post'])
    def comentarios(self, request, pk=None):
        ticket = self.get_object()
        if request.method == 'GET':
            comentarios = ticket.comentarios.all()
            if request.user.role not in ['admin', 'tecnico']:
                comentarios = comentarios.filter(es_interno=False)
            serializer = ComentarioSerializer(comentarios, many=True)
            return Response(serializer.data)

        if ticket.estado in ['resuelto', 'cerrado', 'rechazado']:
            return Response(
                {'error': 'El ticket ya fue finalizado y no admite nuevas respuestas.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        texto = (request.data.get('texto') or '').strip()
        if not texto:
            return Response(
                {'error': 'El comentario no puede estar vacío'},
                status=status.HTTP_400_BAD_REQUEST
            )

        es_interno = bool(request.data.get('es_interno', False))
        if es_interno and request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Sin permisos para comentarios internos'},
                status=status.HTTP_403_FORBIDDEN
            )

        comentario = ComentarioTicket.objects.create(
            ticket=ticket, usuario=request.user, texto=texto, es_interno=es_interno
        )

        # Si un técnico responde públicamente, se asigna (si faltaba) y pasa a En Progreso
        if request.user.role == 'tecnico' and not es_interno:
            if ticket.tecnico_asignado is None:
                ticket.tecnico_asignado = request.user
                ticket.fecha_asignacion = timezone.now()
            if ticket.estado in ['abierto', 'asignado']:
                ticket.estado = 'en_progreso'
            ticket.save()

        return Response(ComentarioSerializer(comentario).data, status=status.HTTP_201_CREATED)
```

---

### Archivo 3: `frontend/assets/js/modulos/tickets/lista.js` (Frontend — modificación)

En [lista.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/tickets/lista.js):
1. Importar `{ loadDetalleTicket } from './detalle.js';`.
2. Agregar en `TICKET_COLUMNS` ([L14-L23](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/tickets/lista.js#L14-L23)):
   ```javascript
   { key: 'acciones', label: 'Seguimiento' }
   ```
3. Agregar al final de cada fila en `ticketsTableHtml` ([L57-L66](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/tickets/lista.js#L57-L66)):
   ```html
   <td>
       <button type="button" class="btn-club" data-ver-ticket="${t.id}">
           Ver seguimiento
       </button>
   </td>
   ```
4. En el evento `click` de `#ticketsTable` ([L165-L182](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/tickets/lista.js#L165-L182)), detectar `const ver = e.target.closest('[data-ver-ticket]');` y llamar a `loadDetalleTicket(Number(ver.dataset.verTicket))`.

---

### Archivo 4: `frontend/assets/js/modulos/tickets/detalle.js` (Frontend — pantalla aparte nueva)

Siguiendo la misma regla de pantallas separadas (como `usuarios/crear.js` y `usuarios/editar.js`), `detalle.js` será una **pantalla independiente** dedicada únicamente al seguimiento de un ticket:

1. Tiene botón **`← Volver al listado`** arriba que llama a `loadSection('tickets')` (desde `../../core/navegacion.js`, evitando importaciones circulares con `lista.js`).
2. Carga en paralelo el detalle del ticket (`GET /api/tickets/{id}/`) y su conversación (`GET /api/tickets/{id}/comentarios/`).
3. Muestra una **barra de pasos** resumiendo en qué etapa va el ticket:
   `1. ✅ Creado → 2. Técnico asignado → 3. 💬 Respuestas → 4. Finalizado → 5. Calificado`.
4. **Solo si es `admin` o `tecnico`** y el ticket no está finalizado:
   - Carga la lista de técnicos desde `GET /api/usuarios/tecnicos/` (creado en Fase 2) y permite asignarlo (`POST /api/tickets/{id}/asignar_tecnico/`).
   - Muestra el botón **`Finalizar ticket`** (`POST /api/tickets/{id}/resolver/`).
5. Muestra el **hilo cronológico de respuestas** indicando el nombre y el rol de quien escribió (`Usuario Final`, `Técnico de Soporte`, `Administrador`) y, si el ticket sigue abierto/en progreso, el formulario para **Enviar respuesta**.
6. **Solo si es el usuario creador** y el ticket ya está finalizado (`resuelto` o `cerrado`) y aún no ha calificado: muestra los botones **⭐ 1** a **⭐ 5** (`POST /api/tickets/{id}/calificar/`). Si ya fue calificado, muestra la puntuación guardada.

#### Código completo propuesto para `detalle.js`

```javascript
// Pantalla aparte de seguimiento de un ticket: flujo, respuestas, cierre y calificación.
import { API_URL } from '../../core/config.js';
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
                    alert('❌ ' + (data.error || 'No se pudo enviar la respuesta'));
                    return;
                }
                loadDetalleTicket(ticketId);
            } catch (err) {
                alert('❌ Error de conexión: ' + err.message);
            }
        });

        document.getElementById('btnFinalizarTicket')?.addEventListener('click', async function () {
            if (!confirm('¿Marcar este ticket como finalizado?')) return;
            try {
                const res = await fetch(`${API_URL}/tickets/${ticketId}/resolver/`, {
                    method: 'POST',
                    headers: getHeaders()
                });
                const data = await res.json();
                if (!res.ok) {
                    alert('❌ ' + (data.error || 'No se pudo finalizar el ticket'));
                    return;
                }
                alert('✅ Ticket finalizado correctamente');
                loadDetalleTicket(ticketId);
            } catch (err) {
                alert('❌ Error de conexión: ' + err.message);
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
                        alert('❌ ' + (data.error || 'No se pudo guardar la calificación'));
                        return;
                    }
                    alert('✅ ¡Gracias por tu calificación!');
                    loadDetalleTicket(ticketId);
                } catch (err) {
                    alert('❌ Error de conexión: ' + err.message);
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
                alert('❌ No se pudo asignar el técnico');
            }
        });
    } catch (err) {
        // Si falla la carga de técnicos, el seguimiento sigue funcionando sin bloquear la pantalla
    }
}
```

---

## 4. Flujo completo paso a paso (cómo viajan las peticiones)

1. En **Tickets** (`lista.js`), el usuario hace clic en **`Ver seguimiento`** de una fila.
2. `detalle.js` pide `GET /api/tickets/{id}/` y `GET /api/tickets/{id}/comentarios/`.
   - Si un `usuario` intenta pedir el ID de un ticket ajeno, `TicketViewSet.get_queryset()` lo filtra y Django responde `404`.
3. Al enviar una respuesta (`POST /api/tickets/{id}/comentarios/`):
   - Si es técnico, Django asigna el técnico (si faltaba) y pasa el estado a `'en_progreso'`.
   - `detalle.js` recarga la pantalla para mostrar el mensaje nuevo con su insignia de rol.
4. Al hacer clic en **`Finalizar ticket`** (`POST /api/tickets/{id}/resolver/`):
   - Solo `admin` y `tecnico` pasan la validación; el estado cambia a `'resuelto'` y se calcula `tiempo_respuesta_minutos`.
5. Cuando el ticket está `'resuelto'`, al creador le aparece el panel de estrellas (`POST /api/tickets/{id}/calificar/`), donde guarda su puntuación del `1` al `5`.

---

## 5. Plan de pruebas y verificación

### Verificación automatizada en Backend (con `APIClient` en transacción con rollback, sin modificar `db.sqlite3`)
- [x] `usuario1` crea ticket y en `GET /api/tickets/` solo ve sus propios tickets (no los de otros usuarios).
- [x] `tecnico1` en `GET /api/tickets/` ve **todos** los tickets (incluidos los asignados a otros técnicos), y con `?solo_asignados=1` solo ve los asignados a él.
- [x] `tecnico1` responde en `/comentarios/` → `201 Created`, incluye `usuario_role='tecnico'`, asigna `tecnico1` y pasa el estado a `'en_progreso'`.
- [x] `usuario1` intenta calificar antes de finalizar → `400 Bad Request`; intenta finalizar (`/resolver/`) → `403 Forbidden`; responde en `/comentarios/` → `201 Created`.
- [x] `tecnico1` finaliza (`/resolver/`) → `200 OK`, estado `'resuelto'`; comentar después de resuelto → `400 Bad Request`.
- [x] `usuario1` califica con `5` → `200 OK`; intentar recalificar → `400 Bad Request`; otro usuario intenta calificar → `404`/`403`.
- [x] `tecnico1` y `usuario1` intentan `DELETE /api/tickets/{id}/` → `403 Forbidden`.

### Verificación de archivos estáticos y pruebas manuales en el navegador (`https://proyecto-python.test/`)
- [x] `detalle.js` y `lista.js` responden `200 OK` por HTTPS (`lista.js` importa `loadDetalleTicket`).
- [ ] **Prueba 1 (`usuario1`):** crear un ticket, entrar a **Tickets** y verificar que solo ve sus tickets.
- [ ] **Prueba 2 (`tecnico1`):** entrar a **Tickets**, pulsar **Ver seguimiento**, responder (estado pasa a `En Progreso`) y luego pulsar **Finalizar ticket**.
- [ ] **Prueba 3 (`usuario1`):** abrir el ticket finalizado y calificar con 1–5 ⭐.
