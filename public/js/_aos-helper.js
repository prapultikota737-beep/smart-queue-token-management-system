// _aos-helper.js - small helper to keep AOS initialization consistent across pages
export function initAOS() {
    if (window.AOS) AOS.init({ once: true, duration: 600, offset: 10 });
}