from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count
from django.utils import timezone

from .serializers import ActivoSerializer, CategoriaActivoSerializer, SeguimientoActivoSerializer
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
        """Ver historial o registrar un seguimiento del activo."""
        activo = self.get_object()

        if request.method == 'GET':
            historial = activo.seguimientos.select_related('usuario').all()
            return Response(SeguimientoActivoSerializer(historial, many=True).data)

        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden registrar seguimiento.'},
                status=status.HTTP_403_FORBIDDEN
            )

        comentario = (request.data.get('comentario') or '').strip()
        estado_nuevo = (request.data.get('estado_nuevo') or '').strip()
        if not comentario:
            return Response(
                {'error': 'El comentario de seguimiento es obligatorio.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        estados_validos = [clave for clave, _ in ActivoTecnologico.ESTADOS]
        if estado_nuevo and estado_nuevo not in estados_validos:
            return Response(
                {'error': 'El estado indicado no es válido.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        registro = SeguimientoActivo.objects.create(
            activo=activo,
            usuario=request.user,
            estado_nuevo=estado_nuevo,
            comentario=comentario
        )

        if estado_nuevo:
            activo.estado = estado_nuevo
            activo.fecha_ultimo_mantenimiento = timezone.localdate()
            activo.save()

        return Response(SeguimientoActivoSerializer(registro).data, status=status.HTTP_201_CREATED)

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

    def create(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden crear categorías.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden editar categorías.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo administradores y técnicos pueden editar categorías.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede eliminar categorías.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)
