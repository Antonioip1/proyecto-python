from rest_framework import viewsets, permissions, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count

from .serializers import ActivoSerializer, CategoriaActivoSerializer
from assets.models import ActivoTecnologico, CategoriaActivo


class ActivoViewSet(viewsets.ModelViewSet):
    """API para gestión de activos"""
    queryset = ActivoTecnologico.objects.all()
    serializer_class = ActivoSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['estado', 'categoria']
    search_fields = ['nombre', 'codigo_inventario', 'modelo', 'serie']

    @action(detail=False, methods=['get'])
    def resumen(self, request):
        return Response({
            'total': ActivoTecnologico.objects.count(),
            'por_estado': list(
                ActivoTecnologico.objects.values('estado').annotate(count=Count('id'))
            ),
        })


class CategoriaActivoViewSet(viewsets.ModelViewSet):
    queryset = CategoriaActivo.objects.all()
    serializer_class = CategoriaActivoSerializer
    permission_classes = [permissions.IsAuthenticated]
