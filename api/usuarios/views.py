from rest_framework import viewsets, permissions, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from django.contrib.auth import get_user_model

from .serializers import UserSerializer, UserCreateSerializer

User = get_user_model()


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

    @action(detail=False, methods=['get'])
    def perfil(self, request):
        """Perfil del usuario autenticado"""
        serializer = self.get_serializer(request.user)
        return Response(serializer.data)

    @action(detail=False, methods=['post'])
    def cambiar_password(self, request):
        """Cambia la contraseña del usuario"""
        user = request.user
        pass_actual = request.data.get('password_actual')
        pass_nueva = request.data.get('password_nueva')
        pass_confirm = request.data.get('password_confirmacion')

        if not all([pass_actual, pass_nueva, pass_confirm]):
            return Response(
                {'error': 'Todos los campos son obligatorios'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user.check_password(pass_actual):
            return Response(
                {'error': 'La contraseña actual es incorrecta'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if pass_nueva != pass_confirm:
            return Response(
                {'error': 'Las contraseñas nuevas no coinciden'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(pass_nueva) < 6:
            return Response(
                {'error': 'La contraseña debe tener al menos 6 caracteres'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if pass_actual == pass_nueva:
            return Response(
                {'error': 'La nueva contraseña debe ser diferente a la actual'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(pass_nueva)
        user.debe_cambiar_password = False
        user.save()

        return Response({
            'mensaje': 'Contraseña actualizada exitosamente',
            'requiere_reauth': True
        })
