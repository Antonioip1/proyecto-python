# Documentación de Desarrollo — Sistema de Soporte Técnico

> **Propósito de este documento:** Servir como guía práctica y paso a paso para implementar los requerimientos definidos en `docs/requerimiento.txt` sobre la base actual del proyecto.
>
> **Nivel de programación requerido:** **Junior**. Todo el código propuesto evita patrones avanzados y prioriza la claridad: condicionales `if / elif / else` explícitos, funciones cortas y directas, consultas simples con el ORM de Django y JavaScript vanilla modular con `fetch()`.

---

## Tabla de Seguimiento del Desarrollo

**Leyenda de estados:** `⬜ Pendiente` · `🟡 En progreso` · `✅ Completado`

| Fase | Módulo / Tarea | Estado | Fecha | Observaciones |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 1** | Base de datos: crear `SeguimientoActivo` en `assets/models.py`, registrar en `assets/admin.py` y migrar | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-1.md` |
| **Fase 1** | Sesión y menú por rol: exportar `getUsuarioActual()`, agregar enlace `Usuarios` y ocultar opciones según rol | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-1.md` |
| **Fase 1B** | Reorganización de `api/` en carpetas por módulo (`usuarios`, `tickets`, `activos`) | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-1b-estructura-api.md` |
| **Fase 2** | Usuarios (Backend): `UserCreateSerializer` y reglas de creación/visibilidad en `UserViewSet` | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-2.md` |
| **Fase 2** | Usuarios (Frontend): pantallas separadas en `modulos/usuarios/` (`lista.js`, `crear.js`, `editar.js`) y conexión en `main.js` | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-2.md` |
| **Fase 3** | Tickets y seguimiento (Backend): actualizar `ComentarioSerializer` y `TicketViewSet` (`get_queryset`, `destroy`, `comentarios`, `resolver`, `calificar`) | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-3.md` |
| **Fase 3** | Tickets y seguimiento (Frontend): botón **Ver seguimiento** en `lista.js` y crear pantalla aparte `detalle.js` | ✅ Completado | 2026-12-07 | Documentado en `docs/fases/fase-3.md` |
| **Fase 4** | Dashboard por rol (Backend): función `obtener_tickets_dashboard(user)` en `metricas` y `metricas_detalle` | ✅ Completado | 2026-12-15 | Documentado en `docs/fases/fase-4.md` |
| **Fase 4** | Dashboard por rol (Frontend): adaptar textos, tarjetas y `?solo_asignados=1` en `dashboard/index.js` | ✅ Completado | 2026-12-15 | Documentado en `docs/fases/fase-4.md` |
| **Fase 5** | Activos (Backend): `SeguimientoActivoSerializer`, permisos por rol y `@action seguimiento` en `ActivoViewSet` | ✅ Completado | 2026-12-15 | Documentado en `docs/fases/fase-5.md` |
| **Fase 5** | Activos (Frontend): registro, edición, seguimiento (`admin`/`tecnico`) y eliminar (`admin`) en `activos/` | ✅ Completado | 2026-12-15 | Documentado en `docs/fases/fase-5.md` |
| **QA** | Pruebas manuales de los 4 casos (Usuarios, Tickets, Dashboard y Activos) | ⬜ Pendiente | — | |

---

## 1. Resumen del Proyecto y Reglas de Programación Junior

### 1.1 Tecnología y estructura actual

El sistema está dividido en dos partes claras dentro de `c:\laragon\www\proyecto-python`:

- **Backend (API REST con Django + Django REST Framework + JWT):**
  - `core/settings.py` y `core/urls.py`: configuración general, autenticación JWT (`/api/auth/token/`) y enrutamiento de `/api/`.
  - `users/models.py`: modelo `CustomUser` con el campo `role` (`'admin'`, `'tecnico'`, `'usuario'`).
  - `tickets/models.py`: modelos `Ticket` y `ComentarioTicket`.
  - `assets/models.py` y `assets/admin.py`: modelos `CategoriaActivo` y `ActivoTecnologico`.
  - `api/urls.py` + carpetas por módulo `api/usuarios/`, `api/tickets/`, `api/activos/` (cada una con su `serializers.py` y `views.py`): endpoints REST (`UserViewSet`, `TicketViewSet`, `ActivoViewSet`, `CategoriaActivoViewSet`).
  - `db.sqlite3`: base de datos SQLite local.

- **Frontend (HTML + Bootstrap 5 + JavaScript ES Modules):**
  - `frontend/login.html` y `frontend/dashboard.html`: pantallas principales.
  - `frontend/assets/js/main.js`: registra las secciones del menú lateral.
  - `frontend/assets/js/core/`: `config.js` (`API_URL`), `sesion.js` (`getHeaders`), `navegacion.js`, `menu.js`, `ui.js` (`esc`, `pageHeading`, `panel`, `metricCard`, `PRIORIDAD_PILL`).
  - `frontend/assets/js/modulos/`: módulos separados por funcionalidad (`dashboard/`, `tickets/`, `activos/`).

### 1.2 Comandos locales básicos (Windows / PowerShell)

Según `LEEME-LOCAL.txt`, para trabajar en local se usan estos comandos desde la raíz del proyecto:

```powershell
# Iniciar o detener el servidor local fácilmente
.\iniciar.bat
.\detener.bat

# Comandos manuales de Django (en PowerShell)
python manage.py check
python manage.py makemigrations
python manage.py migrate
python manage.py runserver 127.0.0.1:8000 --noreload
```

### 1.3 Reglas de estilo Junior (qué SÍ hacer y qué NO hacer)

| ✅ Qué SÍ usar | ❌ Qué NO usar (evitar complejidad) |
| :--- | :--- |
| `if request.user.role == 'admin': ... elif ...` directo en las vistas. | Clases `BasePermission` complejas, mixins de permisos o decoradores avanzados. |
| Funciones auxiliares pequeñas y fáciles de leer (ej. `obtener_tickets_dashboard(user)`). | Metaprogramación, herencia múltiple o abstracciones genéricas innecesarias. |
| Validaciones explícitas retornando `Response({'error': '...'}, status=400 / 403)`. | Django `signals` ocultos para cambiar estados o crear registros. |
| `fetch()` con `async / await` y `try / catch` usando `getHeaders()`. | Frameworks JS (React, Vue), stores reactivos o librerías externas nuevas. |
| HTML armado con template strings y `esc(...)` de `core/ui.js` + Bootstrap 5. | WebSockets o notificaciones en tiempo real (usar recarga simple tras guardar). |
| `confirm('¿Seguro?')` y `alert()` o alertas Bootstrap simples. | Sistemas complejos de modales dinámicos genéricos. |

---

## 2. Matriz de Roles y Permisos

En `users/models.py`, el modelo `CustomUser` define exactamente estos tres valores en `ROLES`:

- `'admin'` → **Administrador**
- `'tecnico'` → **Técnico de Soporte**
- `'usuario'` → **Usuario Final**

Cruzar los requerimientos de `docs/requerimiento.txt` con estos tres roles nos da la siguiente matriz:

| Módulo / Acción | `admin` (Administrador) | `tecnico` (Técnico) | `usuario` (Usuario Final) |
| :--- | :--- | :--- | :--- |
| **Tickets — Listado** | Ve **todos** los tickets | Ve **todos** los tickets | Solo ve **los tickets que él creó** |
| **Tickets — Seguimiento (vista interna)** | Ve todo, responde, asigna y finaliza | Ve todo, responde, asigna y finaliza | Ve seguimiento de sus tickets, responde y **califica** al finalizar |
| **Dashboard — Métricas y gráficos** | Todo el contenido (global) | Solo métricas de **sus tickets asignados** | Solo información de **sus propios tickets** |
| **Activos — Ver listado** | Sí | Sí | Solo lectura (opcional o bloqueado según menú; no gestiona) |
| **Activos — Registrar** | Sí | Sí | ❌ No (HTTP 403) |
| **Activos — Editar y Seguimiento** | Sí | Sí | ❌ No (HTTP 403) |
| **Activos — Eliminar** | ✅ Sí (únicamente admin) | ❌ No (HTTP 403) | ❌ No (HTTP 403) |
| **Usuarios — Ver y Crear** | Crea `tecnico` (y `usuario` / `admin`) | Solo crea `usuario` (NO `tecnico` ni `admin`) | ❌ No puede crear usuarios (HTTP 403) |

> **Regla de oro de seguridad:**
> Ocultar botones en el Frontend (`dashboard.html` / archivos `.js`) mejora la experiencia visual, pero **no es seguridad**. Toda regla de permiso debe validarse primero en el **Backend (Django)** devolviendo `status=status.HTTP_403_FORBIDDEN`.

---

## 3. Estado Actual del Proyecto vs. Lo que Falta

Esta tabla resume qué ya existe en el código actual y qué ajuste específico se debe hacer en cada archivo:

| Archivo actual | Qué hace hoy | Qué falta según `requerimiento.txt` |
| :--- | :--- | :--- |
| `api/tickets/views.py` → `TicketViewSet.get_queryset` | `admin` ve todo; `tecnico` solo ve asignados o abiertos; `usuario` ve los suyos. | Cambiar `tecnico` para que **vea todos** los tickets en el listado. Soportar `?solo_asignados=1` para su Dashboard. |
| `api/tickets/views.py` → `TicketViewSet.resolver` | Marca el ticket como `'resuelto'`, pero **no valida el rol** del usuario. | Permitir finalizar **solo** a `admin` y `tecnico` (HTTP 403 si es `usuario`). |
| `api/tickets/views.py` → `TicketViewSet.comentarios` | Lista y crea comentarios en `ComentarioTicket`. | Evitar comentar tickets cerrados/resueltos y pasar el ticket a `'en_progreso'` cuando responde un técnico. |
| `api/tickets/views.py` → `TicketViewSet.calificar` | Valida que sea el creador y puntaje 1–5. | Exigir que el ticket ya esté `'resuelto'` o `'cerrado'` antes de calificar. |
| `api/tickets/views.py` → `metricas` y `metricas_detalle` | Calculan métricas sobre `Ticket.objects` (todos los tickets para cualquier rol). | Filtrar las consultas según el rol usando una función simple `obtener_tickets_dashboard(request.user)`. |
| `api/activos/views.py` → `ActivoViewSet` | Permite CRUD completo a cualquier usuario autenticado. | Permitir crear/editar/seguimiento solo a `admin` y `tecnico`; permitir eliminar **solo a `admin`**. |
| `api/usuarios/views.py` → `UserViewSet` | `admin` ve todos, otros solo se ven a sí mismos. No maneja creación con contraseña ni reglas de rol. | Validar creación según rol (`admin` -> crea `tecnico`/`usuario`; `tecnico` -> solo `usuario`; `usuario` -> 403) y hashear contraseña. |
| `assets/models.py` | Tiene `CategoriaActivo` y `ActivoTecnologico`. | Agregar un modelo sencillo `SeguimientoActivo` para guardar el historial de seguimiento de cada equipo. |
| `frontend/dashboard.html` y `core/sesion.js` | Menú fijo igual para todos los roles; `sesion.js` no exporta el objeto de usuario. | Exportar `getUsuarioActual()`, agregar sección **Usuarios** en el menú y ocultar opciones según rol. |
| `frontend/assets/js/modulos/tickets/lista.js` | Muestra la tabla paginada pero **no permite abrir un ticket** ni ver su seguimiento. | Agregar botón **"Seguimiento"** por fila y crear `modulos/tickets/detalle.js` con el flujo completo. |
| `frontend/assets/js/modulos/dashboard/index.js` | Muestra las mismas tarjetas y totales globales para todos. | Adaptar subtítulos y tarjetas según el rol (ej. enviar `?solo_asignados=1` si es `tecnico`). |
| `frontend/assets/js/modulos/activos/lista.js` | Solo muestra una tabla de lectura de activos. | Agregar formulario de registro/edición, panel de seguimiento (`admin`/`tecnico`) y botón eliminar (`admin`). |
| `frontend/assets/js/modulos/usuarios/lista.js` | **No existe todavía.** | Crear módulo simple para listar y crear usuarios según las reglas del rol conectado. |

---

## 4. Cambios en Base de Datos (Modelos)

Los modelos `CustomUser`, `Ticket`, `ComentarioTicket`, `CategoriaActivo` y `ActivoTecnologico` ya tienen todos los campos necesarios para tickets, comentarios, calificaciones y usuarios.

El **único modelo nuevo** necesario es `SeguimientoActivo` dentro de `assets/models.py` para registrar el historial de revisiones, cambios de estado y notas de cada equipo.

### 4.1 Modelo `SeguimientoActivo` en `assets/models.py`

Agregar al final de `assets/models.py`:

```python
class SeguimientoActivo(models.Model):
    """Historial de seguimiento y mantenimiento de un activo"""
    activo = models.ForeignKey(
        ActivoTecnologico,
        on_delete=models.CASCADE,
        related_name='seguimientos',
        verbose_name='Activo'
    )
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        verbose_name='Registrado por'
    )
    estado_nuevo = models.CharField(
        max_length=20,
        choices=ActivoTecnologico.ESTADOS,
        blank=True,
        verbose_name='Nuevo Estado'
    )
    comentario = models.TextField(verbose_name='Detalle del seguimiento')
    fecha = models.DateTimeField(auto_now_add=True, verbose_name='Fecha')

    class Meta:
        verbose_name = 'Seguimiento de Activo'
        verbose_name_plural = 'Seguimientos de Activos'
        ordering = ['-fecha']

    def __str__(self):
        return f"Seguimiento {self.activo.codigo_inventario} ({self.fecha:%Y-%m-%d})"
```

### 4.2 Registro en `assets/admin.py`

```python
from .models import CategoriaActivo, ActivoTecnologico, SeguimientoActivo

@admin.register(SeguimientoActivo)
class SeguimientoActivoAdmin(admin.ModelAdmin):
    list_display = ('activo', 'usuario', 'estado_nuevo', 'fecha')
    list_filter = ('estado_nuevo',)
    search_fields = ('activo__codigo_inventario', 'comentario')
    readonly_fields = ('fecha',)
```

### 4.3 Aplicar migraciones

Después de guardar `assets/models.py`, ejecutar en PowerShell:

```powershell
python manage.py makemigrations assets
python manage.py migrate
python manage.py check
```

---

## 5. Desarrollo Paso a Paso por Módulo

### Módulo 0 — Base de Sesión y Menú por Rol (Frontend)

#### Objetivo
Permitir que cualquier módulo JS consulte el rol del usuario conectado (`admin`, `tecnico`, `usuario`) y mostrar en el menú lateral solo las opciones que corresponden.

#### Archivo 1: `frontend/assets/js/core/sesion.js`
Agregar una función exportada sencilla:

```javascript
export function getUsuarioActual() {
    return userData;
}
```

#### Archivo 2: `frontend/dashboard.html`
Dentro de `<nav class="nav flex-column sidebar-nav">`, agregar el enlace hacia **Usuarios** (junto a Activos):

```html
<a class="nav-link" href="#" data-section="usuarios" aria-label="Usuarios" title="Usuarios">
    <i class="bi bi-people" aria-hidden="true"></i><span class="nav-label">Usuarios</span>
</a>
```

#### Archivo 3: `frontend/assets/js/main.js`
1. Importar `getUsuarioActual` desde `./core/sesion.js` y `loadUsuarios` desde `./modulos/usuarios/lista.js`.
2. Registrar `'usuarios': loadUsuarios` en `configurarNavegacion`.
3. Ocultar los enlaces del menú que no corresponden al rol:

```javascript
const usuario = getUsuarioActual();

// El usuario final no gestiona activos ni crea usuarios
if (usuario.role === 'usuario') {
    document.querySelector('[data-section="activos"]')?.classList.add('d-none');
    document.querySelector('[data-section="usuarios"]')?.classList.add('d-none');
}
```

---

### Módulo 1 — Usuarios del Sistema

#### Reglas del requerimiento
- `admin` puede crear un `tecnico` (y también `usuario` o `admin` si fuera necesario).
- `tecnico` puede crear un `usuario` final.
- `tecnico` **NO** puede crear otro `tecnico` (ni un `admin`).
- `usuario` final **NO** puede crear usuarios.

#### Backend: `api/usuarios/serializers.py`
Agregar un serializer sencillo para creación de usuarios con contraseña encriptada (`set_password`):

```python
class UserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'password', 'email',
            'first_name', 'last_name', 'role', 'telefono', 'departamento'
        ]

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.debe_cambiar_password = True
        user.save()
        return user
```

#### Backend: `api/usuarios/views.py` (`UserViewSet`)
Usar `if / elif / else` explícitos para visibilidad, creación y listado de técnicos:

```python
from .serializers import UserSerializer, UserCreateSerializer

class UserViewSet(viewsets.ModelViewSet):
    """API para gestión de usuarios"""
    queryset = User.objects.all()
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter]
    search_fields = ['username', 'email', 'departamento']

    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        return UserSerializer

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin':
            return User.objects.all().order_by('id')
        elif user.role == 'tecnico':
            # El técnico ve los usuarios finales y su propio perfil
            return User.objects.filter(Q(role='usuario') | Q(id=user.id)).order_by('id')
        return User.objects.filter(id=user.id)

    def create(self, request, *args, **kwargs):
        rol_actual = request.user.role
        rol_nuevo = request.data.get('role', 'usuario')

        if rol_actual == 'usuario':
            return Response(
                {'error': 'Un usuario final no tiene permiso para crear usuarios.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if rol_actual == 'tecnico' and rol_nuevo != 'usuario':
            return Response(
                {'error': 'Un técnico solo puede crear usuarios finales.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Admin puede crear tecnico, usuario o admin
        if rol_nuevo not in ['admin', 'tecnico', 'usuario']:
            return Response(
                {'error': 'Rol inválido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        return super().create(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def tecnicos(self, request):
        """Lista simple de técnicos para asignar tickets"""
        if request.user.role not in ['admin', 'tecnico']:
            return Response({'error': 'Sin permisos'}, status=status.HTTP_403_FORBIDDEN)
        lista = User.objects.filter(role='tecnico', is_active=True).order_by('username')
        return Response(UserSerializer(lista, many=True).data)
```

#### Frontend: `frontend/assets/js/modulos/usuarios/lista.js` (nuevo archivo)

```javascript
import { API_URL } from '../../core/config.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading, panel } from '../../core/ui.js';

export async function loadUsuarios() {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role === 'usuario') {
        container.innerHTML = `<div class="main-inner"><div class="alert alert-warning">No tienes permiso para acceder a esta sección.</div></div>`;
        return;
    }

    // Opciones permitidas en el selector según el rol conectado
    let opcionesRol = '<option value="usuario">Usuario Final</option>';
    if (usuario.role === 'admin') {
        opcionesRol = `
            <option value="tecnico">Técnico de Soporte</option>
            <option value="usuario">Usuario Final</option>
            <option value="admin">Administrador</option>
        `;
    }

    container.innerHTML = `<div class="main-inner">
        ${pageHeading('Administración', 'Usuarios del sistema', 'Crea nuevos usuarios según los permisos de tu rol.')}

        ${panel('Registrar nuevo usuario', 'La clave inicial deberá cambiarse al iniciar sesión.', `
            <div class="panel-body">
                <form id="formNuevoUsuario" class="row g-3">
                    <div class="col-md-4">
                        <label class="form-label">Usuario *</label>
                        <input type="text" class="form-control" id="uUsername" required>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Contraseña inicial *</label>
                        <input type="password" class="form-control" id="uPassword" minlength="6" required>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Rol *</label>
                        <select class="form-select" id="uRole">${opcionesRol}</select>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Nombre</label>
                        <input type="text" class="form-control" id="uFirstName">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Apellido</label>
                        <input type="text" class="form-control" id="uLastName">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Departamento</label>
                        <input type="text" class="form-control" id="uDepartamento">
                    </div>
                    <div class="col-12">
                        <button type="submit" class="btn btn-primary">Crear usuario</button>
                    </div>
                </form>
            </div>
        `)}

        <div id="tablaUsuarios" class="mt-4"></div>
    </div>`;

    document.getElementById('formNuevoUsuario').addEventListener('submit', async function (e) {
        e.preventDefault();
        const body = {
            username: document.getElementById('uUsername').value.trim(),
            password: document.getElementById('uPassword').value,
            role: document.getElementById('uRole').value,
            first_name: document.getElementById('uFirstName').value.trim(),
            last_name: document.getElementById('uLastName').value.trim(),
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
                alert('❌ ' + (data.error || JSON.stringify(data)));
                return;
            }
            alert('✅ Usuario creado correctamente');
            loadUsuarios();
        } catch (err) {
            alert('❌ Error de conexión: ' + err.message);
        }
    });

    await cargarListaUsuarios();
}

async function cargarListaUsuarios() {
    const caja = document.getElementById('tablaUsuarios');
    try {
        const res = await fetch(`${API_URL}/usuarios/`, { headers: getHeaders() });
        const data = await res.json();
        const usuarios = data.results || data || [];

        const filas = usuarios.map(u => `<tr>
            <td>${u.id}</td>
            <td>${esc(u.username)}</td>
            <td>${esc(`${u.first_name || ''} ${u.last_name || ''}`.trim() || '—')}</td>
            <td><span class="pill">${esc(u.role_display || u.role)}</span></td>
            <td>${esc(u.departamento || '—')}</td>
        </tr>`).join('');

        caja.innerHTML = panel('Listado de usuarios', `${usuarios.length} visibles`, `
            <div class="table-responsive"><table class="club-table">
                <thead><tr><th>ID</th><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Departamento</th></tr></thead>
                <tbody>${filas || '<tr><td colspan="5" class="sin-datos">No hay usuarios.</td></tr>'}</tbody>
            </table></div>
        `);
    } catch (err) {
        caja.innerHTML = `<div class="alert alert-danger">Error cargando usuarios: ${esc(err.message)}</div>`;
    }
}
```

---

### Módulo 2 — Listado de Tickets y Vista de Seguimiento

#### Reglas del requerimiento
1. **Quién ve el listado:**
   - `admin`: ve **todos** los tickets.
   - `tecnico`: ve **todos** los tickets y el seguimiento.
   - `usuario`: **solamente** ve los tickets que él creó.
2. **Flujo de seguimiento dentro del ticket:**
   - Paso 1: Usuario crea el ticket.
   - Paso 2: Técnico responde el ticket.
   - Paso 3: Usuario responde el ticket.
   - Paso 4: Técnico responde el ticket (pueden intercambiar varios mensajes).
   - Paso 5: Técnico (o admin) **finaliza** el ticket (`estado = 'resuelto'`).
   - Paso 6: Usuario **califica** el ticket (1 a 5).

#### Backend: `api/tickets/serializers.py`
En `ComentarioSerializer`, agregar `usuario_role` y `usuario_role_display` para identificar visualmente en el hilo quién escribió cada mensaje (Usuario vs. Técnico):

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

#### Backend: `api/tickets/views.py` (`TicketViewSet`)

1. **Visibilidad en `get_queryset()`:**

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
        # El Dashboard del técnico puede pedir ?solo_asignados=1
        if self.request.query_params.get('solo_asignados') == '1':
            return queryset.filter(tecnico_asignado=user)
        return queryset
    return queryset.filter(usuario=user)
```

2. **Seguimiento en `comentarios()`:**

```python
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

    # Si un técnico responde públicamente, el ticket pasa a "En Progreso"
    if request.user.role == 'tecnico' and not es_interno:
        if ticket.tecnico_asignado is None:
            ticket.tecnico_asignado = request.user
            ticket.fecha_asignacion = timezone.now()
        if ticket.estado in ['abierto', 'asignado']:
            ticket.estado = 'en_progreso'
        ticket.save()

    return Response(ComentarioSerializer(comentario).data, status=status.HTTP_201_CREATED)
```

3. **Finalizar ticket en `resolver()`:**

```python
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
    if ticket.fecha_creacion:
        delta = ticket.fecha_resolucion - ticket.fecha_creacion
        ticket.tiempo_respuesta_minutos = int(delta.total_seconds() / 60)
    ticket.save()
    return Response(TicketSerializer(ticket).data)
```

4. **Calificar ticket en `calificar()`:**

```python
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
```

#### Frontend: `frontend/assets/js/modulos/tickets/lista.js`
1. Importar `loadDetalleTicket` desde `./detalle.js`.
2. Agregar una columna `Acciones` en `TICKET_COLUMNS`: `{ key: 'acciones', label: 'Seguimiento' }`.
3. En cada fila de `ticketsTableHtml`, agregar el botón:

```html
<td>
    <button type="button" class="btn btn-sm btn-outline-primary" data-ver-ticket="${t.id}">
        Ver seguimiento
    </button>
</td>
```

4. En el listener de `#ticketsTable`, detectar el clic sobre `[data-ver-ticket]` y llamar `loadDetalleTicket(Number(btn.dataset.verTicket))`.

#### Frontend: `frontend/assets/js/modulos/tickets/detalle.js` (nuevo archivo)

```javascript
import { API_URL } from '../../core/config.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, PRIORIDAD_PILL, pageHeading, panel } from '../../core/ui.js';
import { loadTickets } from './lista.js';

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

        // Línea de tiempo de pasos del ticket
        const pasoAsignado = ticket.tecnico_asignado ? '✅' : '⏳';
        const pasoFinalizado = estaFinalizado ? '✅' : '⏳';
        const pasoCalificado = ticket.satisfaccion_usuario ? `✅ (${ticket.satisfaccion_usuario}/5)` : '⏳';

        const timelineHtml = `
            <div class="alert alert-light border mb-3">
                <strong>Flujo del ticket:</strong>
                1. ✅ Creado por ${esc(ticket.usuario_nombre)} →
                2. ${pasoAsignado} Técnico (${esc(ticket.tecnico_nombre || 'Pendiente')}) →
                3. 💬 Respuestas (${comentarios.length}) →
                4. ${pasoFinalizado} Finalizado →
                5. ${pasoCalificado} Calificado
            </div>
        `;

        // Hilo de conversación
        const hiloHtml = comentarios.length
            ? comentarios.map(c => `
                <div class="border rounded p-3 mb-2 ${c.usuario_role === 'usuario' ? 'bg-light' : 'bg-white'}">
                    <div class="d-flex justify-content-between mb-1">
                        <strong>${esc(c.usuario_nombre)} <span class="badge bg-secondary">${esc(c.usuario_role_display || c.usuario_role)}</span></strong>
                        <small class="text-muted">${new Date(c.fecha).toLocaleString('es-ES')}</small>
                    </div>
                    <p class="mb-0">${esc(c.texto)}</p>
                </div>
            `).join('')
            : '<p class="text-muted mb-0">Aún no hay respuestas en este ticket.</p>';

        // Formulario para responder (si no está finalizado)
        const formRespuestaHtml = !estaFinalizado ? `
            <form id="formResponderTicket" class="mt-3">
                <label class="form-label">Nueva respuesta</label>
                <textarea class="form-control mb-2" id="textoRespuesta" rows="3" required placeholder="Escribe tu respuesta..."></textarea>
                <button type="submit" class="btn btn-primary">Enviar respuesta</button>
            </form>
        ` : '<div class="alert alert-success mt-3 mb-0">Este ticket ya fue finalizado.</div>';

        // Botón finalizar (solo admin o técnico, cuando no esté finalizado)
        const botonFinalizarHtml = (esStaff && !estaFinalizado)
            ? `<button type="button" id="btnFinalizarTicket" class="btn btn-success">Finalizar ticket</button>`
            : '';

        // Bloque de calificación (solo el usuario creador, cuando ya está finalizado)
        let calificacionHtml = '';
        if (estaFinalizado && esCreador && !ticket.satisfaccion_usuario) {
            calificacionHtml = panel('Calificar atención', 'Selecciona una puntuación del 1 al 5.', `
                <div class="panel-body">
                    <div class="d-flex gap-2">
                        ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="btn btn-outline-warning" data-calificar="${n}">⭐ ${n}</button>`).join('')}
                    </div>
                </div>
            `);
        } else if (ticket.satisfaccion_usuario) {
            calificacionHtml = `<div class="alert alert-info mt-3">Calificación del usuario: <strong>${ticket.satisfaccion_usuario} / 5 ⭐</strong></div>`;
        }

        container.innerHTML = `<div class="main-inner">
            <div class="mb-3">
                <button type="button" id="btnVolverTickets" class="btn btn-outline-secondary btn-sm">← Volver al listado</button>
            </div>
            ${pageHeading(`Ticket #${ticket.id}`, esc(ticket.titulo), `Estado: ${esc(ticket.estado_display)} · Categoría: ${esc(ticket.categoria_display)}`)}
            ${timelineHtml}

            ${panel('Detalle del problema', `Prioridad: ${esc(ticket.prioridad_display)}`, `
                <div class="panel-body">
                    <p>${esc(ticket.descripcion)}</p>
                    <div class="d-flex gap-2 align-items-center flex-wrap">
                        <span class="pill ${PRIORIDAD_PILL[ticket.prioridad] || ''}">${esc(ticket.prioridad_display)}</span>
                        ${botonFinalizarHtml}
                        ${esStaff && !estaFinalizado ? '<div id="cajaAsignarTecnico" class="d-flex gap-2"></div>' : ''}
                    </div>
                </div>
            `)}

            <div class="mt-3">
                ${panel('Seguimiento y respuestas', 'Historial de mensajes entre usuario y técnico.', `<div class="panel-body">${hiloHtml}${formRespuestaHtml}</div>`)}
            </div>

            <div class="mt-3">${calificacionHtml}</div>
        </div>`;

        document.getElementById('btnVolverTickets').addEventListener('click', loadTickets);

        if (esStaff && !estaFinalizado) {
            cargarSelectorTecnico(ticket);
        }

        document.getElementById('formResponderTicket')?.addEventListener('submit', async function (e) {
            e.preventDefault();
            const texto = document.getElementById('textoRespuesta').value.trim();
            const res = await fetch(`${API_URL}/tickets/${ticketId}/comentarios/`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ texto })
            });
            if (res.ok) {
                loadDetalleTicket(ticketId);
            } else {
                const err = await res.json();
                alert('❌ ' + (err.error || 'No se pudo enviar la respuesta'));
            }
        });

        document.getElementById('btnFinalizarTicket')?.addEventListener('click', async function () {
            if (!confirm('¿Marcar este ticket como finalizado?')) return;
            const res = await fetch(`${API_URL}/tickets/${ticketId}/resolver/`, {
                method: 'POST',
                headers: getHeaders()
            });
            if (res.ok) {
                alert('✅ Ticket finalizado');
                loadDetalleTicket(ticketId);
            } else {
                const err = await res.json();
                alert('❌ ' + (err.error || 'No se pudo finalizar'));
            }
        });

        document.querySelectorAll('[data-calificar]').forEach(btn => {
            btn.addEventListener('click', async function () {
                const puntuacion = Number(this.dataset.calificar);
                const res = await fetch(`${API_URL}/tickets/${ticketId}/calificar/`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ puntuacion })
                });
                if (res.ok) {
                    alert('✅ Gracias por tu calificación');
                    loadDetalleTicket(ticketId);
                } else {
                    const err = await res.json();
                    alert('❌ ' + (err.error || 'No se pudo calificar'));
                }
            });
        });
    } catch (err) {
        container.innerHTML = `<div class="main-inner"><div class="alert alert-danger">Error: ${esc(err.message)}</div></div>`;
    }
}

async function cargarSelectorTecnico(ticket) {
    const caja = document.getElementById('cajaAsignarTecnico');
    if (!caja) return;
    const res = await fetch(`${API_URL}/usuarios/tecnicos/`, { headers: getHeaders() });
    if (!res.ok) return;
    const tecnicos = await res.json();
    const lista = tecnicos.results || tecnicos || [];

    caja.innerHTML = `
        <select id="selectTecnico" class="form-select form-select-sm" style="width:auto">
            <option value="">-- Asignar técnico --</option>
            ${lista.map(t => `<option value="${t.id}" ${t.id === ticket.tecnico_asignado ? 'selected' : ''}>${esc(t.username)}</option>`).join('')}
        </select>
        <button type="button" id="btnAsignarTecnico" class="btn btn-sm btn-outline-primary">Asignar</button>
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
}
```

---

### Módulo 3 — Dashboard por Rol

#### Reglas del requerimiento
- `admin`: ve **todo** el contenido.
- `tecnico`: solamente ve las métricas de **sus tickets asignados**.
- `usuario`: solamente ve información de **sus tickets** (los que él creó).

#### Backend: `api/tickets/views.py`
Crear una función auxiliar sencilla antes de `TicketViewSet` y reutilizarla en `metricas` y `metricas_detalle`:

```python
def obtener_tickets_dashboard(user):
    """Devuelve los tickets que corresponden al dashboard según el rol."""
    if user.role == 'admin':
        return Ticket.objects.all()
    elif user.role == 'tecnico':
        return Ticket.objects.filter(tecnico_asignado=user)
    return Ticket.objects.filter(usuario=user)
```

Luego, dentro de `TicketViewSet.metricas` y `TicketViewSet.metricas_detalle`:
- Reemplazar `Ticket.objects` por `base_qs = obtener_tickets_dashboard(request.user)`.
- Ejemplo en `metricas()`:

```python
base_qs = obtener_tickets_dashboard(request.user)
tickets_por_estado = base_qs.values('estado').annotate(count=Count('id'))
tickets_por_prioridad = base_qs.values('prioridad').annotate(count=Count('id'))
tickets_resueltos = base_qs.filter(tiempo_respuesta_minutos__isnull=False)
...
'total_tickets': base_qs.count(),
'tickets_abiertos': base_qs.filter(estado='abierto').count(),
'tickets_resueltos': base_qs.filter(estado='resuelto').count(),
```

Y hacer exactamente el mismo reemplazo (`Ticket.objects` -> `base_qs`) en `metricas_detalle()` para `horas_resolucion`, `periodo`, `abiertos`, `en_periodo`, `resueltos_dia`, `por_prioridad` y `por_categoria`.

#### Frontend: `frontend/assets/js/modulos/dashboard/index.js`
1. Importar `getUsuarioActual` desde `../../core/sesion.js`.
2. Para la lista de "Últimos tickets" del dashboard, si el rol es `'tecnico'`, pedir `/api/tickets/?solo_asignados=1`:

```javascript
const usuario = getUsuarioActual();
const urlTickets = usuario.role === 'tecnico'
    ? `${API_URL}/tickets/?solo_asignados=1`
    : `${API_URL}/tickets/`;
```

3. Ajustar el texto del encabezado y ocultar tarjetas que no aplican al usuario final con `if` simples:
   - Si `usuario.role === 'admin'`: subtítulo `"Lectura global de todos los tickets del sistema."` y mostrar todas las tarjetas.
   - Si `usuario.role === 'tecnico'`: subtítulo `"Métricas de tus tickets asignados."` (ocultar tarjeta `"Sin asignar"` porque todos los suyos ya están asignados).
   - Si `usuario.role === 'usuario'`: subtítulo `"Resumen de tus tickets creados."` y ocultar el bloque `"Indicadores de gestión"` (que contiene `"Sin asignar"` y `"Precisión de la IA"`), dejando `"Volumen y resultados"`, `"Tendencias"` y `"Últimos tickets"`.

---

### Módulo 4 — Activos (Registro, Edición, Eliminación y Seguimiento)

#### Reglas del requerimiento
- **Quién registra un activo:** `admin` y `tecnico`.
- **Quién puede editar y registrar seguimiento:** `admin` y `tecnico`.
- **Quién puede eliminar:** **solamente `admin`**.

#### Backend: `api/activos/serializers.py`
Agregar el serializer para el modelo `SeguimientoActivo`:

```python
from assets.models import ActivoTecnologico, CategoriaActivo, SeguimientoActivo

class SeguimientoActivoSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    estado_nuevo_display = serializers.CharField(source='get_estado_nuevo_display', read_only=True)

    class Meta:
        model = SeguimientoActivo
        fields = [
            'id', 'activo', 'usuario', 'usuario_nombre',
            'estado_nuevo', 'estado_nuevo_display', 'comentario', 'fecha'
        ]
        read_only_fields = ['id', 'activo', 'usuario', 'fecha']
```

#### Backend: `api/activos/views.py` (`ActivoViewSet`)
Proteger cada acción de escritura con condicionales claros y agregar la acción `seguimiento`:

```python
from .serializers import (
    ActivoSerializer, CategoriaActivoSerializer, SeguimientoActivoSerializer
)
)
from assets.models import ActivoTecnologico, CategoriaActivo, SeguimientoActivo

class ActivoViewSet(viewsets.ModelViewSet):
    """API para gestión de activos"""
    queryset = ActivoTecnologico.objects.all()
    serializer_class = ActivoSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['estado', 'categoria']
    search_fields = ['nombre', 'codigo_inventario', 'modelo', 'serie']

    def create(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden registrar activos.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden editar activos.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden editar activos.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede eliminar activos.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['get', 'post'])
    def seguimiento(self, request, pk=None):
        """Ver historial o registrar un seguimiento del activo"""
        activo = self.get_object()

        if request.method == 'GET':
            historial = activo.seguimientos.all()
            return Response(SeguimientoActivoSerializer(historial, many=True).data)

        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden registrar seguimiento.'},
                status=status.HTTP_403_FORBIDDEN
            )

        comentario = (request.data.get('comentario') or '').strip()
        estado_nuevo = request.data.get('estado_nuevo', '')
        if not comentario:
            return Response(
                {'error': 'El comentario de seguimiento es obligatorio.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        registro = SeguimientoActivo.objects.create(
            activo=activo,
            usuario=request.user,
            estado_nuevo=estado_nuevo,
            comentario=comentario
        )

        # Si se indicó un cambio de estado, actualizar el activo
        estados_validos = [clave for clave, _ in ActivoTecnologico.ESTADOS]
        if estado_nuevo in estados_validos:
            activo.estado = estado_nuevo
            activo.fecha_ultimo_mantenimiento = timezone.localdate()
            activo.save()

        return Response(SeguimientoActivoSerializer(registro).data, status=status.HTTP_201_CREATED)
```

#### Frontend: `frontend/assets/js/modulos/activos/lista.js`
Para mantener el código Junior y sin librerías nuevas, usar un panel inline arriba/abajo de la tabla para el formulario (crear o editar) y otro panel para ver/agregar seguimiento:

1. Leer `const usuario = getUsuarioActual();`.
2. Definir banderas booleanas simples:
   - `const puedeEditar = usuario.role === 'admin' || usuario.role === 'tecnico';`
   - `const puedeEliminar = usuario.role === 'admin';`
3. Si `puedeEditar`, mostrar botón **`+ Registrar activo`**.
4. En el formulario de activo, cargar las categorías desde `GET /api/categorias/` para llenar el `<select>` (si no hay categorías creadas aún, mostrar aviso para crearlas en `/admin/` o agregar un campo rápido).
   - Campos mínimos obligatorios de `ActivoTecnologico`: `codigo_inventario`, `nombre`, `categoria` (ID), `modelo`, `fecha_adquisicion`, `estado`.
5. En cada fila de la tabla, mostrar botones según rol:
   - Si `puedeEditar`: botones **Editar** (`PUT /api/activos/{id}/`) y **Seguimiento** (`GET/POST /api/activos/{id}/seguimiento/`).
   - Si `puedeEliminar`: botón **Eliminar** (`DELETE /api/activos/{id}/` con `confirm('¿Eliminar este activo?')`).

---

## 6. Orden Recomendado de Implementación (Checklist)

Seguir este orden evita bloquear un módulo por falta de datos o endpoints de otro:

### Fase 1: Base de datos y sesión
- [x] Agregar el modelo `SeguimientoActivo` en `assets/models.py` y registrarlo en `assets/admin.py`.
- [x] Ejecutar `python manage.py makemigrations assets` y `python manage.py migrate`.
- [x] Exportar `getUsuarioActual()` en `frontend/assets/js/core/sesion.js`.
- [x] Agregar enlace `Usuarios` en `frontend/dashboard.html` y ocultar opciones según rol en `frontend/assets/js/main.js`.

### Fase 2: Usuarios del sistema
- [x] Agregar `UserCreateSerializer` en `api/usuarios/serializers.py`.
- [x] Actualizar `UserViewSet` (`get_queryset`, `create`, `@action tecnicos`) en `api/usuarios/views.py`.
- [x] Crear `frontend/assets/js/modulos/usuarios/` (`lista.js`, `crear.js`, `editar.js`) y conectarlo en `frontend/assets/js/main.js`.

### Fase 3: Tickets y Seguimiento
- [x] Actualizar `ComentarioSerializer` en `api/tickets/serializers.py` con `usuario_role` y `usuario_role_display`.
- [x] Actualizar `TicketViewSet` (`get_queryset`, `comentarios`, `resolver`, `calificar`) en `api/tickets/views.py`.
- [x] Agregar botón **"Ver seguimiento"** en `frontend/assets/js/modulos/tickets/lista.js`.
- [x] Crear `frontend/assets/js/modulos/tickets/detalle.js` con respuestas, asignación, finalización y calificación.

### Fase 4: Dashboard por rol
- [x] Crear `obtener_tickets_dashboard(user)` en `api/tickets/views.py` y aplicarlo en `metricas()` y `metricas_detalle()`.
- [x] Actualizar `frontend/assets/js/modulos/dashboard/index.js` para adaptar textos, tarjetas y `?solo_asignados=1`.

### Fase 5: Activos y Seguimiento
- [x] Agregar `SeguimientoActivoSerializer` en `api/activos/serializers.py`.
- [x] Proteger `create`, `update`, `partial_update`, `destroy` y agregar `@action seguimiento` en `ActivoViewSet` (`api/activos/views.py`).
- [x] Actualizar `frontend/assets/js/modulos/activos/lista.js` (y pantallas `formulario.js`, `seguimiento.js`) con registro/edición, vista de seguimiento y botón eliminar solo para `admin`.

---

## 7. Guía de Pruebas Manuales (QA Paso a Paso)

Antes de probar, asegurarse de tener 3 usuarios de prueba con los 3 roles (`admin`, `tecnico1`, `usuario1`) y al menos 1 categoría de activo creada en `/admin/`.

### Caso 1: Permisos de Usuarios
1. Iniciar sesión como `admin` -> Ir a **Usuarios** -> Verificar que puede crear a `tecnico1` con rol `tecnico`.
2. Iniciar sesión como `tecnico1` -> Ir a **Usuarios** -> Verificar que el selector solo muestra `Usuario Final` y crea a `usuario1`.
3. Probar desde consola del navegador o Postman un `POST /api/usuarios/` con el token de `tecnico1` enviando `"role": "tecnico"` -> **Debe responder HTTP 403**.
4. Iniciar sesión como `usuario1` -> Verificar que el menú **Usuarios** no aparece y un `POST /api/usuarios/` directo responde **HTTP 403**.

### Caso 2: Flujo completo de Tickets y Seguimiento
1. Con `usuario1`: crear un nuevo ticket ("No enciende mi monitor"). Verificar que en **Tickets** solo ve sus propios tickets.
2. Con `tecnico1`: entrar a **Tickets** -> Verificar que ve **todos** los tickets -> Abrir **"Ver seguimiento"** del ticket creado -> Enviar una respuesta -> Verificar que el estado cambia a **En Progreso**.
3. Con `usuario1`: abrir el ticket -> Ver la respuesta del técnico -> Enviar una respuesta de vuelta.
4. Con `tecnico1`: responder nuevamente y hacer clic en **"Finalizar ticket"** -> El estado cambia a **Resuelto**.
5. Con `usuario1`: abrir el ticket finalizado -> Verificar que aparece el bloque de calificación (1–5 ⭐), enviar calificación 5 -> Verificar que queda guardada y ya no permite volver a responder ni calificar.
6. Confirmar que si `usuario1` intenta llamar a `POST /api/tickets/{id}/resolver/`, el servidor responde **HTTP 403**.

### Caso 3: Dashboard por rol
1. Con `admin`: verificar que el Dashboard muestra el total global de tickets del sistema.
2. Con `tecnico1`: verificar que el Dashboard muestra **únicamente** las métricas y tickets donde `tecnico_asignado` es `tecnico1`.
3. Con `usuario1`: verificar que el Dashboard muestra **únicamente** las métricas y tickets creados por `usuario1`.

### Caso 4: Activos (Registro, Edición, Seguimiento y Eliminación)
1. Con `tecnico1`: ir a **Activos** -> Registrar un equipo nuevo -> Editarlo -> Abrir **Seguimiento**, agregar una nota y cambiar estado a `En Mantenimiento`.
2. Con `tecnico1`: verificar que **no aparece** el botón **Eliminar** (y si intenta `DELETE /api/activos/{id}/` por API, responde **HTTP 403**).
3. Con `admin`: verificar que **sí aparece** el botón **Eliminar** y puede eliminar el activo de prueba.
4. Con `usuario1`: verificar que si intenta `POST`, `PUT` o `DELETE` sobre `/api/activos/`, el servidor responde **HTTP 403**.
