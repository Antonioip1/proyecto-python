# Fase 5 — Activos y Seguimiento

**Fecha:** 2026-12-15  
**Estado:** ✅ Completada  
**Objetivo:** Implementar el registro, edición, seguimiento histórico y eliminación protegida por rol en el módulo de Activos Tecnológicos (Backend y Frontend).

---

## 1. Reglas de negocio (según `docs/requerimiento.txt`)

| Rol | Ver listado | Registrar activo | Editar activo | Ver / registrar seguimiento | Eliminar activo |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`admin`** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí (único rol autorizado) |
| **`tecnico`** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ❌ No (`HTTP 403`) |
| **`usuario`** | ❌ Oculto en menú | ❌ No (`HTTP 403`) | ❌ No (`HTTP 403`) | ❌ No registra (`HTTP 403`) | ❌ No (`HTTP 403`) |

---

## 2. Archivos creados y modificados

| Archivo | Acción | Qué se hizo |
| :--- | :--- | :--- |
| [api/activos/serializers.py](file:///c:/laragon/www/proyecto-python/api/activos/serializers.py) | Modificado | Se agregó `SeguimientoActivoSerializer` con `usuario_nombre`, `usuario_role_display` y `estado_nuevo_display`. |
| [api/activos/views.py](file:///c:/laragon/www/proyecto-python/api/activos/views.py) | Modificado | Se protegieron `create`, `update`, `partial_update` (`admin`/`tecnico`) y `destroy` (solo `admin`), se agregó `@action seguimiento` (`GET`/`POST`) en `ActivoViewSet` y se protegieron escrituras en `CategoriaActivoViewSet`. |
| [frontend/assets/js/modulos/activos/formulario.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/activos/formulario.js) | Creado | Pantalla aparte para registrar (`POST /api/activos/`) y editar (`PATCH /api/activos/{id}/`) activos, con modales modernos y carga de categorías. |
| [frontend/assets/js/modulos/activos/seguimiento.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/activos/seguimiento.js) | Creado | Pantalla aparte con la ficha del equipo, historial cronológico y formulario para registrar seguimiento con cambio opcional de estado (`POST /api/activos/{id}/seguimiento/`). |
| [frontend/assets/js/modulos/activos/lista.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/activos/lista.js) | Modificado | Se agregaron el botón **`+ Registrar activo`**, acciones **`Seguimiento`** y **`Editar`** (`admin`/`tecnico`), y **`Eliminar`** exclusivo de `admin` con modal moderno de confirmación (`tipo: 'eliminar'`). |

---

## 3. Flujo de seguimiento y actualización automática

1. Al registrar un seguimiento en `POST /api/activos/{id}/seguimiento/`:
   - `comentario` es obligatorio (`HTTP 400` si viene vacío).
   - Si se envía `estado_nuevo`, se valida contra `ActivoTecnologico.ESTADOS`; al guardar el registro, Django actualiza automáticamente `activo.estado = estado_nuevo` y `activo.fecha_ultimo_mantenimiento = timezone.localdate()`.
2. Solo `admin` puede eliminar un activo (`DELETE /api/activos/{id}/`), tanto desde la tabla (botón visible solo para `admin` con modal de confirmación de eliminación) como en el backend (`HTTP 403` para técnicos y usuarios finales).
