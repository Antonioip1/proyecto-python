# Fase 1B — Reorganización de `api/` en Carpetas por Módulo

**Fecha:** 2026-12-07  
**Estado:** ✅ Completada  
**Objetivo:** Dividir los archivos grandes `api/views.py` y `api/serializers.py` en carpetas separadas por módulo (`usuarios/`, `tickets/`, `activos/`), siguiendo una organización limpia similar a `C:\laragon\www\corpo-rrhh` y al frontend del proyecto.

> **Importante:** En este paso **no se modificó ninguna regla de negocio ni URL**. Solo movimos el código existente a archivos más pequeños y ordenados antes de empezar a programar la Fase 2.

---

## 1. Antes vs. Después

### Antes (todo mezclado en 2 archivos)

```text
api/
├── urls.py
├── serializers.py   ← Usuarios + Tickets + Comentarios + Activos + Categorías
└── views.py         ← 421 líneas con todos los ViewSets juntos
```

### Después (ordenado por módulo)

```text
api/
├── urls.py                  ← Conecta los ViewSets de cada carpeta
├── usuarios/
│   ├── __init__.py
│   ├── serializers.py       ← UserSerializer
│   └── views.py             ← UserViewSet
├── tickets/
│   ├── __init__.py
│   ├── serializers.py       ← TicketSerializer, TicketCreateSerializer, ComentarioSerializer
│   └── views.py             ← TicketPagination, filtros y TicketViewSet
└── activos/
    ├── __init__.py
    ├── serializers.py       ← CategoriaActivoSerializer, ActivoSerializer
    └── views.py             ← ActivoViewSet, CategoriaActivoViewSet
```

---

## 2. Qué contiene cada archivo

| Carpeta / Archivo | Contenido actual |
| :--- | :--- |
| [api/urls.py](file:///c:/laragon/www/proyecto-python/api/urls.py) | Importa `UserViewSet`, `TicketViewSet`, `ActivoViewSet` y `CategoriaActivoViewSet` desde sus carpetas y los registra en `DefaultRouter()`. |
| [api/usuarios/serializers.py](file:///c:/laragon/www/proyecto-python/api/usuarios/serializers.py) | `UserSerializer` |
| [api/usuarios/views.py](file:///c:/laragon/www/proyecto-python/api/usuarios/views.py) | `UserViewSet` (`get_queryset`, `perfil`, `cambiar_password`) |
| [api/tickets/serializers.py](file:///c:/laragon/www/proyecto-python/api/tickets/serializers.py) | `TicketSerializer`, `TicketCreateSerializer`, `ComentarioSerializer` |
| [api/tickets/views.py](file:///c:/laragon/www/proyecto-python/api/tickets/views.py) | `TicketPagination`, `BusquedaTicketFilter`, `OrdenEstableFilter`, `TicketViewSet` |
| [api/activos/serializers.py](file:///c:/laragon/www/proyecto-python/api/activos/serializers.py) | `CategoriaActivoSerializer`, `ActivoSerializer` |
| [api/activos/views.py](file:///c:/laragon/www/proyecto-python/api/activos/views.py) | `ActivoViewSet`, `CategoriaActivoViewSet` |

---

## 3. Cómo funciona `api/urls.py`

Las URLs públicas **no cambian en absoluto**. En [api/urls.py](file:///c:/laragon/www/proyecto-python/api/urls.py) simplemente cambiamos de dónde se importan las clases:

```python
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .usuarios.views import UserViewSet
from .tickets.views import TicketViewSet
from .activos.views import ActivoViewSet, CategoriaActivoViewSet
```

Por lo tanto, el frontend sigue llamando exactamente a:
- `/api/usuarios/`
- `/api/tickets/`
- `/api/activos/`
- `/api/categorias/`

Y ahora esta estructura del backend coincide 1 a 1 con `frontend/assets/js/modulos/` (`usuarios/`, `tickets/`, `activos/`).
