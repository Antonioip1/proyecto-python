# Fase 2 — Usuarios del Sistema

**Fecha:** 2026-12-07  
**Estado:** ✅ Completada  
**Objetivo:** Permitir la creación y visualización de usuarios desde el sistema respetando las reglas de permisos por rol, y dejar listo el endpoint de técnicos para la Fase 3.

> **Nota de trabajo:** La implementación documentada en este archivo ya fue programada y verificada por API. Puedes revisar cada archivo implementado y probar la pantalla en `https://proyecto-python.test/`.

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
| [api/usuarios/serializers.py](file:///c:/laragon/www/proyecto-python/api/usuarios/serializers.py) | Modificar | Agregar `UserCreateSerializer` para crear usuarios con contraseña encriptada y `debe_cambiar_password = True`. |
| [api/usuarios/views.py](file:///c:/laragon/www/proyecto-python/api/usuarios/views.py) | Modificar | Actualizar `UserViewSet` con `if / elif / else` simples para listar, crear, proteger edición/borrado y listar técnicos. |
| [frontend/assets/js/modulos/usuarios/lista.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/lista.js) | Crear | Pantalla de listado limpio con botón **`+ Crear usuario`** (`admin`/`tecnico`) y botón **`Editar`** por fila (`admin`). |
| [frontend/assets/js/modulos/usuarios/crear.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/crear.js) | Crear | Pantalla aparte para crear un usuario nuevo (`POST /api/usuarios/`) con selector de rol filtrado. |
| [frontend/assets/js/modulos/usuarios/editar.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/editar.js) | Crear | Pantalla aparte para editar un usuario existente (`PATCH /api/usuarios/{id}/`), exclusiva de `admin`. |
| [frontend/assets/js/main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js) | Modificar | Reemplazar el aviso temporal `loadUsuariosPendiente` por `loadUsuarios`. |

---

## 3. Explicación detallada archivo por archivo

### Archivo 1: `api/usuarios/serializers.py` (Backend)

#### Cómo está hoy
Actualmente en [api/usuarios/serializers.py](file:///c:/laragon/www/proyecto-python/api/usuarios/serializers.py#L7-L17) solo existe `UserSerializer`, que muestra los datos del usuario (`id`, `username`, `email`, `first_name`, `last_name`, `role`, `role_display`, `telefono`, `departamento`, `debe_cambiar_password`), pero **no incluye el campo `password`**, por lo que no sirve para crear un usuario nuevo desde la API.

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

### Archivo 2: `api/usuarios/views.py` → `UserViewSet` (Backend)

#### Cómo está hoy
Hoy en [api/usuarios/views.py](file:///c:/laragon/www/proyecto-python/api/usuarios/views.py#L11-L22):
- `UserViewSet` usa siempre `serializer_class = UserSerializer`.
- `get_queryset()` devuelve todos los usuarios si es `'admin'`, y solo su propio usuario (`id=self.request.user.id`) para cualquier otro rol.
- **No tiene validaciones** en `create()`, `update()`, `partial_update()` ni `destroy()`, por lo que cualquier usuario autenticado podría intentar llamar a `POST /api/usuarios/` o `PUT /api/usuarios/{id}/`.

#### Qué vamos a cambiar
1. **Importar `UserCreateSerializer`** junto a `UserSerializer` al inicio de `api/usuarios/views.py` (y `Q` desde `django.db.models`).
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

### Archivos 3, 4 y 5: Pantallas separadas en `frontend/assets/js/modulos/usuarios/` (Frontend)

Para mantener el código limpio y separado (igual que `tickets/lista.js` y `tickets/crear.js`), cada vista vive en su propio archivo:

1. **[lista.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/lista.js)** — Solo muestra la tabla de usuarios visibles (`GET /api/usuarios/`):
   - En la cabecera del panel agrega el botón **`+ Crear usuario`** (visible para `admin` y `tecnico`) que abre `loadCrearUsuario()`.
   - Solo si el rol es `'admin'`, agrega la columna **Acciones** con el botón **`Editar`** en cada fila, que abre `loadEditarUsuario(id)`.
2. **[crear.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/crear.js)** — Pantalla independiente para registrar usuario (`loadCrearUsuario()`):
   - Tiene botón **`← Volver al listado`** (`loadSection('usuarios')`) para volver sin crear importaciones circulares.
   - Si es `admin`, el `<select>` de **Rol** muestra `Técnico de Soporte`, `Usuario Final` y `Administrador`; si es `tecnico`, solo muestra `Usuario Final`.
   - Al guardar (`POST /api/usuarios/`), muestra confirmación y regresa al listado.
3. **[editar.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/modulos/usuarios/editar.js)** — Pantalla independiente para editar usuario (`loadEditarUsuario(userId)`), exclusiva de `admin`:
   - Carga los datos actuales (`GET /api/usuarios/{id}/`), muestra `username` en solo lectura y permite cambiar rol, nombre, apellido, correo, teléfono y departamento (`PATCH /api/usuarios/{id}/`).
   - Tiene botón **`← Volver al listado`** y regresa al listado tras guardar.

---

### Archivo 6: `frontend/assets/js/main.js` (Frontend — modificación)

En [main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js):
1. Quitar el import de `{ pageHeading, panel }` y la función temporal `loadUsuariosPendiente`.
2. Importar `{ loadUsuarios } from './modulos/usuarios/lista.js';`.
3. Cambiar `'usuarios': loadUsuariosPendiente` por `'usuarios': loadUsuarios`.

---

## 4. Cómo viaja la petición paso a paso

1. En `lista.js`, el usuario pulsa **`+ Crear usuario`** (abre `crear.js`) o **`Editar`** (abre `editar.js`, solo `admin`).
2. `fetch()` envía `POST /api/usuarios/` o `PATCH /api/usuarios/{id}/` con el token JWT en `Authorization: Bearer ...` y los datos en JSON.
3. Apache redirige `/api/usuarios/...` hacia Django en `127.0.0.1:8001`.
4. `UserViewSet.create()` o `partial_update()` revisa `request.user.role`:
   - Si no tiene permiso → devuelve `403` sin tocar la base de datos.
   - Si tiene permiso → guarda en `db.sqlite3` (en creación usando `UserCreateSerializer` con `set_password()` y `debe_cambiar_password = True`).
5. El frontend recibe `201 Created` o `200 OK`, muestra confirmación y vuelve automáticamente al listado (`loadSection('usuarios')`).

---

## 5. Plan de pruebas y verificación

### Verificación automatizada en Backend (con `APIClient` en transacción con rollback, sin modificar `db.sqlite3`)
- [x] `admin` crea `tecnico` → `201 Created`, contraseña hasheada (`check_password`) y `debe_cambiar_password=True`.
- [x] `admin` edita usuario (`PATCH /api/usuarios/{id}/`) → `200 OK`, actualiza rol, nombre y departamento.
- [x] `tecnico` crea `usuario` → `201 Created` y `GET /api/usuarios/` lista usuarios finales y su propio perfil (sin exponer `admin`).
- [x] `tecnico` intenta crear `tecnico` → `403 Forbidden`; `tecnico` intenta editar o eliminar usuario → `403 Forbidden`.
- [x] `usuario` intenta crear usuario → `403 Forbidden`.
- [x] `GET /api/usuarios/tecnicos/` → `200 OK` para `admin` y `tecnico`, `403 Forbidden` para `usuario`.

### Verificación de archivos estáticos y pruebas manuales en el navegador (`https://proyecto-python.test/`)
- [x] `lista.js`, `crear.js` y `editar.js` responden `200 OK` por HTTPS.
- [ ] **Prueba 1 (`admin`):** iniciar sesión con `admin`, entrar a **Usuarios**, usar **`+ Crear usuario`** (pantalla aparte) para crear `tecnico1` y probar **`Editar`** sobre una fila.
- [ ] **Prueba 2 (`tecnico1`):** iniciar sesión con `tecnico1`, entrar a **Usuarios**, verificar que no ve botón **Editar**, pulsar **`+ Crear usuario`**, confirmar que el `<select>` **solo** muestra `Usuario Final` y crear a `usuario1`.
- [ ] **Prueba 3 (`usuario1`):** iniciar sesión con `usuario1` y verificar que no ve el menú **Usuarios** ni **Activos**.
