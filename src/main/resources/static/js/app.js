/* ================================================================
   JepretYuk — app.js
   UI Logic: Navbar, Mobile Menu, Contact Form
================================================================ */

// ── Mobile Navbar Toggle ─────────────────────────────────────────
function toggleMenu() {
    const navLinks = document.querySelector('.nav-links');
    if (navLinks) navLinks.classList.toggle('open');
}

// Tutup menu kalau klik di luar navbar
document.addEventListener('click', (e) => {
    const navbar   = document.querySelector('.navbar');
    const navLinks = document.querySelector('.nav-links');
    if (navbar && navLinks && !navbar.contains(e.target)) {
        navLinks.classList.remove('open');
    }
});

// ── Navbar scroll effect ─────────────────────────────────────────
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        if (window.scrollY > 20) {
            navbar.style.background = 'rgba(246, 225, 248, 0.98)';
            navbar.style.boxShadow = '0 4px 20px rgba(233, 190, 229, 0.08)'; 
        } else {
            navbar.style.background = 'rgba(255, 255, 255, 0.85)';
            navbar.style.boxShadow = 'none';
        }
    }
});

// ── Contact Form ──────────────────────────────────────────────────
function sendMessage() {
    const inputs = document.querySelectorAll('.form-input');
    let valid = true;

    inputs.forEach(input => {
        if (!input.value.trim()) {
            valid = false;
            input.style.borderColor = '#e74c3c';
            setTimeout(() => {
                input.style.borderColor = '';
            }, 2000);
        }
    });

    if (!valid) {
        alert('⚠️ Mohon isi semua field terlebih dahulu!');
        return;
    }

    // Simulasi kirim pesan
    alert('✅ Pesan kamu berhasil dikirim! Kami akan segera membalas.');
    inputs.forEach(input => input.value = '');
}

// ── Active nav link highlight ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const currentPath = window.location.pathname;
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });
});