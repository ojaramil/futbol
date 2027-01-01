const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const crear = (etiqueta, texto, clase) => {
    const el = document.createElement(etiqueta);
    if (texto !== undefined) el.textContent = texto;
    if (clase) el.className = clase;
    return el;
};

/* ---------- Horario del programa: 3:00 PM de Bogotá (UTC-5 todo el año) ---------- */
const emision = new Date();
emision.setUTCHours(20, 0, 0, 0);
const hora = (timeZone) => emision.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
$('#hora-local').textContent = `a las ${hora()} en tu hora local`;
$('#paises').append(...[['España', 'Europe/Madrid'], ['Argentina', 'America/Argentina/Buenos_Aires'], ['Venezuela', 'America/Caracas'], ['Colombia', 'America/Bogota'], ['México', 'America/Mexico_City']].map(([pais, zona]) => {
    const li = crear('li', pais);
    li.append(crear('b', hora(zona)));
    return li;
}));

/* ---------- Menú y pestañas ---------- */
const menu = $('#menu'), abrirMenu = $('#abrir-menu');
const ponerMenu = (si) => { menu.classList.toggle('abierto', si); abrirMenu.setAttribute('aria-expanded', si); };
abrirMenu.addEventListener('click', () => ponerMenu(!menu.classList.contains('abierto')));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) ponerMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ponerMenu(false); });
$$('[data-ver]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-ver]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $$('.columnas > div').forEach((c) => c.classList.toggle('visible', c.id === b.dataset.ver));
}));

/* ---------- Radio ---------- */
const radio = $('#radio');
const TEXTOS = { conectando: 'Conectando…', vivo: 'En vivo', pausa: 'En pausa', error: 'No pudimos conectar. Intenta de nuevo.' };
let estado = '';
const sonando = () => estado === 'vivo' || estado === 'conectando';
function poner(nuevo) {
    estado = nuevo;
    document.body.classList.toggle('sonando', sonando());
    $('#estado').textContent = TEXTOS[nuevo];
    $('#tocar').setAttribute('aria-label', sonando() ? 'Pausar' : 'Escuchar');
}
function escuchar() {
    if (sonando()) return;
    radio.src = 'https://signalradio.aspergerparaasperger.org/listen/signal_radio/radio.mp3'; // recargar para retomar en vivo
    poner('conectando');
    radio.play().catch((e) => { if (e.name !== 'AbortError') poner('error'); });
}
function pausar() {
    radio.pause();
    radio.removeAttribute('src'); // deja de descargar la señal
    radio.load();
    poner('pausa');
}
radio.volume = $('#volumen').value;
radio.addEventListener('playing', () => poner('vivo'));
radio.addEventListener('waiting', () => { if (estado === 'vivo') poner('conectando'); });
radio.addEventListener('pause', () => { if (estado === 'vivo') pausar(); }); // pausa desde el sistema o los audífonos
radio.addEventListener('error', () => { if (radio.hasAttribute('src')) poner('error'); });
$('#tocar').addEventListener('click', () => (sonando() ? pausar() : escuchar()));
$$('[data-escuchar]').forEach((b) => b.addEventListener('click', escuchar));
$('#volumen').addEventListener('input', (e) => { radio.volume = e.target.value; });
if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Signal Radio', artist: 'Primera emisora neuro-amigable y neuro-inclusiva de origen hispano y alcance global', album: 'Hablando de Fútbol', artwork: [{ src: 'logo2.jpg', sizes: '1080x1080', type: 'image/jpeg' }] });
    navigator.mediaSession.setActionHandler('play', escuchar);
    navigator.mediaSession.setActionHandler('pause', pausar);
}

/* ---------- Partidos y titulares ---------- */
async function pedir(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
}
function marcador({ score }) {
    const pen = score.penalties;
    if (pen?.home != null && pen?.away != null) return `${score.regularTime?.home ?? 0} (${pen.home}) - ${score.regularTime?.away ?? 0} (${pen.away})`;
    return `${score.fullTime?.home ?? '-'} - ${score.fullTime?.away ?? '-'}`;
}
const cuando = ({ utcDate }) => {
    const f = new Date(utcDate);
    return `${f.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}, ${f.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};
async function pintarPartidos(id, url, dato, clase, vacio) {
    const caja = $(`#${id} .datos`);
    try {
        const grupos = (await pedir(url)).filter((g) => g.matches?.length);
        caja.replaceChildren(...grupos.flatMap((g) => {
            const ul = crear('ul');
            ul.append(...g.matches.map((m) => {
                const li = crear('li');
                li.append(crear('span', `${m.homeTeam.shortName || m.homeTeam.name} vs. ${m.awayTeam.shortName || m.awayTeam.name}`), crear('span', dato(m), clase));
                return li;
            }));
            return [crear('h4', g.name), ul];
        }));
        if (!grupos.length) caja.append(crear('p', vacio, 'vacio'));
    } catch (e) {
        console.error(e);
        caja.replaceChildren(crear('p', 'No pudimos cargar los partidos. Recarga la página para intentarlo de nuevo.', 'vacio'));
    }
}
pintarPartidos('agenda', '/api/football?status=SCHEDULED&cache=3', cuando, '', 'No hay partidos programados en los próximos 10 días.');
pintarPartidos('resultados', '/api/football?status=FINISHED&cache=2', marcador, 'marcador', 'No hay resultados de los últimos 10 días en estas ligas.');

(async () => {
    const lista = $('#titulares');
    try {
        const { articles } = await pedir('/api/news?v=2');
        lista.replaceChildren(...articles.slice(0, 5).map((n) => {
            const li = crear('li'), a = crear('a'), div = crear('div');
            a.href = /^https:/.test(n.link) ? n.link : '#noticias';
            div.append(crear('h3', n.title), crear('p', n.desc));
            a.append(div);
            a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8"/></svg>');
            li.append(a);
            return li;
        }));
        if (!articles.length) lista.append(crear('li', 'Ahora no hay titulares. Vuelve más tarde.', 'vacio'));
        else lista.after(Object.assign(crear('p', 'Titulares del diario AS. Cada enlace abre la noticia en as.com.'), { style: 'margin-top:16px' }));
    } catch (e) {
        console.error(e);
        lista.replaceChildren(crear('li', 'No pudimos cargar los titulares. Recarga la página para intentarlo de nuevo.', 'vacio'));
    }
})();
