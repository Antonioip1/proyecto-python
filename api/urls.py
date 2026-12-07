from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .usuarios.views import UserViewSet
from .tickets.views import TicketViewSet
from .activos.views import ActivoViewSet, CategoriaActivoViewSet

router = DefaultRouter()
router.register(r'usuarios', UserViewSet, basename='user')
router.register(r'tickets', TicketViewSet, basename='ticket')
router.register(r'activos', ActivoViewSet, basename='activo')
router.register(r'categorias', CategoriaActivoViewSet, basename='categoria')

urlpatterns = [
    path('', include(router.urls)),
]