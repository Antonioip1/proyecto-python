from rest_framework import serializers
from assets.models import ActivoTecnologico, CategoriaActivo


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
