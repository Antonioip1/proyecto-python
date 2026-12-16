from rest_framework import serializers
from assets.models import ActivoTecnologico, CategoriaActivo, SeguimientoActivo


class CategoriaActivoSerializer(serializers.ModelSerializer):
    class Meta:
        model = CategoriaActivo
        fields = ['id', 'nombre', 'descripcion']


class ActivoSerializer(serializers.ModelSerializer):
    estado_display = serializers.CharField(source='get_estado_display', read_only=True)
    categoria_nombre = serializers.CharField(source='categoria.nombre', read_only=True)
    usuario_asignado_nombre = serializers.CharField(
        source='usuario_asignado.username', read_only=True, default=None
    )
    esta_en_garantia = serializers.BooleanField(read_only=True)

    class Meta:
        model = ActivoTecnologico
        fields = '__all__'
        read_only_fields = ['id', 'fecha_registro']


class SeguimientoActivoSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True, default=None)
    usuario_role_display = serializers.CharField(
        source='usuario.get_role_display', read_only=True, default=None
    )
    estado_nuevo_display = serializers.CharField(source='get_estado_nuevo_display', read_only=True)

    class Meta:
        model = SeguimientoActivo
        fields = [
            'id', 'activo', 'usuario', 'usuario_nombre', 'usuario_role_display',
            'estado_nuevo', 'estado_nuevo_display', 'comentario', 'fecha'
        ]
        read_only_fields = ['id', 'activo', 'usuario', 'fecha']
