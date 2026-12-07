// Punto de entrada del panel: sesión, menú, navegación y módulos.
import { getUsuarioActual } from './core/sesion.js';
import './core/menu.js';
import { configurarNavegacion } from './core/navegacion.js';
import { loadDashboard } from './modulos/dashboard/index.js';
import { disposeCharts } from './modulos/dashboard/graficos.js';
import { loadTickets } from './modulos/tickets/lista.js';
import { loadNuevoTicket } from './modulos/tickets/crear.js';
import { loadActivos } from './modulos/activos/lista.js';
import { loadUsuarios } from './modulos/usuarios/lista.js';

const usuario = getUsuarioActual();

// El usuario final no gestiona activos ni usuarios
if (usuario.role === 'usuario') {
    document.querySelector('[data-section="activos"]')?.classList.add('d-none');
    document.querySelector('[data-section="usuarios"]')?.classList.add('d-none');
}

configurarNavegacion({
    secciones: {
        'dashboard': loadDashboard,
        'tickets': loadTickets,
        'nuevo-ticket': loadNuevoTicket,
        'activos': loadActivos,
        'usuarios': loadUsuarios
    },
    porDefecto: 'dashboard',
    antesDeCambiar: disposeCharts // libera los gráficos al salir del dashboard
});

loadDashboard();
