// display.js - TV/display page logic
// Uses Socket.IO and WebAudio to play notification sounds
const socket = io();

// Elements
const elToken = document.getElementById('display-token');
const elCounter = document.getElementById('display-counter');
const elWait = document.getElementById('display-wait');
const elTime = document.getElementById('display-time');
const blink = document.getElementById('display-blink');

function setNow(t) {
    if (elTime) elTime.textContent = (new Date()).toLocaleTimeString();
}
setNow();
setInterval(setNow, 1000);

// Animation for token change
function animateToken(newToken) {
    if (!elToken) return;
    // pop animation
    gsap.fromTo(elToken, { scale: 0.92, opacity: 0.6 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'elastic.out(1,0.6)' });
    elToken.textContent = String(newToken ?? '--');
    // small blink
    gsap.fromTo(blink, { opacity: 0.3 }, { opacity: 1, duration: 0.9, yoyo: true, repeat: 1 });
}

// Play call sound (longer)
let audioCtx;
function playCallSound() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const ctx = audioCtx;
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        const g = ctx.createGain();
        o1.type = 'sine'; o2.type = 'sine';
        o1.frequency.value = 660; o2.frequency.value = 880;
        g.gain.value = 0.0001;
        o1.connect(g); o2.connect(g); g.connect(ctx.destination);
        o1.start(); o2.start();
        g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
        o1.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.22);
        o2.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.22);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
        setTimeout(() => { try { o1.stop(); o2.stop(); } catch (e) { } }, 1200);
    } catch (e) { console.warn('Audio failed', e); }
}

// Receive queueUpdate from server
socket.on('queueUpdate', (payload) => {
    try {
        const current = payload.currentToken ?? payload.current ?? payload.currentID ?? payload.nowServing;
        const waiting = payload.waitingCount ?? (payload.queue ? payload.queue.length : undefined);
        const counter = payload.counter ?? 'Main';
        elCounter.textContent = `Counter • ${counter ?? '--'}`;
        elWait.textContent = `Waiting: ${waiting ?? '0'}`;
        if (current !== undefined && current !== null) {
            animateToken(current);
            if ((payload.alert ?? true)) playCallSound();
        }
    } catch (err) {
        console.warn('Display update failed', err);
    }
});

socket.on('connect', () => {
    // request immediate state
    socket.emit('requestQueue');
});

// keyboard shortcuts: N -> next, G -> generate (for convenience on kiosk)
window.addEventListener('keydown', (e) => {
    if (e.key === 'n' || e.key === 'N') socket.emit('nextToken');
    if (e.key === 'g' || e.key === 'G') socket.emit('generateToken');
});

// Fullscreen on double click
document.body.addEventListener('dblclick', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.();
    } else {
        document.exitFullscreen?.();
    }
});