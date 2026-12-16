# Fase 4 — Dashboard por Rol

**Fecha:** 2026-12-15  
**Estado:** ✅ Completada  
**Objetivo:** Filtrar las métricas, gráficos y listado reciente del Dashboard según el rol conectado (`admin`, `tecnico`, `usuario`).

---

## 1. Reglas de negocio (según `docs/requerimiento.txt`)

| Rol | Qué ve en el Dashboard | Indicadores y tarjetas |
| :--- | :--- | :--- |
| **`admin`** | Todo el contenido del sistema (métricas globales y últimos 10 tickets globales). | Ve todas las secciones y tarjetas, incluida **Sin asignar**. |
| **`tecnico`** | Solamente las métricas y gráficos de **sus tickets asignados** (`tecnico_asignado=user`) y sus últimos tickets asignados (`?solo_asignados=1`). | Ve **Indicadores de gestión** sin la tarjeta **Sin asignar** (sus tickets del dashboard ya están asignados a él). |
| **`usuario`** | Solamente la información, gráficos y últimos tickets de **los tickets que él creó** (`usuario=user`). | Oculta el bloque **Indicadores de gestión**; conserva **Volumen y resultados**, **Tendencias** y **Últimos tickets**. |

---

## 2. Archivos modificados

| Archivo | Qué se hizo |
| :--- | :--- |
| [api/tickets/views.py](file:///c:/laragon/www/proyecto-python/api/tickets/views.py) | Se agregó la función `obtener_tickets_dashboard(user)` y se usó `base_qs = obtener_tickets_dashboard(request.user)` en `metricas()` y `metricas_detalle()`. |
| [frontend/assets/js/modulos/dashboard/index.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/dashboard/index.js) | Se importó `getUsuarioActual()`, se envió `?solo_asignados=1` cuando `rol === 'tecnico'` y se adaptaron títulos, subtítulos y tarjetas visibles según el rol. |

---

## 3. Detalle técnico de los cambios

### 3.1 Backend: `obtener_tickets_dashboard(user)` en `api/tickets/views.py`

```python
def obtener_tickets_dashboard(user):
    """Devuelve los tickets que corresponden al dashboard según el rol."""
    if user.role == 'admin':
        return Ticket.objects.all()
    elif user.role == 'tecnico':
        return Ticket.objects.filter(tecnico_asignado=user)
    return Ticket.objects.filter(usuario=user)
```

- En `TicketViewSet.metricas()` y `TicketViewSet.metricas_detalle()`, todas las consultas que antes usaban `Ticket.objects` ahora parten de `base_qs = obtener_tickets_dashboard(request.user)` (totales por estado, prioridad, categoría, satisfacción, tiempos de resolución, serie diaria, envejecidos, sin asignar y confianza de la IA).

### 3.2 Frontend: `frontend/assets/js/modulos/dashboard/index.js`

- Consulta `GET /api/tickets/?solo_asignados=1` cuando `usuario.role === 'tecnico'` y `GET /api/tickets/` para `admin` y `usuario` (que ya filtra por creador en `TicketViewSet.get_queryset()`).
- Ajusta títulos y subtítulos por rol (`admin`, `tecnico`, `usuario`).
- Muestra la tarjeta **Sin asignar** únicamente a `admin`.
- Oculta el bloque completo **Indicadores de gestión** cuando el rol es `usuario`.

---

## 4. Plan de verificación

### Verificación en Backend (`APIClient` / Django)
- `GET /api/tickets/metricas/` y `GET /api/tickets/metricas/detalle/?dias=30`:
  - `admin_prueba` recibe el total global de tickets del sistema.
  - `tecnico_prueba` recibe únicamente las métricas de los tickets donde `tecnico_asignado` es `tecnico_prueba`.
  - `usuario_prueba` recibe únicamente las métricas de los tickets creados por `usuario_prueba`.

### Verificación en Navegador (`https://proyecto-python.test/`)
- **`admin_prueba`:** Dashboard global con todas las tarjetas (incluyendo **Sin asignar**).
- **`tecnico_prueba`:** Dashboard con métricas de sus tickets asignados, sin tarjeta **Sin asignar** y listado reciente filtrado con `?solo_asignados=1`.
- **`usuario_prueba`:** Dashboard con métricas de sus tickets creados, sin bloque **Indicadores de gestión** y listado reciente con sus tickets.
