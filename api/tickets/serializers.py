from rest_framework import serializers
from tickets.models import Ticket, ComentarioTicket
from tickets.triaje import procesar_ticket_con_ia


class TicketSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    tecnico_nombre = serializers.SerializerMethodField()
    estado_display = serializers.CharField(source='get_estado_display', read_only=True)
    prioridad_display = serializers.CharField(source='get_prioridad_display', read_only=True)
    categoria_display = serializers.CharField(source='get_categoria_display', read_only=True)

    def get_tecnico_nombre(self, obj):
        tecnico = obj.tecnico_asignado
        if not tecnico:
            return None
        return tecnico.get_full_name().strip() or tecnico.username

    class Meta:
        model = Ticket
        fields = '__all__'
        read_only_fields = [
            'id', 'fecha_creacion', 'clasificacion_automatica',
            'confianza_clasificacion', 'tiempo_respuesta_minutos'
        ]


class TicketCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear tickets con triaje automático"""

    class Meta:
        model = Ticket
        fields = ['titulo', 'descripcion', 'activo_relacionado']

    def create(self, validated_data):
        resultado = procesar_ticket_con_ia(
            validated_data['titulo'],
            validated_data['descripcion']
        )

        return Ticket.objects.create(
            titulo=validated_data['titulo'],
            descripcion=validated_data['descripcion'],
            activo_relacionado=validated_data.get('activo_relacionado'),
            categoria=resultado['categoria'],
            prioridad=resultado['prioridad'],
            clasificacion_automatica=resultado['categoria'],
            confianza_clasificacion=resultado['confianza'],
            usuario=self.context['request'].user
        )


class ComentarioSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    usuario_role = serializers.CharField(source='usuario.role', read_only=True)
    usuario_role_display = serializers.CharField(source='usuario.get_role_display', read_only=True)

    class Meta:
        model = ComentarioTicket
        fields = [
            'id', 'ticket', 'usuario', 'usuario_nombre',
            'usuario_role', 'usuario_role_display',
            'texto', 'fecha', 'es_interno'
        ]
        read_only_fields = ['id', 'fecha', 'usuario']
