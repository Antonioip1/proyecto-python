// Modales modernos de alerta y confirmación para reemplazar alert() y confirm() nativos.

const ICONOS = {
    exito: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>',
    advertencia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    eliminar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
};

const TIPOS_VALIDOS = new Set(Object.keys(ICONOS));

function normalizarTipo(tipo) {
    return TIPOS_VALIDOS.has(tipo) ? tipo : 'info';
}

function abrirModalBase({ titulo, mensaje, tipo, textoConfirmar, textoCancelar, mostrarCancelar }) {
    const tipoSeguro = normalizarTipo(tipo);
    const focoPrevio = document.activeElement;

    document.querySelectorAll('.club-modal-backdrop').forEach(el => el.remove());

    return new Promise(resolve => {
        const backdrop = document.createElement('div');
        backdrop.className = 'club-modal-backdrop';

        const card = document.createElement('div');
        card.className = 'club-modal-card';
        card.setAttribute('role', 'dialog');
        card.setAttribute('aria-modal', 'true');
        card.setAttribute('aria-labelledby', 'clubModalTitle');
        card.setAttribute('aria-describedby', 'clubModalMessage');

        const iconBox = document.createElement('div');
        iconBox.className = `club-modal-icon tipo-${tipoSeguro}`;
        iconBox.innerHTML = ICONOS[tipoSeguro];

        const titleEl = document.createElement('h3');
        titleEl.id = 'clubModalTitle';
        titleEl.className = 'club-modal-title';
        titleEl.textContent = titulo;

        const msgEl = document.createElement('p');
        msgEl.id = 'clubModalMessage';
        msgEl.className = 'club-modal-message';
        msgEl.textContent = mensaje;

        const actions = document.createElement('div');
        actions.className = 'club-modal-actions';

        let btnCancelar = null;
        if (mostrarCancelar) {
            btnCancelar = document.createElement('button');
            btnCancelar.type = 'button';
            btnCancelar.className = 'club-modal-btn club-modal-btn-cancel';
            btnCancelar.textContent = textoCancelar;
            actions.appendChild(btnCancelar);
        }

        const btnConfirmar = document.createElement('button');
        btnConfirmar.type = 'button';
        btnConfirmar.className = `club-modal-btn club-modal-btn-primary btn-${tipoSeguro}`;
        btnConfirmar.textContent = textoConfirmar;
        actions.appendChild(btnConfirmar);

        card.append(iconBox, titleEl, msgEl, actions);
        backdrop.appendChild(card);
        document.body.appendChild(backdrop);

        let cerrado = false;
        const cerrar = (resultado) => {
            if (cerrado) return;
            cerrado = true;
            document.removeEventListener('keydown', onKeyDown);
            backdrop.remove();
            if (focoPrevio && typeof focoPrevio.focus === 'function') {
                focoPrevio.focus();
            }
            resolve(resultado);
        };

        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                cerrar(false);
            }
        };

        document.addEventListener('keydown', onKeyDown);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                cerrar(false);
            }
        });

        if (btnCancelar) {
            btnCancelar.addEventListener('click', () => cerrar(false));
        }

        btnConfirmar.addEventListener('click', () => cerrar(true));
        btnConfirmar.focus();
    });
}

export async function mostrarAlerta({
    titulo = 'Aviso',
    mensaje = '',
    tipo = 'info',
    textoAceptar = 'Aceptar'
} = {}) {
    await abrirModalBase({
        titulo,
        mensaje,
        tipo,
        textoConfirmar: textoAceptar,
        textoCancelar: '',
        mostrarCancelar: false
    });
}

export function mostrarConfirmacion({
    titulo = 'Confirmar acción',
    mensaje = '',
    tipo = 'advertencia',
    textoConfirmar = 'Confirmar',
    textoCancelar = 'Cancelar'
} = {}) {
    return abrirModalBase({
        titulo,
        mensaje,
        tipo,
        textoConfirmar,
        textoCancelar,
        mostrarCancelar: true
    });
}
