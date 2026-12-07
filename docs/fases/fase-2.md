# Fase 2 — Usuarios del Sistema

**Fecha:** 2026-12-07  
**Estado:** 📝 En revisión (pendiente de programar)  
**Objetivo:** Permitir la creación y visualización de usuarios desde el sistema respetando las reglas de permisos por rol, y dejar listo el endpoint de técnicos para la Fase 3.

> **Nota de trabajo:** Este documento describe **qué vamos a programar y por qué** antes de tocar ningún archivo de código. Una vez lo revises y apruebes, pasaremos a implementar estos cambios paso a paso.

---

## 1. Reglas de negocio (según `docs/requerimiento.txt`)

Los roles definidos en [users/models.py](file:///c:/laragon/www/proyecto-python/users/models.py#L7-L11) son:
- `'admin'` → Administrador
- `'tecnico'` → Técnico de Soporte
- `'usuario'` → Usuario Final

Las reglas que debe cumplir el módulo de Usuarios son:

| Quién inicia sesión | Qué usuarios puede ver en el listado | Qué usuarios puede crear | Qué responde el servidor si intenta algo prohibido |
| :--- | :--- | :--- | :--- |
| **`admin`** | Todos los usuarios | `tecnico`, `usuario` y `admin` | — |
| **`tecnico`** | Usuarios finales (`role='usuario'`) y su propio usuario | **Solamente** `usuario` final (`NO` puede crear `tecnico` ni `admin`) | `HTTP 403 Forbidden` |
| **`usuario`** | Solo su propio perfil (no ve el módulo Usuarios en el menú) | **Ninguno** (no puede crear usuarios) | `HTTP 403 Forbidden` |

---

## 2. Archivos que se tocarán al programar la Fase 2

| Archivo | Acción | Propósito |
| :--- | :--- | :--- |
| [api/serializers.py](file:///c:/laragon/www/proyecto-python/api/serializers.py) | Modificar | Agregar `UserCreateSerializer` para crear usuarios con contraseña encriptada y `debe_cambiar_password = True`. |
| [api/views.py](file:///c:/laragon/www/proyecto-python/api/views.py) | Modificar | Actualizar `UserViewSet` con `if / elif / else` simples para listar, crear, proteger edición/borrado y listar técnicos. |
| `frontend/assets/js/modulos/usuarios/lista.js` | Crear | Nueva pantalla con formulario de registro (roles filtrados) y tabla de usuarios visibles. |
| [frontend/assets/js/main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js) | Modificar | Reemplazar el aviso temporal `loadUsuariosPendiente` por `loadUsuarios`. |

---

## 3. Explicación detallada archivo por archivo

### Archivo 1: `api/serializers.py` (Backend)

#### Cómo está hoy
Actualmente en [api/serializers.py](file:///c:/laragon/www/proyecto-python/api/serializers.py#L10-L20) solo existe `UserSerializer`, que muestra los datos del usuario (`id`, `username`, `email`, `first_name`, `last_name`, `role`, `role_display`, `telefono`, `departamento`, `debe_cambiar_password`), pero **no incluye el campo `password`**, por lo que no sirve para crear un usuario nuevo desde la API.

#### Qué vamos a agregar
Debajo de `UserSerializer`, agregaremos `UserCreateSerializer`:

```python
class UserCreateSerializer(serializers.ModelSerializer):
    """Serializer simple para crear usuarios guardando la contraseña encriptada"""
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'password', 'email',
            'first_name', 'last_name', 'role', 'telefono', 'departamento'
        ]
        read_only_fields = ['id']

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.debe_cambiar_password = True
        user.save()
        return user
```

#### Conceptos Junior clave
- `write_only=True`: le dice a Django REST Framework que `password` se acepta al enviar datos (`POST`), pero **nunca se devuelve** en la respuesta JSON por seguridad.
- `min_length=6`: coincide con el `MinimumLengthValidator` (`min_length: 6`) configurado en [core/settings.py](file:///c:/laragon/www/proyecto-python/core/settings.py#L84-L85).
- `validated_data.pop('password')`: saca la contraseña en texto plano para que no se guarde así en la base de datos.
- `user.set_password(password)`: encripta (hashea) la contraseña usando el sistema estándar de Django. Si guardáramos la contraseña directo sin `set_password`, el usuario no podría iniciar sesión.
- `user.debe_cambiar_password = True`: al igual que en el primer acceso del admin, obliga al usuario nuevo a cambiar su clave inicial en [cambiar-password.html](file:///c:/laragon/www/proyecto-python/frontend/cambiar-password.html) la primera vez que entre (esto ya funciona en [login.html](file:///c:/laragon/www/proyecto-python/frontend/login.html#L127-L129)).

---

### Archivo 2: `api/views.py` → `UserViewSet` (Backend)

#### Cómo está hoy
Hoy en [api/views.py](file:///c:/laragon/www/proyecto-python/api/views.py#L25-L37):
- `UserViewSet` usa siempre `serializer_class = UserSerializer`.
- `get_queryset()` devuelve todos los usuarios si es `'admin'`, y solo su propio usuario (`id=self.request.user.id`) para cualquier otro rol.
- **No tiene validaciones** en `create()`, `update()`, `partial_update()` ni `destroy()`, por lo que cualquier usuario autenticado podría intentar llamar a `POST /api/usuarios/` o `PUT /api/usuarios/{id}/`.

#### Qué vamos a cambiar
1. **Importar `UserCreateSerializer`** junto a `UserSerializer` al inicio de `api/views.py`.
2. **Elegir serializer según la acción** (`get_serializer_class`): usa `UserCreateSerializer` cuando `self.action == 'create'`, y `UserSerializer` en todo lo demás.
3. **Ajustar visibilidad (`get_queryset`)**:
   - `admin`: ve todos los usuarios.
   - `tecnico`: ve los usuarios con `role='usuario'` (los usuarios finales que atiende/crea) **y** su propio registro (`id=user.id`), usando `Q(role='usuario') | Q(id=user.id)`.
   - `usuario`: solo se ve a sí mismo (`id=user.id`).
4. **Validar creación por rol (`create`)** con `if / elif` directos:
   - Si es `'usuario'` → responde `HTTP 403`.
   - Si es `'tecnico'` y el rol nuevo es distinto de `'usuario'` → responde `HTTP 403`.
   - Si el rol enviado no está en `['admin', 'tecnico', 'usuario']` → responde `HTTP 400`.
5. **Proteger edición y eliminación (`update`, `partial_update`, `destroy`)**:
   - Si `request.user.role != 'admin'` → responde `HTTP 403`.
   - *¿Por qué es importante?* Porque sin esto, un técnico podría editar a un usuario existente (`PUT /api/usuarios/5/`) y cambiarle el campo `role` a `'tecnico'` o `'admin'`, saltándose la regla de creación.
6. **Agregar acción `GET /api/usuarios/tecnicos/`**:
   - Solo para `admin` y `tecnico` (403 si es `usuario`).
   - Devuelve los usuarios activos con `role='tecnico'`. Esto deja listo el selector de técnicos que necesitaremos en la **Fase 3** para asignar tickets.

#### Código propuesto para `UserViewSet`

```python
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
            return User.objects.filter(Q(role='usuario') | Q(id=user.id)).order_by('id')
        return User.objects.filter(id=user.id)

    def create(self, request, *args, **kwargs):
        rol_actual = request.user.role
        rol_nuevo = request.data.get('role', 'usuario')

        if rol_actual == 'usuario':
            return Response(
                {'error': 'Un usuario final no puede crear usuarios.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if rol_actual == 'tecnico' and rol_nuevo != 'usuario':
            return Response(
                {'error': 'Un técnico solo puede crear usuarios finales.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if rol_nuevo not in ['admin', 'tecnico', 'usuario']:
            return Response(
                {'error': 'Rol inválido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede editar usuarios.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede editar usuarios.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede eliminar usuarios.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def tecnicos(self, request):
        """Lista simple de técnicos activos para asignar tickets (se usará en Fase 3)"""
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Sin permisos'},
                status=status.HTTP_403_FORBIDDEN
            )
        lista = User.objects.filter(role='tecnico', is_active=True).order_by('username')
        return Response(UserSerializer(lista, many=True).data)
```

> **Nota:** Las acciones `@action perfil` y `@action cambiar_password` que ya existen en `UserViewSet` se mantienen exactamente iguales, sin cambios.

---

### Archivo 3: `frontend/assets/js/modulos/usuarios/lista.js` (Frontend — archivo nuevo)

#### Qué hará este módulo
1. Leerá el usuario conectado con `getUsuarioActual()`.
2. Si `usuario.role === 'usuario'`, mostrará un aviso de que no tiene permisos y detendrá la carga.
3. Armará un formulario sencillo con Bootstrap 5 usando `pageHeading` y `panel` de [ui.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/core/ui.js):
   - Si es `admin`, el `<select>` de **Rol** mostrará `Técnico de Soporte`, `Usuario Final` y `Administrador`.
   - Si es `tecnico`, el `<select>` de **Rol** solo mostrará `Usuario Final`.
4. Al enviar el formulario, hará `fetch('${API_URL}/usuarios/', { method: 'POST', ... })`:
   - Si el backend responde bien, mostrará `✅ Usuario creado correctamente` y recargará la vista.
   - Si hay error (por ejemplo, usuario repetido o sin permiso), mostrará el error devuelto por la API.
5. Debajo del formulario, llamará a `GET /api/usuarios/` y dibujará una tabla usando `esc(...)` para proteger el texto contra HTML malicioso.

#### Código completo propuesto

```javascript
// Gestión de usuarios: creación según rol y listado de usuarios visibles.
import { API_URL } from '../../core/config.js';
import { getHeaders, getUsuarioActual } from '../../core/sesion.js';
import { esc, pageHeading, panel } from '../../core/ui.js';

export async function loadUsuarios() {
    const container = document.getElementById('mainContent');
    const usuario = getUsuarioActual();

    if (usuario.role === 'usuario') {
        container.innerHTML = `<div class="main-inner">
            <div class="alert alert-warning">No tienes permiso para acceder a esta sección.</div>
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
        ${pageHeading('Administración', 'Usuarios del sistema', 'Registra nuevos usuarios según los permisos de tu rol.')}

        ${panel('Registrar nuevo usuario', 'La contraseña inicial deberá cambiarse en el primer inicio de sesión.', `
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
                        <label class="form-label" for="uDepartamento">Departamento</label>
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
                alert('❌ Error: ' + (data.error || JSON.stringify(data)));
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
        if (!res.ok) throw new Error('No se pudo cargar la lista de usuarios');
        const data = await res.json();
        const usuarios = data.results || data || [];

        const filas = usuarios.map(u => `<tr>
            <td>${u.id}</td>
            <td>${esc(u.username)}</td>
            <td>${esc(`${u.first_name || ''} ${u.last_name || ''}`.trim() || '—')}</td>
            <td><span class="pill">${esc(u.role_display || u.role)}</span></td>
            <td>${esc(u.departamento || '—')}</td>
        </tr>`).join('');

        caja.innerHTML = panel('Listado de usuarios', `${usuarios.length} usuarios visibles`, `
            <div class="table-responsive"><table class="club-table">
                <thead><tr><th>ID</th><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Departamento</th></tr></thead>
                <tbody>${filas || '<tr><td colspan="5" class="sin-datos">No hay usuarios.</td></tr>'}</tbody>
            </table></div>
        `);
    } catch (err) {
        caja.innerHTML = `<div class="alert alert-danger">Error: ${esc(err.message)}</div>`;
    }
}
```

---

### Archivo 4: `frontend/assets/js/main.js` (Frontend — modificación)

En [main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js):
1. Quitar el import de `{ pageHeading, panel }` y la función temporal `loadUsuariosPendiente`.
2. Importar `{ loadUsuarios } from './modulos/usuarios/lista.js';`.
3. Cambiar `'usuarios': loadUsuariosPendiente` por `'usuarios': loadUsuarios`.

---

## 4. Cómo viaja la petición paso a paso (ejemplo: crear un usuario)

1. El usuario (`admin` o `tecnico`) llena el formulario en `lista.js` y pulsa **Crear usuario**.
2. `fetch()` envía un `POST` a `/api/usuarios/` con el token JWT en `Authorization: Bearer ...` y los datos en JSON.
3. Apache redirige `/api/usuarios/` hacia Django en `127.0.0.1:8001`.
4. `UserViewSet.create()` revisa `request.user.role`:
   - Si no tiene permiso → devuelve `403` sin tocar la base de datos.
   - Si tiene permiso → llama a `UserCreateSerializer`.
5. `UserCreateSerializer.create()` encripta la contraseña con `set_password()`, marca `debe_cambiar_password = True` y guarda el registro en `db.sqlite3`.
6. El frontend recibe la respuesta `201 Created`, muestra `✅ Usuario creado correctamente` y vuelve a pedir `GET /api/usuarios/` para refrescar la tabla.

---

## 5. Plan de pruebas (cuando terminemos de programar la Fase 2)

Una vez implementados estos 4 archivos y reiniciado Django, probaremos en `https://proyecto-python.test/`:

- [ ] **Prueba 1 (`admin`):** iniciar sesión con `admin`, entrar a **Usuarios**, crear a `tecnico1` con rol `tecnico` y verificar que aparece en la tabla.
- [ ] **Prueba 2 (`tecnico1`):** iniciar sesión con `tecnico1` (cambiar contraseña si la pide por `debe_cambiar_password`), entrar a **Usuarios**, verificar que el `<select>` **solo** muestra `Usuario Final` y crear a `usuario1`.
- [ ] **Prueba 3 (bloqueo `tecnico` → `tecnico`):** verificar por API (`POST /api/usuarios/` con token de `tecnico1` y `"role": "tecnico"`) que Django responde `HTTP 403`.
- [ ] **Prueba 4 (`usuario1`):** iniciar sesión con `usuario1`, verificar que no ve el menú **Usuarios** ni **Activos**, y confirmar por API (`POST /api/usuarios/` con token de `usuario1`) que Django responde `HTTP 403`.
- [ ] **Prueba 5 (endpoint auxiliares):** verificar que `GET /api/usuarios/tecnicos/` devuelve `[tecnico1]` para `admin` y `tecnico1`, y responde `HTTP 403` para `usuario1`.
