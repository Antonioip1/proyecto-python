from rest_framework import viewsets, permissions, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count, Avg, Q, Case, When, IntegerField, Value
from django.db.models.functions import TruncDate
from datetime import timedelta
from django.utils import timezone
from django.contrib.auth import get_user_model

from .serializers import TicketSerializer, TicketCreateSerializer, ComentarioSerializer
from tickets.models import Ticket, ComentarioTicket

User = get_user_model()


class TicketPagination(PageNumberPagination):
    """25 por página por defecto; el cliente puede pedir ?page_size=25|50|100 (máximo 100)."""
    page_size = 25
    page_size_query_param = 'page_size'
    max_page_size = 100


class BusquedaTicketFilter(filters.SearchFilter):
    """Busca en título, descripción y nombres; si el texto es un número (o #número) también por ID."""

    def filter_queryset(self, request, queryset, view):
        termino = request.query_params.get(self.search_param, '').strip().lstrip('#')
        encontrados = super().filter_queryset(request, queryset, view)
        if termino.isdigit() and len(termino) < 10:
            return (encontrados | queryset.filter(id=int(termino))).distinct()
        return encontrados


class OrdenEstableFilter(filters.OrderingFilter):
    """Agrega -id como desempate: sin él, el orden entre filas iguales cambia entre páginas."""

    def filter_queryset(self, request, queryset, view):
        orden = self.get_ordering(request, queryset, view)
        if not orden:
            return queryset
        if 'id' not in [campo.lstrip('-') for campo in orden]:
            orden = list(orden) + ['-id']
        return queryset.order_by(*orden)


def obtener_tickets_dashboard(user):
    """Devuelve los tickets que corresponden al dashboard según el rol."""
    if user.role == 'admin':
        return Ticket.objects.all()
    elif user.role == 'tecnico':
        return Ticket.objects.filter(tecnico_asignado=user)
    return Ticket.objects.filter(usuario=user)


class TicketViewSet(viewsets.ModelViewSet):
    """API para gestión de tickets"""
    queryset = Ticket.objects.all()
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = TicketPagination
    filter_backends = [DjangoFilterBackend, BusquedaTicketFilter, OrdenEstableFilter]
    filterset_fields = ['estado', 'prioridad', 'categoria']
    search_fields = [
        'titulo', 'descripcion', 'usuario__username',
        'tecnico_asignado__username', 'tecnico_asignado__first_name', 'tecnico_asignado__last_name',
    ]
    # prioridad_orden ordena por gravedad (crítica primero), no alfabéticamente
    ordering_fields = [
        'id', 'fecha_creacion', 'categoria', 'estado', 'prioridad_orden',
        'tecnico_asignado__first_name', 'tecnico_asignado__last_name', 'tecnico_asignado__username',
    ]
    ordering = ['-fecha_creacion']

    def get_serializer_class(self):
        if self.action == 'create':
            return TicketCreateSerializer
        return TicketSerializer

    def get_queryset(self):
        queryset = super().get_queryset().select_related('usuario', 'tecnico_asignado').annotate(
            prioridad_orden=Case(
                When(prioridad='critica', then=Value(0)),
                When(prioridad='alta', then=Value(1)),
                When(prioridad='media', then=Value(2)),
                When(prioridad='baja', then=Value(3)),
                default=Value(4),
                output_field=IntegerField(),
            )
        )
        user = self.request.user
        if user.role == 'admin':
            return queryset
        elif user.role == 'tecnico':
            if self.request.query_params.get('solo_asignados') == '1':
                return queryset.filter(tecnico_asignado=user)
            return queryset
        return queryset.filter(usuario=user)

    def destroy(self, request, *args, **kwargs):
        if request.user.role != 'admin':
            return Response(
                {'error': 'Solo un administrador puede eliminar tickets.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def asignar_tecnico(self, request, pk=None):
        ticket = self.get_object()
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Sin permisos para asignar'},
                status=status.HTTP_403_FORBIDDEN
            )

        tecnico_id = request.data.get('tecnico_id')
        if not tecnico_id:
            return Response(
                {'error': 'Se requiere tecnico_id'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            tecnico = User.objects.get(id=tecnico_id, role='tecnico')
            ticket.tecnico_asignado = tecnico
            ticket.estado = 'asignado'
            ticket.fecha_asignacion = timezone.now()
            ticket.save()
            return Response(TicketSerializer(ticket).data)
        except User.DoesNotExist:
            return Response(
                {'error': 'Técnico no encontrado'},
                status=status.HTTP_404_NOT_FOUND
            )

    @action(detail=True, methods=['post'])
    def resolver(self, request, pk=None):
        if request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Solo técnicos o administradores pueden finalizar un ticket.'},
                status=status.HTTP_403_FORBIDDEN
            )

        ticket = self.get_object()
        if ticket.estado in ['resuelto', 'cerrado']:
            return Response(
                {'error': f'El ticket ya está {ticket.get_estado_display()}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        ticket.estado = 'resuelto'
        ticket.fecha_resolucion = timezone.now()
        if ticket.tecnico_asignado is None and request.user.role == 'tecnico':
            ticket.tecnico_asignado = request.user
            ticket.fecha_asignacion = ticket.fecha_asignacion or timezone.now()
        if ticket.fecha_creacion:
            delta = ticket.fecha_resolucion - ticket.fecha_creacion
            ticket.tiempo_respuesta_minutos = int(delta.total_seconds() / 60)
        ticket.save()
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=['post'])
    def calificar(self, request, pk=None):
        ticket = self.get_object()
        if request.user != ticket.usuario:
            return Response(
                {'error': 'Solo el creador puede calificar'},
                status=status.HTTP_403_FORBIDDEN
            )

        if ticket.estado not in ['resuelto', 'cerrado']:
            return Response(
                {'error': 'Solo puedes calificar cuando el ticket esté finalizado.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if ticket.satisfaccion_usuario is not None:
            return Response(
                {'error': 'Este ticket ya fue calificado.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            puntuacion = int(request.data.get('puntuacion'))
        except (TypeError, ValueError):
            puntuacion = 0

        if puntuacion not in range(1, 6):
            return Response(
                {'error': 'Puntuación entre 1 y 5'},
                status=status.HTTP_400_BAD_REQUEST
            )

        ticket.satisfaccion_usuario = puntuacion
        ticket.save()
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=['get', 'post'])
    def comentarios(self, request, pk=None):
        ticket = self.get_object()
        if request.method == 'GET':
            comentarios = ticket.comentarios.all()
            if request.user.role not in ['admin', 'tecnico']:
                comentarios = comentarios.filter(es_interno=False)
            serializer = ComentarioSerializer(comentarios, many=True)
            return Response(serializer.data)

        if ticket.estado in ['resuelto', 'cerrado', 'rechazado']:
            return Response(
                {'error': 'El ticket ya fue finalizado y no admite nuevas respuestas.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        texto = (request.data.get('texto') or '').strip()
        if not texto:
            return Response(
                {'error': 'El comentario no puede estar vacío'},
                status=status.HTTP_400_BAD_REQUEST
            )

        es_interno = bool(request.data.get('es_interno', False))
        if es_interno and request.user.role not in ['admin', 'tecnico']:
            return Response(
                {'error': 'Sin permisos para comentarios internos'},
                status=status.HTTP_403_FORBIDDEN
            )

        comentario = ComentarioTicket.objects.create(
            ticket=ticket, usuario=request.user, texto=texto, es_interno=es_interno
        )

        # Si un técnico responde públicamente, se asigna (si faltaba) y pasa a En Progreso
        if request.user.role == 'tecnico' and not es_interno:
            if ticket.tecnico_asignado is None:
                ticket.tecnico_asignado = request.user
                ticket.fecha_asignacion = timezone.now()
            if ticket.estado in ['abierto', 'asignado']:
                ticket.estado = 'en_progreso'
            ticket.save()

        return Response(ComentarioSerializer(comentario).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def metricas(self, request):
        base_qs = obtener_tickets_dashboard(request.user)
        tickets_por_estado = base_qs.values('estado').annotate(count=Count('id'))
        tickets_por_prioridad = base_qs.values('prioridad').annotate(count=Count('id'))

        tickets_resueltos = base_qs.filter(tiempo_respuesta_minutos__isnull=False)
        tiempo_promedio = tickets_resueltos.aggregate(
            avg=Avg('tiempo_respuesta_minutos')
        )['avg'] or 0

        satisfaccion = base_qs.filter(
            satisfaccion_usuario__isnull=False
        ).aggregate(avg=Avg('satisfaccion_usuario'))['avg'] or 0

        return Response({
            'tickets_por_estado': list(tickets_por_estado),
            'tickets_por_prioridad': list(tickets_por_prioridad),
            'tiempo_promedio_resolucion_minutos': int(tiempo_promedio),
            'satisfaccion_promedio': round(float(satisfaccion), 2),
            'total_tickets': base_qs.count(),
            'tickets_abiertos': base_qs.filter(estado='abierto').count(),
            'tickets_resueltos': base_qs.filter(estado='resuelto').count(),
        })

    @action(detail=False, methods=['get'], url_path='metricas/detalle')
    def metricas_detalle(self, request):
        """KPIs de gestión, variación contra el período anterior y series para los gráficos.

        ?dias=N (7, 30 o 90; por defecto 30). Filtra por rol mediante obtener_tickets_dashboard().
        """
        base_qs = obtener_tickets_dashboard(request.user)
        try:
            dias = int(request.query_params.get('dias', 30))
        except (TypeError, ValueError):
            dias = 30
        if dias not in (7, 30, 90):
            dias = 30

        ahora = timezone.now()
        inicio = ahora - timedelta(days=dias)
        inicio_prev = inicio - timedelta(days=dias)
        ABIERTOS = ['abierto', 'asignado', 'en_progreso']
        UMBRAL_ENVEJECIDO_DIAS = 7
        UMBRAL_CONFIANZA = 0.6

        def variacion(actual, previo):
            """% de cambio; None si no hay base (previo vacío o cero)."""
            if previo in (None, 0) or actual is None:
                return None
            return round((actual - previo) / previo * 100, 1)

        def horas_resolucion(desde, hasta):
            pares = base_qs.filter(
                fecha_resolucion__gte=desde, fecha_resolucion__lt=hasta
            ).values_list('fecha_creacion', 'fecha_resolucion')
            horas = [(r - c).total_seconds() / 3600 for c, r in pares if c and r]
            return round(sum(horas) / len(horas), 1) if horas else None

        def periodo(desde, hasta):
            creados = base_qs.filter(fecha_creacion__gte=desde, fecha_creacion__lt=hasta)
            sat = creados.filter(satisfaccion_usuario__isnull=False).aggregate(
                avg=Avg('satisfaccion_usuario'))['avg']
            conf = creados.aggregate(avg=Avg('confianza_clasificacion'))['avg']
            return {
                'creados': creados.count(),
                'resueltos': base_qs.filter(
                    fecha_resolucion__gte=desde, fecha_resolucion__lt=hasta
                ).count(),
                'horas_resolucion': horas_resolucion(desde, hasta),
                'satisfaccion': round(float(sat), 2) if sat is not None else None,
                'confianza': round(float(conf) * 100, 1) if conf is not None else None,
            }

        actual = periodo(inicio, ahora)
        previo = periodo(inicio_prev, inicio)

        abiertos = base_qs.filter(estado__in=ABIERTOS)
        en_periodo = base_qs.filter(fecha_creacion__gte=inicio)
        total_periodo = en_periodo.count()
        baja_confianza = en_periodo.filter(confianza_clasificacion__lt=UMBRAL_CONFIANZA).count()

        # Serie diaria: creados vs resueltos
        creados_dia = {
            f['d']: f['n'] for f in en_periodo.annotate(d=TruncDate('fecha_creacion'))
            .values('d').annotate(n=Count('id'))
        }
        resueltos_dia = {
            f['d']: f['n'] for f in base_qs.filter(fecha_resolucion__gte=inicio)
            .annotate(d=TruncDate('fecha_resolucion')).values('d').annotate(n=Count('id'))
        }
        hoy = timezone.localdate()
        serie = []
        for i in range(dias - 1, -1, -1):
            dia = hoy - timedelta(days=i)
            serie.append({
                'fecha': dia.isoformat(),
                'creados': creados_dia.get(dia, 0),
                'resueltos': resueltos_dia.get(dia, 0),
            })

        etiquetas_prioridad = dict(Ticket.PRIORIDADES)
        etiquetas_categoria = dict(Ticket.CATEGORIAS)
        por_prioridad = [
            {'clave': f['prioridad'], 'nombre': etiquetas_prioridad.get(f['prioridad'], f['prioridad']), 'total': f['n']}
            for f in base_qs.values('prioridad').annotate(n=Count('id'))
        ]
        por_categoria = sorted(
            [
                {'clave': f['categoria'], 'nombre': etiquetas_categoria.get(f['categoria'], f['categoria']), 'total': f['n']}
                for f in base_qs.values('categoria').annotate(n=Count('id'))
            ],
            key=lambda x: x['total'], reverse=True,
        )

        return Response({
            'dias': dias,
            'creados': {'valor': actual['creados'], 'variacion': variacion(actual['creados'], previo['creados'])},
            'resueltos': {'valor': actual['resueltos'], 'variacion': variacion(actual['resueltos'], previo['resueltos'])},
            'satisfaccion': {'valor': actual['satisfaccion'], 'variacion': variacion(actual['satisfaccion'], previo['satisfaccion'])},
            'horas_resolucion': {
                'valor': actual['horas_resolucion'],
                'variacion': variacion(actual['horas_resolucion'], previo['horas_resolucion']),
            },
            'tasa_resolucion': round(actual['resueltos'] / actual['creados'] * 100, 1) if actual['creados'] else None,
            'sin_asignar': abiertos.filter(tecnico_asignado__isnull=True).count(),
            'envejecidos': abiertos.filter(
                fecha_creacion__lt=ahora - timedelta(days=UMBRAL_ENVEJECIDO_DIAS)
            ).count(),
            'umbral_envejecido_dias': UMBRAL_ENVEJECIDO_DIAS,
            'ia': {
                'confianza_media': actual['confianza'],
                'baja_confianza': baja_confianza,
                'baja_confianza_pct': round(baja_confianza / total_periodo * 100, 1) if total_periodo else None,
                'umbral_pct': int(UMBRAL_CONFIANZA * 100),
            },
            'serie_diaria': serie,
            'por_prioridad': por_prioridad,
            'por_categoria': por_categoria,
        })
