// Variables globales
let isPlaying = false;          // la música está sonando
let musicStarted = false;       // ya pasó el segundo 5 del video
let musicUnlocked = false;      // el audio quedó habilitado con el toque (iOS)
let currentSlide = 0;
const totalSlides = 4;
let carouselTimer = null;

// Segundo del video en el que arranca la música
const MUSIC_START_AT = 5;

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', function() {
    initializeCountdown();
    initializeCarousel();
    initializeIntro();
    initializeMusicControls();
    initializeParallax();
    initializeGuestGreeting();
    initializeLayers(); // después del saludo: depende de si la sección de invitados se muestra
});

// Saludo personalizado: el nombre y los lugares los rellena el script de
// Invitavale (invitavale-rsvp.js) con lo que el cliente cargó en el panel.
// La sección solo se muestra cuando el enlace trae un invitado válido (?i=CODIGO).
function initializeGuestGreeting() {
    const section = document.getElementById('guestSection');
    if (!section) return;
    document.addEventListener('invitavale:listo', (e) => {
        if (!e.detail) return;
        const para = document.getElementById('guestPara');
        if (para && e.detail.pases > 1) para.textContent = 'para ustedes';
        const nom = section.querySelector('[data-iv="nombre"]');
        if (nom) nom.textContent = nombreSaludo(e.detail);
        section.style.display = 'block';
        initializeLayers();
    });
}

// Capas alternadas: a las secciones visibles (sin contar el footer) les
// asigna arriba / abajo / arriba... La primera siempre va arriba para
// montarse sobre la portada.
function initializeLayers() {
    const layers = Array.from(document.querySelectorAll('.layers > .layer:not(.footer)'))
        .filter(el => getComputedStyle(el).display !== 'none');
    layers.forEach((el, i) => {
        el.classList.remove('layer--up', 'layer--down', 'layer--last');
        el.classList.add(i % 2 === 0 ? 'layer--up' : 'layer--down');
        if (i === layers.length - 1) el.classList.add('layer--last');
    });
    const footer = document.querySelector('.layers > .footer');
    if (footer) {
        const lastIsUp = layers.length % 2 === 1;
        footer.classList.toggle('layer--after-up', lastIsUp);
        // Si la última es hundida, el footer se eleva con ola propia y
        // esa última sección conserva su sombra inferior
        footer.classList.toggle('footer--raised', !lastIsUp);
        if (!lastIsUp && layers.length) layers[layers.length - 1].classList.remove('layer--last');
    }
}

// =========================================================
// Intro: sobre animado
// - Se toca para abrir (el toque es el gesto que permite sonido en iOS/Android)
// - En el segundo 5 del video arranca la música
// - Al terminar el video entra directo a la invitación con una transición
// =========================================================
function initializeIntro() {
    const intro = document.getElementById('intro');
    const video = document.getElementById('introVideo');
    if (!intro || !video) return;

    let started = false;
    let finished = false;

    const start = () => {
        if (started) return;
        started = true;
        intro.classList.add('is-playing');
        intro.setAttribute('aria-label', 'Abriendo la invitación');

        // Habilitar la música DENTRO del toque (requisito de iOS Safari)
        unlockMusic();

        video.muted = false;
        const p = video.play();
        if (p && p.catch) {
            p.catch(() => {
                // Si el video no se puede reproducir con sonido, se intenta en silencio;
                // si tampoco, se entra directo a la invitación con la música.
                video.muted = true;
                video.play().catch(() => { startMusic(); finish(); });
            });
        }
    };

    const finish = () => {
        if (finished) return;
        finished = true;
        startMusic(); // por si el video duró menos de 5 s o falló
        revealInvitation();
    };

    intro.addEventListener('click', start);
    intro.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
    });

    video.addEventListener('timeupdate', () => {
        if (!musicStarted && video.currentTime >= MUSIC_START_AT) startMusic();
    });
    video.addEventListener('ended', finish);
    video.addEventListener('error', () => { if (started) finish(); });

    // Seguro: si el video se queda trabado, entrar igual
    video.addEventListener('playing', () => {
        const ms = ((video.duration || 8) - video.currentTime + 2.5) * 1000;
        clearTimeout(video._safety);
        video._safety = setTimeout(finish, ms);
    });
}

// Transición elegante: el destello final del video se convierte en un velo de
// luz cálida con destellos dorados, y la portada "se revela" desde la luz.
function revealInvitation() {
    const body = document.body;
    window.scrollTo(0, 0);
    body.classList.remove('intro-active');
    // forzar reflow para que la animación arranque limpia
    void body.offsetWidth;
    body.classList.add('is-revealing');
    playSparkles(3200);

    const musicPlayer = document.getElementById('musicPlayer');
    setTimeout(() => {
        musicPlayer.style.display = 'block';
        musicPlayer.classList.add('is-visible');
    }, 2400);

    setTimeout(() => {
        body.classList.add('intro-done');
        const video = document.getElementById('introVideo');
        if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    }, 3600);
}

// Destellos dorados que flotan durante la transición (canvas liviano)
function playSparkles(duration) {
    const canvas = document.getElementById('introSparkles');
    if (!canvas || !canvas.getContext) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const count = Math.round(Math.min(70, Math.max(35, (w * h) / 12000)));
    const parts = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.25 + Math.random() * 1.1;
        return {
            x: w / 2 + (Math.random() - 0.5) * w * 0.35,
            y: h * 0.46 + (Math.random() - 0.5) * h * 0.25,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.5,
            r: 0.8 + Math.random() * 2.2,
            delay: Math.random() * 600,
            life: 1400 + Math.random() * 1600,
            hue: 38 + Math.random() * 10
        };
    });

    const t0 = performance.now();
    const frame = (now) => {
        const t = now - t0;
        ctx.clearRect(0, 0, w, h);
        parts.forEach(p => {
            const age = t - p.delay;
            if (age < 0 || age > p.life) return;
            const k = age / p.life;
            const alpha = Math.sin(Math.PI * k) * 0.9;
            const x = p.x + p.vx * age * 0.06;
            const y = p.y + p.vy * age * 0.06;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, p.r * 4);
            glow.addColorStop(0, `hsla(${p.hue}, 80%, 85%, ${alpha})`);
            glow.addColorStop(0.4, `hsla(${p.hue}, 70%, 60%, ${alpha * 0.45})`);
            glow.addColorStop(1, `hsla(${p.hue}, 70%, 55%, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, p.r * 4, 0, Math.PI * 2);
            ctx.fill();
        });
        if (t < duration) requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(frame);
}

// =========================================================
// Música (archivo propio, ya no YouTube)
// =========================================================
function getMusic() { return document.getElementById('bgMusic'); }

// Se llama dentro del toque: deja el audio "autorizado" para que luego,
// en el segundo 5, pueda sonar sin otro toque (iOS lo exige).
function unlockMusic() {
    const music = getMusic();
    if (!music || musicUnlocked) return;
    musicUnlocked = true;
    music.muted = true;
    const p = music.play();
    if (p && p.then) {
        p.then(() => { if (!musicStarted) { music.pause(); music.currentTime = 0; } })
         .catch(() => {});
    }
}

function startMusic() {
    const music = getMusic();
    if (!music || musicStarted) return;
    musicStarted = true;
    music.currentTime = 0;
    music.muted = false;
    fadeInVolume(music, 1800);
    const p = music.play();
    isPlaying = true;
    updateMusicIcon();
    if (p && p.catch) {
        p.catch(() => {
            // El navegador no dejó sonar: el botón queda en pausa y el
            // invitado la activa con un toque.
            isPlaying = false;
            updateMusicIcon();
        });
    }
}

// Subida de volumen suave (en iPhone el volumen lo maneja el sistema y se ignora)
function fadeInVolume(el, ms) {
    try {
        el.volume = 0;
        const t0 = performance.now();
        const step = (now) => {
            const k = Math.min(1, (now - t0) / ms);
            el.volume = k;
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    } catch (e) { /* sin control de volumen */ }
}

function initializeMusicControls() {
    const music = getMusic();
    const toggle = document.getElementById('musicToggle');
    if (!music || !toggle) return;

    toggle.addEventListener('click', toggleMusic);
    music.addEventListener('play', () => { if (!music.muted) { isPlaying = true; updateMusicIcon(); } });
    music.addEventListener('pause', () => { isPlaying = false; updateMusicIcon(); });

    // Pausar si el invitado sale de la página y retomar al volver
    let resumeOnReturn = false;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            resumeOnReturn = isPlaying;
            if (isPlaying) music.pause();
        } else if (resumeOnReturn) {
            music.play().catch(() => {});
        }
    });
}

function toggleMusic() {
    const music = getMusic();
    if (!music) return;
    if (isPlaying) {
        music.pause();
    } else {
        musicStarted = true;
        music.muted = false;
        music.volume = 1;
        music.play().catch(() => {});
    }
}

function updateMusicIcon() {
    const volumeIcon = document.getElementById('volumeIcon');
    
    if (isPlaying) {
        volumeIcon.innerHTML = `
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.08"></path>
        `;
    } else {
        volumeIcon.innerHTML = `
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <line x1="23" y1="9" x2="17" y2="15"></line>
            <line x1="17" y1="9" x2="23" y2="15"></line>
        `;
    }
}

// Countdown
function initializeCountdown() {
    // 19 de marzo de 2027, 7:00 p. m., hora de República Dominicana
    const targetDate = new Date('2027-03-19T19:00:00-04:00').getTime();
    
    function updateCountdown() {
        const now = new Date().getTime();
        const difference = targetDate - now;
        
        if (difference > 0) {
            const days = Math.floor(difference / (1000 * 60 * 60 * 24));
            const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((difference % (1000 * 60)) / 1000);
            
            document.getElementById('days').textContent = days.toString().padStart(2, '0');
            document.getElementById('hours').textContent = hours.toString().padStart(2, '0');
            document.getElementById('minutes').textContent = minutes.toString().padStart(2, '0');
            document.getElementById('seconds').textContent = seconds.toString().padStart(2, '0');
        } else {
            document.getElementById('days').textContent = '00';
            document.getElementById('hours').textContent = '00';
            document.getElementById('minutes').textContent = '00';
            document.getElementById('seconds').textContent = '00';
        }
    }
    
    updateCountdown();
    setInterval(updateCountdown, 1000);
}

// Carrusel
function initializeCarousel() {
    const track = document.getElementById('carouselTrack');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const currentSlideElement = document.getElementById('currentSlide');
    const totalSlidesElement = document.getElementById('totalSlides');
    
    totalSlidesElement.textContent = totalSlides;
    updateSlideCounter();
    
    prevBtn.addEventListener('click', () => {
        if (currentSlide > 0) {
            currentSlide--;
        } else {
            currentSlide = totalSlides - 1;
        }
        updateCarousel();
        startCarouselAutoplay();
    });
    
    nextBtn.addEventListener('click', () => {
        if (currentSlide < totalSlides - 1) {
            currentSlide++;
        } else {
            currentSlide = 0;
        }
        updateCarousel();
        startCarouselAutoplay();
    });
    
    // Deslizar con el dedo en el celular
    const trackContainer = track.parentElement;
    let touchX = null;
    trackContainer.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    trackContainer.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) < 40) return;
        (dx < 0 ? nextBtn : prevBtn).click();
    });

    startCarouselAutoplay();
}

// Auto-play del carrusel (se reinicia cuando el invitado cambia de foto,
// para que no salte justo después de tocar una flecha)
function startCarouselAutoplay() {
    clearInterval(carouselTimer);
    carouselTimer = setInterval(() => {
        currentSlide = (currentSlide + 1) % totalSlides;
        updateCarousel();
    }, 4000);
}

function updateCarousel() {
    const track = document.getElementById('carouselTrack');
    const translateX = -currentSlide * 100;
    track.style.transform = `translateX(${translateX}%)`;
    updateSlideCounter();
}

function updateSlideCounter() {
    const currentSlideElement = document.getElementById('currentSlide');
    currentSlideElement.textContent = currentSlide + 1;
}

// Parallax en la portada (mueve la capa de fondo al hacer scroll)
function initializeParallax() {
    const heroLayer = document.querySelector('.hero .hero-bg');
    if (!heroLayer) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let lastScrollY = window.scrollY || window.pageYOffset;
    let ticking = false;

    const computeSpeed = () => (window.innerWidth <= 768 ? 0.65 : 0.5);

    const render = () => {
        if (prefersReducedMotion.matches) {
            heroLayer.style.transform = 'translate3d(0,0,0)';
        } else {
            const speed = computeSpeed();
            // Tope: nunca desplazar más que el colchón real de la capa (60px fijos,
            // igual al valor definido en CSS), para que no se despegue del contenedor
            // y deje un hueco vacío, sin necesidad de sobredimensionar la imagen.
            const BUFFER_PX = 60;
            let translateY = lastScrollY * speed;
            translateY = Math.max(0, Math.min(BUFFER_PX, translateY));
            heroLayer.style.transform = `translate3d(0, ${Math.round(translateY)}px, 0)`;
        }
        ticking = false;
    };

    const onScroll = () => {
        lastScrollY = window.scrollY || window.pageYOffset;
        if (!ticking) {
            window.requestAnimationFrame(render);
            ticking = true;
        }
    };

    render();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', render);
}

// Funciones de los botones
function showDressCode() { openModal('dressModal'); }

function showAdults() {
    showToast("Solo adultos", "Amamos a sus pequeños, pero esta celebración será exclusivamente para adultos. ¡Gracias por su comprensión!");
}

// Si el formulario de confirmación no carga (sin internet, script bloqueado),
// se avisa en vez de dejar el espacio en blanco.
window.addEventListener('load', () => {
    setTimeout(() => {
        const box = document.getElementById('fsRsvp');
        if (box && box.querySelector('.fs-cargando')) {
            box.innerHTML = '<p class="iv-aviso">No pudimos cargar el formulario de confirmación. Revisa tu conexión y vuelve a abrir la invitación.</p>';
        }
    }, 6000);
});

// Ventanas (vestimenta y cuentas)
function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    requestAnimationFrame(() => m.classList.add('is-open'));
    document.body.classList.add('modal-open');
}

function closeModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    setTimeout(() => { m.hidden = true; }, 300);
}

document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target.id);
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal.is-open').forEach(m => closeModal(m.id));
});

// Copiar número de cuenta
function copyText(text, btn) {
    const done = () => {
        const prev = btn.textContent;
        btn.textContent = '¡Copiado!';
        btn.classList.add('is-copied');
        setTimeout(() => { btn.textContent = prev; btn.classList.remove('is-copied'); }, 1800);
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
        fallbackCopy(text, done);
    }
}

function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    done();
}

// Sistema de Toast
function showToast(title, message) {
    const toast = document.getElementById('toast');
    const toastContent = document.getElementById('toastContent');
    
    toastContent.innerHTML = `
        <h4 style="color: hsl(var(--brown)); margin-bottom: 0.35rem;">${title}</h4>
        <p style="color: hsl(var(--foreground) / 0.7);">${message}</p>
    `;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}


// =========================================================
// Confirmación de asistencia (formulario "lista", solo esta invitación)
// Reglas:
//  · El nombre principal cuenta como persona, salvo que empiece con "Familia".
//  · Cada persona con nombre sale con su casilla.
//  · Los lugares sin nombre salen como campos para escribir acompañantes.
//  · Nunca más personas que los lugares que puso el novio.
//  · Al volver a entrar sale el mismo formulario con lo guardado.
// Datos: Supabase de Invitavale, a través de window.InvitavaleRSVP.rpc
// =========================================================
const FS_GRACIAS = '¡Gracias! Nos vemos el 19 de marzo';
const titularCuenta = (n) => !/^familia(\s|$)/i.test((n || '').trim());
const yLista = (a) => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
const escHTML = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lugares = (n) => n + ' ' + (n === 1 ? 'lugar' : 'lugares');

function nombreSaludo(g) {
    const miembros = (g.miembros || []).map(m => m.nombre);
    if (!titularCuenta(g.nombre)) return g.nombre;            // "Familia Pérez"
    return yLista([g.nombre].concat(miembros));                 // "Juan y Luis"
}

const fs = { g: null, aviso: '' };

document.addEventListener('invitavale:listo', (e) => {
    fs.g = e.detail || null;
    fs.g ? pintarLista() : pintarGeneral();
});

function caja() { return document.getElementById('fsRsvp'); }
function rpcIV(fn, args) {
    if (!window.InvitavaleRSVP || !window.InvitavaleRSVP.rpc) return Promise.reject(new Error('No se pudo conectar. Revisa tu internet e intenta de nuevo.'));
    return window.InvitavaleRSVP.rpc(fn, args);
}
function fsError(msg) { const el = caja().querySelector('.fs-err'); if (el) el.textContent = msg || ''; }

function pintarLista() {
    const g = fs.g, box = caja(); if (!box) return;
    const r = g.respuesta;
    const tc = titularCuenta(g.nombre);
    const miembros = g.miembros || [];
    const libres = Math.max(0, g.pases - miembros.length - (tc ? 1 : 0));
    const acomp = (r && r.acompanantes) || [];
    const cerrado = g.fecha_limite ? Date.now() > new Date(g.fecha_limite + 'T23:59:59-04:00').getTime() : false;
    const una = g.pases === 1;

    // Quiénes van según lo guardado
    let estadoHTML = '';
    if (r) {
        const van = (r.titular_asiste ? [g.nombre] : []).concat(miembros.filter(m => m.asiste).map(m => m.nombre), acomp);
        estadoHTML = r.asiste && van.length
            ? `<div class="fs-estado fs-si"><strong>Ya confirmaste:</strong> ${escHTML(yLista(van))}</div>`
            : `<div class="fs-estado fs-no">Respondiste que ${una ? 'no podrás' : 'no podrán'} asistir.</div>`;
    }

    const marcado = (valor) => (r ? valor === true : true) ? ' checked' : '';
    let filas = '';
    if (tc) filas += `<label class="fs-persona"><input type="checkbox" data-t="titular"${marcado(r ? r.titular_asiste : true)}${cerrado ? ' disabled' : ''}><span>${escHTML(g.nombre)}</span></label>`;
    miembros.forEach(m => {
        filas += `<label class="fs-persona"><input type="checkbox" data-m="${escHTML(m.id)}"${marcado(r ? m.asiste : true)}${cerrado ? ' disabled' : ''}><span>${escHTML(m.nombre)}</span></label>`;
    });
    for (let i = 0; i < libres; i++) {
        filas += `<input type="text" class="fs-acomp" data-a maxlength="120" autocomplete="off" placeholder="Nombre del acompañante${libres > 1 ? ' ' + (i + 1) : ''}" value="${escHTML(acomp[i] || '')}"${cerrado ? ' disabled' : ''}>`;
    }

    box.innerHTML =
        (fs.aviso ? `<div class="fs-ok" aria-hidden="true">✓</div><p class="fs-gracias">${escHTML(fs.aviso)}</p>` : '') +
        estadoHTML +
        `<p class="fs-sub">Hemos reservado ${lugares(g.pases)} ${una ? 'para ti' : 'para ustedes'}.${g.fecha_limite && !cerrado ? ' Confirma antes del ' + new Date(g.fecha_limite + 'T12:00:00').toLocaleDateString('es-DO', { day: 'numeric', month: 'long' }) + '.' : ''}</p>` +
        `<p class="fs-h">${una ? 'Confirma tu asistencia' : '¿Quiénes asistirán?'}</p>` +
        `<div class="fs-lista">${filas}</div>` +
        (libres ? `<p class="fs-nota">Escribe el nombre de cada acompañante que asistirá. Máximo ${lugares(g.pases)} en total.</p>` : '') +
        (cerrado
            ? `<p class="fs-nota">La fecha para confirmar ya pasó. Si necesitas cambiar algo, escríbeles a los novios.</p>`
            : `<textarea class="fs-msg" maxlength="500" placeholder="Déjale un mensaje a Félix y Scarlett (opcional)">${escHTML((r && r.mensaje) || '')}</textarea>` +
              `<button type="button" class="btn-wedding fs-btn" data-x="si">${r ? 'Guardar cambios' : 'Confirmar asistencia'}</button>` +
              `<button type="button" class="fs-btn-alt" data-x="no">${una ? 'No podré asistir' : 'Ninguno podrá asistir'}</button>`) +
        `<p class="fs-err" role="alert"></p>`;
    fs.aviso = '';
}

function pintarGeneral() {
    const box = caja(); if (!box) return;
    box.innerHTML =
        `<p class="fs-h">Escribe tu nombre para confirmar</p>` +
        `<input type="text" class="fs-acomp" data-f="nombre" maxlength="120" autocomplete="name" placeholder="Tu nombre y apellido">` +
        `<div class="fs-radios"><label><input type="radio" name="fsAsiste" value="si" checked> Asistiré</label><label><input type="radio" name="fsAsiste" value="no"> No podré asistir</label></div>` +
        `<textarea class="fs-msg" maxlength="500" placeholder="Déjale un mensaje a Félix y Scarlett (opcional)"></textarea>` +
        `<button type="button" class="btn-wedding fs-btn" data-x="general">Enviar</button>` +
        `<p class="fs-err" role="alert"></p>`;
}

document.addEventListener('click', (e) => {
    const b = e.target.closest('#fsRsvp button[data-x]'); if (!b) return;
    const box = caja(), x = b.dataset.x;
    const msgEl = box.querySelector('.fs-msg'), msg = msgEl ? (msgEl.value.trim() || null) : null;
    const ev = document.body.dataset.ivEvento;
    fsError('');

    if (x === 'general') {
        const nom = box.querySelector('[data-f="nombre"]').value.trim();
        if (nom.length < 2) { fsError('Escribe tu nombre.'); return; }
        const si = box.querySelector('input[name="fsAsiste"]:checked').value === 'si';
        b.disabled = true;
        rpcIV('rsvp_responder', { p_event: ev, p_codigo: null, p_nombre: nom, p_asiste: si, p_cantidad: si ? 1 : 0, p_telefono: null, p_mensaje: msg })
            .then(() => { box.innerHTML = `<div class="fs-ok" aria-hidden="true">✓</div><p class="fs-gracias">${si ? FS_GRACIAS : 'Gracias por avisarnos'}</p>`; })
            .catch(err => { fsError(err.message); b.disabled = false; });
        return;
    }

    const g = fs.g; if (!g) return;
    let titular = false, ids = [], acomp = [];
    if (x === 'si') {
        const t = box.querySelector('[data-t="titular"]');
        titular = !!(t && t.checked);
        ids = Array.from(box.querySelectorAll('[data-m]')).filter(i => i.checked).map(i => i.dataset.m);
        acomp = Array.from(box.querySelectorAll('[data-a]')).map(i => i.value.trim()).filter(Boolean);
        const total = (titular ? 1 : 0) + ids.length + acomp.length;
        if (!total) { fsError('Marca o escribe al menos una persona, o pulsa “' + (g.pases === 1 ? 'No podré asistir' : 'Ninguno podrá asistir') + '”.'); return; }
        if (total > g.pases) { fsError('Esta invitación es para ' + lugares(g.pases) + '.'); return; }
    }
    b.disabled = true;
    const cod = window.InvitavaleRSVP.codigo;
    rpcIV('rsvp_responder_lista', { p_event: ev, p_codigo: cod, p_titular: titular, p_asisten: ids, p_acompanantes: acomp, p_mensaje: msg })
        .then(() => rpcIV('rsvp_get_invitado', { p_event: ev, p_codigo: cod }))
        .then(g2 => { fs.g = g2; fs.aviso = x === 'si' ? FS_GRACIAS : 'Gracias por avisarnos'; pintarLista(); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); })
        .catch(err => { fsError(err.message); b.disabled = false; });
});
