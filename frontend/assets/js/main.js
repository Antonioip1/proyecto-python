// Punto de entrada del panel: sesión, menú, navegación y módulos.
import { getUsuarioActual } from './core/sesion.js';
import './core/menu.js';
import { configurarNavegacion } from './core/navegacion.js';
import { pageHeading, panel } from './core/ui.js';
import { loadDashboard } from './modulos/dashboard/index.js';
import { disposeCharts } from './modulos/dashboard/graficos.js';
import { loadTickets } from './modulos/tickets/lista.js';
import { loadNuevoTicket } from './modulos/tickets/crear.js';
import { loadActivos } from './modulos/activos/lista.js';

function loadUsuariosPendiente() {
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="main-inner">
        ${pageHeading('Administración', 'Usuarios del sistema', 'Módulo en preparación para la Fase 2.')}
        ${panel('Próximamente', 'Fase 2 del plan de desarrollo', `
            <div class="panel-body">
                <p class="mb-0">Aquí se gestionará la creación y el listado de usuarios según tu rol.</p>
            </div>
        `)}
    </div>`;
}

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
        'usuarios': loadUsuariosPendiente
    },
    porDefecto: 'dashboard',
    antesDeCambiar: disposeCharts // libera los gráficos al salir del dashboard
});

loadDashboard();
