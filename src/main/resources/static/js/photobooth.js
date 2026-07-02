/* ================================================================
   JepretYuk — photobooth.js (Upgraded: CSRF fix + custom slot support)
================================================================ */

// ── State ────────────────────────────────────────────────────────
let stream = null;
let selectedLayout = 'strip4';
let selectedColor = '#ffffff';
let capturedPhotos = [];
let totalPhotos = 4;
let currentFilter = 'original';
let originalCanvas = null;
let selectedFramePath = null;
let selectedFrameId = null;
let isMirrored = true;
let isFlashEnabled = true;

let stripCanvas = null;
let stripCtx = null;
let resultCanvas = null;
let resultCtx = null;



// ── Interactive Upgrades (Stickers, Zoom, Pan, Captions) ────────────────
let photoAdjustments = []; 
let activeSlotIndex = 0; 
let isDraggingPhoto = false;
let dragStartMouse = { x: 0, y: 0 };
let dragStartOffset = { x: 0, y: 0 };

let customCaptionText = '';
let stickers = [];
let selectedStickerId = null;

// ════════════════════════════════════════════════════════════════
// ⚡ CUSTOM FRAME SLOTS
// Buat frame dengan desain custom (kayak "Universe News") yang lubang
// fotonya nggak simetris/generic, isi koordinat ASLI di sini.
//
// Cara nemuin koordinatnya:
// 1. Buka frame_newspaper.png di tab baru browser (ukuran aslinya).
// 2. Pakai canvasW & canvasH = ukuran asli file PNG itu (px), biar
//    1:1 sama posisi yang kamu lihat di Canva.
// 3. Buka di Photoshop/GIMP/Figma, klik kanan di pojok kiri-atas tiap
//    lubang foto, catat (x, y), terus ukur lebar(w) & tinggi(h) lubangnya.
// 4. Ganti frameId di bawah sesuai id frame di database (cek tabel Frame).
// ════════════════════════════════════════════════════════════════
const customFrameSlots = {
    '4': {
        canvasW: 1200,
        canvasH: 1800,
        slots: [
            { x: 620, y: 555, w: 510, h: 400 },
            { x: 30, y: 1230, w: 510, h: 400 }
        ]
    },
    '5': {
        canvasW: 1000,
        canvasH: 2000,
        slots: [
            { x: 58, y: 273, w: 883, h: 494 },
            { x: 58, y: 839, w: 883, h: 494 },
            { x: 58, y: 1405, w: 883, h: 494 }
        ]
    }
};

function getCustomFrameConfig() {
    if (!selectedFramePath) return null;
    const lowerPath = selectedFramePath.toLowerCase();
    if (lowerPath.includes('newspaper') || lowerPath.includes('news')) {
        return customFrameSlots['4'];
    }
    if (lowerPath.includes('jepretyuk') || lowerPath.includes('jepretyu')) {
        return customFrameSlots['5'];
    }
    return null;
}

// ════════════════════════════════════════════════════════════════
// STEP NAVIGATION
// ════════════════════════════════════════════════════════════════
function showStep(n) {
    document.querySelectorAll('.step-section').forEach(s => s.classList.remove('active'));
    const el = document.getElementById('step' + n);
    if (el) el.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToStep1() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    capturedPhotos = [];
    photoAdjustments = [];
    originalCanvas = null;
    // Reset stickers & captions
    stickers = [];
    const overlay = document.getElementById('stickersOverlayContainer');
    if (overlay) overlay.innerHTML = '';
    const container = document.getElementById('slotControlsContainer');
    if (container) container.style.display = 'none';
    const captionInput = document.getElementById('customCaptionInput');
    if (captionInput) captionInput.value = '';
    customCaptionText = '';
    showStep(1);
}

function goToStep2() {
    if (!selectedFrameId) {
        alert('⚠️ Pilih frame terlebih dahulu!');
        return;
    }
    if (!selectedLayout) selectedLayout = 'strip4';

    const totals = { strip2: 2, strip4: 4, grid2x3: 6, strip3: 3, horizontal3: 3, polaroid: 1 };
    totalPhotos = totals[selectedLayout] || 4;

    capturedPhotos = [];
    photoAdjustments = [];
    stickers = [];
    selectedColor = '#ffffff'; // Reset polaroid bg color to default white
    const overlay = document.getElementById('stickersOverlayContainer');
    if (overlay) overlay.innerHTML = '';
    const container = document.getElementById('slotControlsContainer');
    if (container) container.style.display = 'none';

    showStep(2);
    initWebcam();
    initStripCanvas();
    updatePhotoBadge();
}

function goToStep2Retake() {
    capturedPhotos = [];
    photoAdjustments = [];
    originalCanvas = null;
    stickers = [];
    selectedColor = '#ffffff'; // Reset polaroid bg color
    const overlay = document.getElementById('stickersOverlayContainer');
    if (overlay) overlay.innerHTML = '';
    const container = document.getElementById('slotControlsContainer');
    if (container) container.style.display = 'none';
    showStep(2);
    initWebcam();
    initStripCanvas();
    updatePhotoBadge();
}

function goToStep3() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    showStep(3);
    setTimeout(() => renderResult('original'), 300);
}

// ════════════════════════════════════════════════════════════════
// STEP 1 — PILIH FRAME
// ════════════════════════════════════════════════════════════════
function pickFrame(el) {
    document.querySelectorAll('.frame-btn').forEach(f => f.classList.remove('active'));
    el.classList.add('active');

    selectedFrameId = el.dataset.frameId;

    // Update label selected di pix-sidebar
    const pixLabel = document.getElementById('selectedFrameLabel');
    if (pixLabel) pixLabel.textContent = el.dataset.frameName;
    selectedFramePath = el.dataset.framePath;
    const name = el.dataset.frameName;
    const frameId = el.dataset.frameId;

    // Set jumlah foto berdasarkan nama frame atau path gambar
    const lowerName = name ? name.toLowerCase() : '';
    const lowerPath = selectedFramePath ? selectedFramePath.toLowerCase() : '';
    if (lowerName.includes('polaroid') || lowerPath.includes('polaroid')) {
        selectedLayout = 'polaroid';
        totalPhotos = 1;
    } else if (lowerName.includes('news') || lowerName.includes('universe') || lowerPath.includes('newspaper')) {
        selectedLayout = 'strip2';
        totalPhotos = 2;
    } else if (lowerName.includes('jepret') || lowerPath.includes('jepretyuk') || lowerPath.includes('jepretyu')) {
        selectedLayout = 'strip3';
        totalPhotos = 3;
    } else {
        selectedLayout = 'strip4';
        totalPhotos = 4;
    }

    const img = document.getElementById('framePreviewImg');
    const empty = document.getElementById('framePreviewEmpty');
    const label = document.getElementById('framePreviewName');

    if (img) {
        img.src = selectedFramePath;
        img.style.display = 'block';
        if (empty) empty.style.display = 'none';
        if (label) label.textContent = '🖼️ ' + name + ` (${totalPhotos} foto)`;
    }

    const btnNext = document.getElementById('btnNext');
    if (btnNext) btnNext.disabled = false;
}

function selectLayoutMini(el) {
    document.querySelectorAll('.layout-mini-item').forEach(i => i.classList.remove('selected'));
    el.classList.add('selected');
    selectedLayout = el.dataset.layout;

    const totals = { strip2: 2, strip4: 4, grid2x3: 6, strip3: 3, horizontal3: 3 };
    totalPhotos = totals[selectedLayout] || 4;
}

function selectColor(el) {
    document.querySelectorAll('.color-opt').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    selectedColor = el.dataset.color;
}

// ════════════════════════════════════════════════════════════════
// STEP 2 — WEBCAM & CANVAS
// ════════════════════════════════════════════════════════════════
async function initWebcam() {
    const webcam = document.getElementById('webcam');
    if (!webcam) return;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' },
            audio: false
        });
        webcam.srcObject = stream;
        
        // Explicitly play the video once metadata is loaded to ensure frames are rendering
        webcam.onloadedmetadata = () => {
            webcam.play().catch(err => {
                console.error("Error playing webcam video element:", err);
            });
        };
        
        setStatus('Klik Ambil Foto untuk mulai! 📸');
    } catch (err) {
        setStatus('❌ Kamera tidak bisa diakses! Izinkan akses kamera.');
        const btn = document.getElementById('btnCapture');
        if (btn) btn.disabled = true;
    }
}

function initStripCanvas() {
    stripCanvas = document.getElementById('stripCanvas');
    if (!stripCanvas) return;
    stripCtx = stripCanvas.getContext('2d');
    const dims = getCanvasDimensions();
    stripCanvas.width = dims.w;
    stripCanvas.height = dims.h;
    drawPhotosToStrip();
}

function getCanvasDimensions() {
    // ⚡ Kalau frame yang dipilih punya koordinat custom, pakai ukuran asli PNG-nya
    // biar slot fotonya align 1:1 sama desain.
    const cf = getCustomFrameConfig();
    if (cf) {
        return { w: cf.canvasW, h: cf.canvasH };
    }

    const configs = {
        strip2: { w: 400, h: 1200 }, 
        strip4: { w: 400, h: 1200 },
        grid2x3: { w: 800, h: 1000 },
        strip3: { w: 400, h: 900 },
        horizontal3: { w: 1200, h: 400 },
        polaroid: { w: 800, h: 1000 }
    };
    return configs[selectedLayout] || { w: 400, h: 1200 };
}

function getPhotoSlots(w, h) {
    // ⚡ Custom slot — kalau frame ini sudah didefinisikan manual koordinatnya di atas
    const cf = getCustomFrameConfig();
    if (cf) {
        return cf.slots;
    }

    if (selectedLayout === 'polaroid') {
        const padX = w * 0.075; // 60px on 800px width
        const padY = h * 0.06;   // 60px on 1000px height
        const photoW = w - padX * 2; // 680px
        const photoH = photoW;       // 680px (square)
        return [{ x: padX, y: padY, w: photoW, h: photoH }];
    }

    const pad = Math.min(w, h) * 0.04;
    const header = 40;
    const footer = 30;
    const inner = h - header - footer - pad * 2;
    const innerW = w - pad * 2;

    // ⚡ Bagi area canvas secara vertikal menjadi tepat 2 bagian portrait yang simetris
    if (selectedLayout === 'strip2') {
        const ph = (inner - pad) / 2;
        return [0, 1].map(i => ({
            x: pad, y: header + pad + i * (ph + pad),
            w: innerW, h: ph
        }));
    }
    if (selectedLayout === 'strip4') {
        const ph = (inner - pad * 3) / 4;
        return [0, 1, 2, 3].map(i => ({
            x: pad, y: header + pad + i * (ph + pad),
            w: innerW, h: ph
        }));
    }
    if (selectedLayout === 'grid2x3') {
        const pw = (innerW - pad) / 2;
        const ph = (inner - pad * 2) / 3;
        return Array.from({ length: 6 }, (_, i) => ({
            x: pad + (i % 2) * (pw + pad),
            y: header + pad + Math.floor(i / 2) * (ph + pad),
            w: pw, h: ph
        }));
    }
    if (selectedLayout === 'strip3') {
        const ph = (inner - pad * 2) / 3;
        return [0, 1, 2].map(i => ({
            x: pad, y: header + pad + i * (ph + pad),
            w: innerW, h: ph
        }));
    }
    if (selectedLayout === 'horizontal3') {
        const pw = (innerW - pad * 2) / 3;
        return [0, 1, 2].map(i => ({
            x: pad + i * (pw + pad), y: header + pad,
            w: pw, h: inner
        }));
    }
    return [];
}

// ════════════════════════════════════════════════════════════════
// COUNTDOWN & CAPTURE
// ════════════════════════════════════════════════════════════════
function startCountdown() {
    const btn = document.getElementById('btnCapture');
    if (btn) btn.disabled = true;

    let count = 3;
    const countdownEl = document.getElementById('countdown');
    const numEl = document.getElementById('countdownNumber');

    countdownEl.style.display = 'flex';
    numEl.textContent = count;
    playBeep(800, 0.1); // Beep on start

    const timer = setInterval(() => {
        count--;
        if (count > 0) {
            numEl.textContent = count;
            numEl.style.animation = 'none';
            void numEl.offsetWidth;
            numEl.style.animation = 'countPulse 1s ease-in-out';
            playBeep(800, 0.1); // Beep on count
        } else {
            clearInterval(timer);
            countdownEl.style.display = 'none';
            capturePhoto();
        }
    }, 1000);
}

function capturePhoto() {
    const webcam = document.getElementById('webcam');
    if (!webcam) return;

    // Play shutter beep
    playBeep(1200, 0.25);

    // Trigger visual flash if enabled
    if (isFlashEnabled) {
        const flashOverlay = document.getElementById('cameraFlash');
        if (flashOverlay) {
            flashOverlay.classList.add('flash');
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    flashOverlay.classList.remove('flash');
                });
            });
        }
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = webcam.videoWidth || 640;
    tempCanvas.height = webcam.videoHeight || 480;
    const ctx = tempCanvas.getContext('2d');

    // Conditional mirror flip
    ctx.save();
    if (isMirrored) {
        ctx.translate(tempCanvas.width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(webcam, 0, 0, tempCanvas.width, tempCanvas.height);
    ctx.restore();

    capturedPhotos.push(tempCanvas.toDataURL('image/png'));
    photoAdjustments.push({ offsetX: 0, offsetY: 0, zoom: 1.0 });
    updatePhotoBadge();
    drawPhotosToStrip();

    if (capturedPhotos.length >= totalPhotos) {
        setStatus('✅ Semua foto diambil! Menuju filter...');
        const btn = document.getElementById('btnCapture');
        if (btn) btn.disabled = true;
        setTimeout(() => goToStep3(), 1200);
    } else {
        const remaining = totalPhotos - capturedPhotos.length;
        setStatus(`Foto ${capturedPhotos.length}/${totalPhotos} ✅ — Ambil ${remaining} foto lagi!`);
        const btn = document.getElementById('btnCapture');
        if (btn) btn.disabled = false;
    }
}

// ════════════════════════════════════════════════════════════════
// DRAW PHOTOS + FRAME OVERLAY
// ════════════════════════════════════════════════════════════════
async function drawPhotosToStrip() {
    if (!stripCtx || !stripCanvas) return;

    const w = stripCanvas.width;
    const h = stripCanvas.height;

    // Background warna
    if (selectedLayout === 'polaroid') {
        stripCtx.fillStyle = '#ffffff';
        stripCtx.fillRect(0, 0, w, h);
        
        // Draw delicate inner polaroid border/shadow
        stripCtx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
        stripCtx.lineWidth = 4;
        stripCtx.strokeRect(2, 2, w - 4, h - 4);
    } else if (selectedColor === 'rainbow') {
        const grad = stripCtx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#ffb3d1');
        grad.addColorStop(0.33, '#b3d9ff');
        grad.addColorStop(0.66, '#b3ffcc');
        grad.addColorStop(1, '#fff3b3');
        stripCtx.fillStyle = grad;
        stripCtx.fillRect(0, 0, w, h);
    } else {
        stripCtx.fillStyle = selectedColor || '#ffffff';
        stripCtx.fillRect(0, 0, w, h);
    }

    // ⚡ Header & footer text (HANYA digambar jika TIDAK menggunakan frame gambar dan bukan polaroid)
    if (!selectedFramePath && selectedLayout !== 'polaroid') {
        const textColor = selectedColor === '#1a1a1a' ? '#ffffff' : '#333333';
        stripCtx.fillStyle = textColor;
        stripCtx.font = `bold ${Math.min(w * 0.05, 22)}px Poppins, Arial`;
        stripCtx.textAlign = 'center';
        stripCtx.fillText('📸 JepretYuk', w / 2, 28);
        stripCtx.font = `${Math.min(w * 0.035, 14)}px Poppins, Arial`;
        stripCtx.fillText('jepretyuk.com · 2026', w / 2, h - 10);
    }

    // Gambar foto ke slot
    const slots = getPhotoSlots(w, h);
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (i < capturedPhotos.length) {
            await new Promise(resolve => {
                const img = new Image();
                img.onload = () => {
                    stripCtx.save();
                    stripCtx.beginPath();
                    stripCtx.roundRect(slot.x, slot.y, slot.w, slot.h, selectedLayout === 'polaroid' ? 0 : 8);
                    stripCtx.clip();
                    
                    const adj = photoAdjustments[i] || { offsetX: 0, offsetY: 0, zoom: 1.0 };
                    const baseScale = Math.max(slot.w / img.width, slot.h / img.height);
                    const scale = baseScale * adj.zoom;
                    const sw = img.width * scale;
                    const sh = img.height * scale;
                    
                    const sx = slot.x + (slot.w - sw) / 2 + adj.offsetX;
                    const sy = slot.y + (slot.h - sh) / 2 + adj.offsetY;
                    
                    stripCtx.drawImage(img, sx, sy, sw, sh);
                    stripCtx.restore();
                    
                    // Draw slot border for Polaroid
                    if (selectedLayout === 'polaroid') {
                        stripCtx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
                        stripCtx.lineWidth = 2;
                        stripCtx.strokeRect(slot.x, slot.y, slot.w, slot.h);
                    }
                    resolve();
                };
                img.src = capturedPhotos[i];
            });
        } else {
            // Slot kosong
            stripCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            if (!selectedFramePath && selectedLayout !== 'polaroid') {
                stripCtx.fillStyle = 'rgba(0,0,0,0.08)';
            } else if (selectedLayout === 'polaroid') {
                stripCtx.fillStyle = '#f0f0f0';
            }
            stripCtx.beginPath();
            stripCtx.roundRect(slot.x, slot.y, slot.w, slot.h, selectedLayout === 'polaroid' ? 0 : 8);
            stripCtx.fill();

            stripCtx.fillStyle = 'rgba(255, 255, 255, 0.25)';
            if (!selectedFramePath && selectedLayout !== 'polaroid') {
                stripCtx.fillStyle = 'rgba(0,0,0,0.2)';
            } else if (selectedLayout === 'polaroid') {
                stripCtx.fillStyle = '#999';
            }
            stripCtx.font = `${Math.min(slot.w, slot.h) * 0.22}px Arial`;
            stripCtx.textAlign = 'center';
            stripCtx.fillText('📷', slot.x + slot.w / 2, slot.y + slot.h / 2 + 10);
            
            if (selectedLayout === 'polaroid') {
                stripCtx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
                stripCtx.lineWidth = 2;
                stripCtx.strokeRect(slot.x, slot.y, slot.w, slot.h);
            }
        }
    }

    // Overlay frame PNG di atas semua foto (skip polaroid placeholder)
    if (selectedFramePath && !selectedFramePath.toLowerCase().includes('polaroid')) {
        await new Promise(resolve => {
            const frameImg = new Image();
            frameImg.crossOrigin = 'anonymous';
            frameImg.onload = () => {
                stripCtx.drawImage(frameImg, 0, 0, w, h);
                resolve();
            };
            frameImg.onerror = () => resolve();
            frameImg.src = selectedFramePath;
        });
    }

    // Draw custom text caption on Polaroid or vertical strips
    if (selectedLayout === 'polaroid') {
        const caption = customCaptionText || "";
        stripCtx.fillStyle = '#1a1a1a';
        stripCtx.font = `italic 46px 'Caveat', 'Pacifico', cursive`;
        stripCtx.textAlign = 'center';
        stripCtx.fillText(caption, w / 2, h - 90);
    } else if (customCaptionText) {
        // Draw caption on vertical strips at the footer
        const isDarkBg = selectedColor === '#1a1a1a';
        stripCtx.fillStyle = isDarkBg ? '#ffffff' : '#333333';
        stripCtx.font = `italic 22px 'Caveat', 'Pacifico', cursive`;
        stripCtx.textAlign = 'center';
        stripCtx.fillText(customCaptionText, w / 2, h - 15);
    }

    document.getElementById('previewNote').style.display = 'none';
}

function updatePhotoBadge() {
    const countEl = document.getElementById('photoCount');
    const totalEl = document.getElementById('photoTotal');
    if (countEl) countEl.textContent = capturedPhotos.length;
    if (totalEl) totalEl.textContent = totalPhotos;

    // ⚡ Update counter di sidebar Inventory premium
    const inventoryCountEl = document.getElementById('inventoryCount');
    if (inventoryCountEl) {
        inventoryCountEl.textContent = `${capturedPhotos.length}/${totalPhotos}`;
    }
}

// ════════════════════════════════════════════════════════════════
// STEP 3 — FILTER
// ════════════════════════════════════════════════════════════════
function renderResult(filter) {
    resultCanvas = document.getElementById('resultCanvas');
    if (!resultCanvas || !stripCanvas) return;

    resultCanvas.width = stripCanvas.width;
    resultCanvas.height = stripCanvas.height;
    resultCtx = resultCanvas.getContext('2d');
    resultCtx.drawImage(stripCanvas, 0, 0);

    // Simpan original
    if (!originalCanvas) {
        originalCanvas = document.createElement('canvas');
        originalCanvas.width = stripCanvas.width;
        originalCanvas.height = stripCanvas.height;
        originalCanvas.getContext('2d').drawImage(stripCanvas, 0, 0);
    }

    applyCanvasFilter(filter);
}

function applyFilter(el) {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    currentFilter = el.dataset.filter;

    if (!resultCanvas || !originalCanvas) return;
    resultCtx.clearRect(0, 0, resultCanvas.width, resultCanvas.height);
    resultCtx.drawImage(originalCanvas, 0, 0);
    applyCanvasFilter(currentFilter);
}

// ⚡ CSS Filter Preset yang sudah di-upgrade ke Retro/Analog yang estetik
function applyCanvasFilter(filter) {
    if (!resultCanvas) return;
    const filters = {
        original: 'none',
        bright: 'brightness(1.15) contrast(1.05) saturate(1.1)',
        retro: 'sepia(0.4) contrast(1.1) saturate(0.9) hue-rotate(-10deg)',
        mono: 'grayscale(1) contrast(1.25) brightness(0.95)',
        soft: 'brightness(1.08) saturate(0.85) contrast(0.95)',
        dark: 'brightness(0.8) contrast(1.2) saturate(0.9)'
    };
    resultCanvas.style.filter = filters[filter] || 'none';
}

// ════════════════════════════════════════════════════════════════
// SAVE & DOWNLOAD
// ════════════════════════════════════════════════════════════════

// ⚡ Ambil CSRF token dari meta tag (lihat <head> di index.html).
// Tanpa ini, fetch POST ke endpoint Spring Security bakal di-block (403)
// dan sebelumnya error itu KETELEN diam-diam — makanya foto kelihatan
// "berhasil" padahal nggak pernah masuk ke My Gallery.
function getCsrfHeaders() {
    const tokenMeta = document.querySelector('meta[name="_csrf"]');
    const headerMeta = document.querySelector('meta[name="_csrf_header"]');
    if (!tokenMeta || !headerMeta || !tokenMeta.content || !headerMeta.content) {
        console.warn('CSRF meta tag tidak ditemukan — request POST mungkin akan ditolak server.');
        return {};
    }
    return { [headerMeta.content]: tokenMeta.content };
}

async function saveAndDownload() {
    if (!resultCanvas) return;

    const btn = document.getElementById('btnSaveAndDownload');
    const originalBtnHTML = btn ? btn.innerHTML : '';

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...';
    }

    setStatus('Menyimpan ke database & mengunduh... ⏳');

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = resultCanvas.width;
    finalCanvas.height = resultCanvas.height;
    const fCtx = finalCanvas.getContext('2d');
    fCtx.filter = resultCanvas.style.filter || 'none';
    fCtx.drawImage(resultCanvas, 0, 0);
    fCtx.filter = 'none';

    // Bake stickers into the final output image coordinates
    const canvasW = finalCanvas.width;
    const canvasH = finalCanvas.height;
    const canvasDOM = document.getElementById('resultCanvas');
    const domW = canvasDOM ? canvasDOM.clientWidth : 400;
    const resolutionScale = canvasW / domW;

    const stickerDrawPromises = stickers.map(s => {
        return new Promise(resolve => {
            const posX = (s.x / 100) * canvasW;
            const posY = (s.y / 100) * canvasH;

            if (s.type === 'image') {
                const stickerImg = new Image();
                stickerImg.onload = () => {
                    fCtx.save();
                    fCtx.translate(posX, posY);
                    fCtx.rotate((s.angle * Math.PI) / 180);
                    
                    const baseWidth = 60 * resolutionScale;
                    const drawW = baseWidth * s.scale;
                    const drawH = (stickerImg.height / stickerImg.width) * drawW;
                    
                    fCtx.drawImage(stickerImg, -drawW / 2, -drawH / 2, drawW, drawH);
                    fCtx.restore();
                    resolve();
                };
                stickerImg.onerror = () => resolve();
                stickerImg.src = s.value;
            } else {
                fCtx.save();
                fCtx.translate(posX, posY);
                fCtx.rotate((s.angle * Math.PI) / 180);
                
                const fontSize = 45 * resolutionScale * s.scale;
                fCtx.font = `${fontSize}px Arial, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"`;
                fCtx.textAlign = 'center';
                fCtx.textBaseline = 'middle';
                fCtx.fillText(s.value, 0, 0);
                fCtx.restore();
                resolve();
            }
        });
    });

    await Promise.all(stickerDrawPromises);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const dataURL = finalCanvas.toDataURL('image/png');

    // Download ke device user (ini selalu jalan, terlepas dari hasil save ke server)
    const link = document.createElement('a');
    link.download = `jepretyuk_${timestamp}.png`;
    link.href = dataURL;
    link.click();

    // ⚡ Simpan ke server / My Gallery
    try {
        const blob = dataURLtoBlob(dataURL);
        const formData = new FormData();
        formData.append('file', blob, `jepretyuk_${timestamp}.png`);
        formData.append('frameId', selectedFrameId || '1');
        formData.append('filter', currentFilter);

        const res = await fetch('/api/photo/save', {
            method: 'POST',
            headers: getCsrfHeaders(),
            body: formData
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.message || `Server merespons status ${res.status}`);
        }

        setStatus('✅ Foto berhasil disimpan ke My Gallery & di-download!');
        if (btn) {
            btn.innerHTML = '<i class="fas fa-check"></i> Berhasil Disimpan!';
        }

        // Redirect ke My Gallery setelah 1.5 detik
        setTimeout(() => {
            window.location.href = '/gallery';
        }, 1500);

    } catch (e) {
        console.error('Gagal simpan ke My Gallery:', e);
        setStatus(`⚠️ Download berhasil, tapi GAGAL disimpan ke My Gallery: ${e.message}`);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalBtnHTML;
        }
    }
}

// ════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════
function dataURLtoBlob(dataURL) {
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
}

function setStatus(msg) {
    const el = document.getElementById('statusText');
    if (el) el.textContent = msg;
}

// ════════════════════════════════════════════════════════════════
// CATEGORY FILTER (tabs di Step 1)
// ════════════════════════════════════════════════════════════════
function filterCategory(el, category) {
    document.querySelectorAll('.pix-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');

    document.querySelectorAll('.frame-btn').forEach(btn => {
        if (category === 'all') {
            btn.style.display = 'flex';
        } else {
            const cat = btn.dataset.category || 'default';
            btn.style.display = cat === category ? 'flex' : 'none';
        }
    });
}

// ── Web Audio Beep sound ──────────────────────────────────────────
function playBeep(frequency = 800, duration = 0.1) {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
        
        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime); // volume
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + duration);
    } catch (e) {
        console.warn("Failed to play audio:", e);
    }
}

// ── Interactive Zoom/Pan Drag Helpers ─────────────────────────────
function handleCanvasMouseDown(e, canvas, isResultCanvas) {
    if (capturedPhotos.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clientX = (e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0)) - rect.left;
    const clientY = (e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0)) - rect.top;

    const clickX = clientX * scaleX;
    const clickY = clientY * scaleY;

    const slots = getPhotoSlots(canvas.width, canvas.height);
    let clickedSlotIndex = -1;
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (clickX >= slot.x && clickX <= slot.x + slot.w &&
            clickY >= slot.y && clickY <= slot.y + slot.h) {
            clickedSlotIndex = i;
            break;
        }
    }

    if (clickedSlotIndex !== -1 && clickedSlotIndex < capturedPhotos.length) {
        activeSlotIndex = clickedSlotIndex;

        // Show slot sliders in step 2 or 3
        const container = document.getElementById('slotControlsContainer');
        if (container) {
            container.style.display = 'block';
            document.getElementById('activeSlotNum').textContent = `#${activeSlotIndex + 1}`;
            
            if (!photoAdjustments[activeSlotIndex]) {
                photoAdjustments[activeSlotIndex] = { offsetX: 0, offsetY: 0, zoom: 1.0 };
            }
            
            const adj = photoAdjustments[activeSlotIndex];
            const slider = document.getElementById('slotZoomSlider');
            if (slider) {
                slider.value = adj.zoom;
            }
            const zoomVal = document.getElementById('zoomVal');
            if (zoomVal) {
                zoomVal.textContent = adj.zoom.toFixed(2) + 'x';
            }
        }

        isDraggingPhoto = true;
        dragStartMouse = { 
            x: e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0), 
            y: e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0) 
        };
        const adj = photoAdjustments[activeSlotIndex] || { offsetX: 0, offsetY: 0, zoom: 1.0 };
        dragStartOffset = { x: adj.offsetX, y: adj.offsetY };

        canvas.dataset.dragIsResult = isResultCanvas ? "true" : "false";
        canvas.dataset.dragScaleX = scaleX;
        canvas.dataset.dragScaleY = scaleY;
    }
}

function handleCanvasMouseMove(e) {
    if (!isDraggingPhoto) return;

    const activeCanvas = document.querySelector('canvas[data-drag-is-result]');
    if (!activeCanvas) return;

    const isResultCanvas = activeCanvas.dataset.dragIsResult === "true";
    const scaleX = parseFloat(activeCanvas.dataset.dragScaleX || 1);
    const scaleY = parseFloat(activeCanvas.dataset.dragScaleY || 1);

    const currentMouseX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    const currentMouseY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);

    const dx = currentMouseX - dragStartMouse.x;
    const dy = currentMouseY - dragStartMouse.y;

    const canvasDx = dx * scaleX;
    const canvasDy = dy * scaleY;

    if (!photoAdjustments[activeSlotIndex]) {
        photoAdjustments[activeSlotIndex] = { offsetX: 0, offsetY: 0, zoom: 1.0 };
    }

    const adj = photoAdjustments[activeSlotIndex];
    adj.offsetX = dragStartOffset.x + canvasDx;
    adj.offsetY = dragStartOffset.y + canvasDy;

    if (isResultCanvas) {
        renderResult(currentFilter);
    } else {
        drawPhotosToStrip();
    }
}

function updateSlotZoom(val) {
    const floatVal = parseFloat(val);
    if (!photoAdjustments[activeSlotIndex]) {
        photoAdjustments[activeSlotIndex] = { offsetX: 0, offsetY: 0, zoom: 1.0 };
    }
    photoAdjustments[activeSlotIndex].zoom = floatVal;

    const zoomVal = document.getElementById('zoomVal');
    if (zoomVal) {
        zoomVal.textContent = floatVal.toFixed(2) + 'x';
    }

    drawPhotosToStrip().then(() => {
        if (resultCanvas) {
            renderResult(currentFilter);
        }
    });
}

// ── Custom Caption and Stickers Logic ─────────────────────────────
function updateCaptionText(val) {
    customCaptionText = val;
    drawPhotosToStrip().then(() => {
        if (resultCanvas) {
            renderResult(currentFilter);
        }
    });
}

function addSticker(emoji) {
    const id = 'sticker_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const newSticker = {
        id: id,
        type: 'emoji',
        value: emoji,
        x: 45,
        y: 45,
        scale: 1.0,
        angle: 0
    };
    stickers.push(newSticker);
    createStickerDOM(newSticker);
    selectSticker(id);
}

function createStickerDOM(sticker) {
    const container = document.getElementById('stickersOverlayContainer');
    if (!container) return;

    const div = document.createElement('div');
    div.className = 'draggable-sticker';
    div.id = sticker.id;
    div.style.left = sticker.x + '%';
    div.style.top = sticker.y + '%';

    let targetEl;
    if (sticker.type === 'image') {
        const img = document.createElement('img');
        img.src = sticker.value;
        img.className = 'sticker-img';
        img.style.width = '60px'; // default display width on canvas
        img.style.height = 'auto';
        img.style.display = 'block';
        img.style.transform = `scale(${sticker.scale}) rotate(${sticker.angle}deg)`;
        div.appendChild(img);
        targetEl = img;
    } else {
        const textSpan = document.createElement('span');
        textSpan.className = 'sticker-text';
        textSpan.textContent = sticker.value;
        textSpan.style.transform = `scale(${sticker.scale}) rotate(${sticker.angle}deg)`;
        div.appendChild(textSpan);
        targetEl = textSpan;
    }

    const controls = document.createElement('div');
    controls.className = 'sticker-controls';

    const deleteBtn = document.createElement('div');
    deleteBtn.className = 'sticker-btn delete-btn';
    deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeSticker(sticker.id);
    });
    controls.appendChild(deleteBtn);

    const rotateScaleBtn = document.createElement('div');
    rotateScaleBtn.className = 'sticker-btn rotate-scale-btn';
    rotateScaleBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';

    initRotateScale(sticker, div, targetEl, rotateScaleBtn);

    controls.appendChild(rotateScaleBtn);
    div.appendChild(controls);

    initStickerDrag(sticker, div);

    div.addEventListener('click', (e) => {
        e.stopPropagation();
        selectSticker(sticker.id);
    });

    container.appendChild(div);
}

function initStickerDrag(sticker, div) {
    let startX, startY;
    let initialLeft, initialTop;

    function onStart(e) {
        startX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
        startY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
        initialLeft = div.offsetLeft;
        initialTop = div.offsetTop;

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchmove', onMove, { passive: false });
        document.addEventListener('touchend', onEnd);
    }

    function onMove(e) {
        const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
        const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
        const dx = clientX - startX;
        const dy = clientY - startY;

        const container = div.parentElement;
        const parentW = container.clientWidth;
        const parentH = container.clientHeight;

        let newX = initialLeft + dx;
        let newY = initialTop + dy;

        sticker.x = (newX / parentW) * 100;
        sticker.y = (newY / parentH) * 100;

        div.style.left = sticker.x + '%';
        div.style.top = sticker.y + '%';
    }

    function onEnd() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onEnd);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onEnd);
    }

    div.addEventListener('mousedown', onStart);
    div.addEventListener('touchstart', onStart, { passive: true });
}

function initRotateScale(sticker, div, textSpan, handle) {
    let startAngle = 0;
    let startScale = 1.0;
    let startMouseX = 0;
    let startMouseY = 0;
    let center = { x: 0, y: 0 };

    function onStart(e) {
        e.stopPropagation();
        e.preventDefault();
        startMouseX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
        startMouseY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
        startAngle = sticker.angle;
        startScale = sticker.scale;

        const rect = div.getBoundingClientRect();
        center = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchmove', onMove, { passive: false });
        document.addEventListener('touchend', onEnd);
    }

    function onMove(e) {
        e.preventDefault();
        const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
        const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);

        const initialAngle = Math.atan2(startMouseY - center.y, startMouseX - center.x);
        const currentAngle = Math.atan2(clientY - center.y, clientX - center.x);
        let angleDiff = (currentAngle - initialAngle) * (180 / Math.PI);

        sticker.angle = (startAngle + angleDiff) % 360;

        const startDist = Math.hypot(startMouseX - center.x, startMouseY - center.y);
        const currentDist = Math.hypot(clientX - center.x, clientY - center.y);
        if (startDist > 0) {
            sticker.scale = startScale * (currentDist / startDist);
            sticker.scale = Math.max(0.3, Math.min(sticker.scale, 5.0));
        }

        textSpan.style.transform = `scale(${sticker.scale}) rotate(${sticker.angle}deg)`;
    }

    function onEnd() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onEnd);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onEnd);
    }

    handle.addEventListener('mousedown', onStart);
    handle.addEventListener('touchstart', onStart, { passive: false });
}

function removeSticker(id) {
    stickers = stickers.filter(s => s.id !== id);
    const el = document.getElementById(id);
    if (el) el.remove();
}

function selectSticker(id) {
    selectedStickerId = id;
    document.querySelectorAll('.draggable-sticker').forEach(el => {
        if (el.id === id) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
}

// ── Event Listeners for Camera Controls ────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const btnMirror = document.getElementById('btnMirror');
    const btnFlash = document.getElementById('btnFlash');
    
    if (btnMirror) {
        btnMirror.addEventListener('click', () => {
            const webcam = document.getElementById('webcam');
            isMirrored = !isMirrored;
            if (isMirrored) {
                btnMirror.classList.add('active');
                if (webcam) webcam.classList.remove('unmirrored');
            } else {
                btnMirror.classList.remove('active');
                if (webcam) webcam.classList.add('unmirrored');
            }
        });
    }

    if (btnFlash) {
        btnFlash.addEventListener('click', () => {
            isFlashEnabled = !isFlashEnabled;
            if (isFlashEnabled) {
                btnFlash.classList.add('active');
            } else {
                btnFlash.classList.remove('active');
            }
        });
    }

    // Set up dragging and clicking on the canvases
    const stripCanvasEl = document.getElementById('stripCanvas');
    if (stripCanvasEl) {
        stripCanvasEl.addEventListener('mousedown', (e) => handleCanvasMouseDown(e, stripCanvasEl, false));
        stripCanvasEl.addEventListener('touchstart', (e) => handleCanvasMouseDown(e, stripCanvasEl, false), { passive: true });
        stripCanvasEl.parentElement.classList.add('interactive-cursor');
    }

    const resultCanvasEl = document.getElementById('resultCanvas');
    if (resultCanvasEl) {
        resultCanvasEl.addEventListener('mousedown', (e) => handleCanvasMouseDown(e, resultCanvasEl, true));
        resultCanvasEl.addEventListener('touchstart', (e) => handleCanvasMouseDown(e, resultCanvasEl, true), { passive: true });
        resultCanvasEl.parentElement.classList.add('interactive-cursor');
    }

    // Global drag event listeners for panning photo inside slot
    document.addEventListener('mousemove', (e) => handleCanvasMouseMove(e));
    document.addEventListener('touchmove', (e) => handleCanvasMouseMove(e), { passive: false });
    
    document.addEventListener('mouseup', () => { isDraggingPhoto = false; });
    document.addEventListener('touchend', () => { isDraggingPhoto = false; });

    // Click outside sticker listener to deselect sticker
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.draggable-sticker') && !e.target.closest('.sticker-opt-btn')) {
            selectedStickerId = null;
            document.querySelectorAll('.draggable-sticker').forEach(el => {
                el.classList.remove('selected');
            });
        }
    });
});

// ── Added Roadmap Helpers ──────────────────────────────────────────

function uploadCustomSticker(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type !== 'image/png') {
        alert('⚠️ Stiker harus berupa file PNG transparan!');
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const dataURL = e.target.result;
        const id = 'sticker_custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        const newSticker = {
            id: id,
            type: 'image',
            value: dataURL,
            x: 45,
            y: 45,
            scale: 1.0,
            angle: 0
        };
        stickers.push(newSticker);
        createStickerDOM(newSticker);
        selectSticker(id);
    };
    reader.readAsDataURL(file);
    
    // Clear input so same file can be uploaded again
    event.target.value = '';
}
