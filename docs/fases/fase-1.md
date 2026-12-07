# Fase 1 — Base de Datos y Menú por Rol

**Fecha:** 2026-12-07  
**Estado:** ✅ Completada  
**Objetivo:** Preparar la base del proyecto antes de construir los módulos de Usuarios, Tickets, Dashboard y Activos.

En esta fase hicimos dos cosas fundamentales:
1. Crear la tabla en la base de datos para guardar el historial de seguimiento de los activos tecnológicos (`SeguimientoActivo`).
2. Preparar el menú del frontend para conocer quién inició sesión y ocultar las opciones que no corresponden a un usuario final.

---

## Archivos tocados en esta fase

| Archivo | Qué se hizo |
| :--- | :--- |
| [assets/models.py](file:///c:/laragon/www/proyecto-python/assets/models.py#L83-L113) | Se creó el modelo `SeguimientoActivo`. |
| [assets/admin.py](file:///c:/laragon/www/proyecto-python/assets/admin.py#L19-L24) | Se registró `SeguimientoActivo` en el panel `/admin/`. |
| [assets/migrations/0002_seguimientoactivo.py](file:///c:/laragon/www/proyecto-python/assets/migrations/0002_seguimientoactivo.py) | Archivo de migración generado automáticamente por Django. |
| [frontend/assets/js/core/sesion.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/core/sesion.js#L16-L18) | Se exportó la función `getUsuarioActual()`. |
| [frontend/dashboard.html](file:///c:/laragon/www/proyecto-python/frontend/dashboard.html#L41-L43) | Se agregó el enlace **Usuarios** al menú lateral. |
| [frontend/assets/js/main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js#L1-L46) | Se ocultaron secciones si el rol es `usuario` y se conectó una vista temporal para **Usuarios**. |

---

## Explicación archivo por archivo (para revisar con calma)

### 1. Modelo `SeguimientoActivo` en `assets/models.py`

Se agregó al final de [assets/models.py](file:///c:/laragon/www/proyecto-python/assets/models.py#L83-L113):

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

**¿Qué hace cada campo?**
- `activo`: conecta cada nota de seguimiento con un equipo (`ActivoTecnologico`). `on_delete=models.CASCADE` significa que si un administrador elimina el equipo, también se borra su historial. `related_name='seguimientos'` permite consultar luego `activo.seguimientos.all()`.
- `usuario`: guarda qué técnico o administrador escribió el seguimiento. `on_delete=models.SET_NULL, null=True` evita perder el historial si ese usuario llegara a borrarse.
- `estado_nuevo`: guarda si en ese seguimiento el equipo cambió de estado (por ejemplo, de `operativo` a `mantenimiento`). Usa las mismas opciones `ActivoTecnologico.ESTADOS` y permite dejarlo vacío (`blank=True`) si solo es una nota informativa.
- `comentario`: texto libre con el detalle del trabajo o revisión hecha al equipo.
- `fecha`: `auto_now_add=True` coloca la fecha y hora automáticamente al guardar.
- `ordering = ['-fecha']`: ordena los seguimientos del más reciente al más antiguo.

---

### 2. Registro en el panel administrativo (`assets/admin.py`)

En [assets/admin.py](file:///c:/laragon/www/proyecto-python/assets/admin.py#L1-L24) importamos `SeguimientoActivo` y agregamos:

```python
@admin.register(SeguimientoActivo)
class SeguimientoActivoAdmin(admin.ModelAdmin):
    list_display = ('activo', 'usuario', 'estado_nuevo', 'fecha')
    list_filter = ('estado_nuevo',)
    search_fields = ('activo__codigo_inventario', 'comentario')
    readonly_fields = ('fecha',)
```

Con esto ya puedes ver y probar registros de seguimiento directamente entrando a `https://proyecto-python.test/admin/` incluso antes de construir la pantalla en JavaScript (Fase 5).

---

### 3. Migraciones en la base de datos (`db.sqlite3`)

Para que SQLite cree la tabla `assets_seguimientoactivo`, ejecutamos los comandos de Django usando `.runtime\domain_manage.py` (el script que incluye las librerías locales de `.packages`):

```powershell
& "C:\laragon\bin\python\python-3.14\python.exe" -B "c:\laragon\www\proyecto-python\.runtime\domain_manage.py" makemigrations assets
& "C:\laragon\bin\python\python-3.14\python.exe" -B "c:\laragon\www\proyecto-python\.runtime\domain_manage.py" migrate
& "C:\laragon\bin\python\python-3.14\python.exe" -B "c:\laragon\www\proyecto-python\.runtime\domain_manage.py" check
```

**Resultado obtenido:**
- Se generó el archivo [0002_seguimientoactivo.py](file:///c:/laragon/www/proyecto-python/assets/migrations/0002_seguimientoactivo.py).
- Se aplicó `Applying assets.0002_seguimientoactivo... OK`.
- `check` respondió `System check identified no issues (0 silenced).`

> **Nota Junior:** `makemigrations` solo crea el plano del cambio en Python; `migrate` es el comando que realmente crea la tabla en `db.sqlite3`.

---

### 4. Exportar el usuario actual (`frontend/assets/js/core/sesion.js`)

Al iniciar sesión en `login.html`, el sistema guarda los datos del usuario en `localStorage.getItem('user_data')`. El archivo [sesion.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/core/sesion.js#L16-L18) ya cargaba esa variable como `userData`, pero no la compartía con otros archivos.

Agregamos esta función sencilla:

```javascript
export function getUsuarioActual() {
    return userData;
}
```

Ahora cualquier módulo (`main.js`, `dashboard`, `tickets`, `activos`, `usuarios`) puede preguntar qué rol tiene el usuario (`usuario.role`) con una sola línea.

---

### 5. Enlace "Usuarios" en el menú lateral (`frontend/dashboard.html`)

En [dashboard.html](file:///c:/laragon/www/proyecto-python/frontend/dashboard.html#L41-L43), justo debajo de **Activos**, agregamos:

```html
<a class="nav-link" href="#" data-section="usuarios" aria-label="Usuarios" title="Usuarios">
    <i class="bi bi-people" aria-hidden="true"></i><span class="nav-label">Usuarios</span>
</a>
```

El atributo `data-section="usuarios"` es lo que usa [navegacion.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/core/navegacion.js#L20-L29) para saber qué función ejecutar al hacer clic en el menú.

---

### 6. Visibilidad del menú por rol y ruta temporal (`frontend/assets/js/main.js`)

En [main.js](file:///c:/laragon/www/proyecto-python/frontend/assets/js/main.js#L1-L46):

1. Leemos el usuario conectado con `const usuario = getUsuarioActual();`.
2. Si su rol es `'usuario'` (Usuario Final), ocultamos los enlaces de **Activos** y **Usuarios** agregando la clase `d-none` de Bootstrap:

```javascript
if (usuario.role === 'usuario') {
    document.querySelector('[data-section="activos"]')?.classList.add('d-none');
    document.querySelector('[data-section="usuarios"]')?.classList.add('d-none');
}
```

3. Registramos `'usuarios': loadUsuariosPendiente` en `configurarNavegacion(...)`. Esta función temporal solo muestra un mensaje limpio indicando que la pantalla de usuarios se construirá en la **Fase 2**, así evitamos errores si haces clic en **Usuarios** mientras avanzamos.

> **Importante (seguridad):** Ocultar botones con `d-none` es solo visual para que el usuario final tenga un menú limpio. La protección real (responder `HTTP 403` si alguien intenta entrar por API sin permiso) se implementa en Django en las Fases 2, 3, 4 y 5.

---

## Cómo verificar la Fase 1

1. Entra a **https://proyecto-python.test/** e inicia sesión con `admin`.
2. Comprueba en el menú lateral izquierdo que aparece la nueva opción **Usuarios**.
3. Al hacer clic en **Usuarios**, debe mostrar la tarjeta temporal *"Módulo en preparación para la Fase 2"*.
4. Entra a **https://proyecto-python.test/admin/** y verifica que dentro de la sección **Assets** ya aparece **Seguimientos de Activos**.
