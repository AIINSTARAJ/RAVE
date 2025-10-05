// Create animated particles
const particlesContainer = document.getElementById('particles');
for (let i = 0; i < 30; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.width = Math.random() * 4 + 2.5 + 'px';
    particle.style.height = particle.style.width;
    particle.style.animationDuration = Math.random() * 10 + 10 + 's';
    particle.style.animationDelay = Math.random() * 5 + 's';
    particlesContainer.appendChild(particle);
}

// Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const filePreview = document.getElementById('filePreview');
const fileName = document.getElementById('fileName');
const fileMeta = document.getElementById('fileMeta');
const fileRemove = document.getElementById('fileRemove');
const detectBtn = document.getElementById('detectBtn');
const resetBtn = document.getElementById('resetBtn');
const detectStatus = document.getElementById('detectStatus');
const detectedLang = document.getElementById('detectedLang');
const translateBtn = document.getElementById('translateBtn');
const targetLang = document.getElementById('targetLang');
const progressStatus = document.getElementById('progressStatus');
const progressFill = document.getElementById('progressFill');
const progressPercent = document.getElementById('progressPercent');
const statusText = document.getElementById('statusText');
const resultCard = document.getElementById('resultCard');
const downloadLink = document.getElementById('downloadLink');
const errorMessage = document.getElementById('errorMessage');

let currentFile = null;
let detectedLangCode = null;

// Upload area interactions
uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
        handleFile(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

function handleFile(file) {
    const validExtensions = ['.srt', '.vtt', '.ass'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();

    if (!validExtensions.includes(ext)) {
        showError('Invalid file type. Please upload SRT, VTT, or ASS files.');
        return;
    }

    currentFile = file;
    fileName.textContent = file.name;
    const sizeKB = Math.round(file.size / 1024);
    fileMeta.textContent = `${sizeKB} KB • ${ext.toUpperCase().slice(1)}`;

    uploadArea.style.display = 'none';
    filePreview.classList.add('show');
    resetState();
}

fileRemove.addEventListener('click', (e) => {
    e.stopPropagation();
    resetAll();
});

resetBtn.addEventListener('click', resetAll);

function resetAll() {
    currentFile = null;
    fileInput.value = '';
    uploadArea.style.display = 'block';
    filePreview.classList.remove('show');
    resetState();
}

function resetState() {
    detectStatus.classList.remove('show');
    progressStatus.classList.remove('show');
    resultCard.classList.remove('show');
    errorMessage.classList.remove('show');
    detectedLangCode = null;
    translateBtn.disabled = false;
}

function showError(message) {
    errorMessage.textContent = '⚠ ' + message;
    errorMessage.classList.add('show');
    setTimeout(() => {
        errorMessage.classList.remove('show');
    }, 5000);
}

// Detect language
detectBtn.addEventListener('click', async () => {
    if (!currentFile) {
        showError('Please upload a file first.');
        return;
    }

    detectBtn.disabled = true;
    errorMessage.classList.remove('show');
    detectedLang.textContent = 'Analyzing...';
    detectStatus.classList.add('show');

    try {
        const text = await currentFile.text();
        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '').slice(0, 30).join('\n');

        const resp = await fetch('/detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: lines })
        });

        if (!resp.ok) throw new Error(await resp.text());

        const data = await resp.json();
        detectedLangCode = data.language || 'auto';
        const confidence = Math.round((data.confidence || 0) * 100);
        detectedLang.textContent = `${detectedLangCode.toUpperCase()} (${confidence}%)`;
    } catch (err) {
        console.error(err);
        showError('Language detection failed: ' + (err.message || err));
        detectedLang.textContent = 'Failed';
    } finally {
        detectBtn.disabled = false;
    }
});

// Translate
translateBtn.addEventListener('click', async () => {
    if (!currentFile) {
        showError('Please upload a file first.');
        return;
    }

    translateBtn.disabled = true;
    errorMessage.classList.remove('show');
    resultCard.classList.remove('show');
    progressStatus.classList.add('show');
    progressFill.style.width = '0%';
    progressPercent.textContent = '0%';
    statusText.textContent = 'Uploading file...';

    const form = new FormData();
    form.append('file', currentFile);
    form.append('src', detectedLangCode || 'auto');
    form.append('dst', targetLang.value || 'en');

    try {
        const resp = await fetch('/translate', {
            method: 'POST',
            body: form
        });

        if (!resp.ok) {
            const text = await resp.text();
            throw new Error(text || 'Server error');
        }

        const job = await resp.json();
        statusText.textContent = 'Translating content...';
        simulateProgress(job);
    } catch (err) {
        console.error(err);
        showError('Translation failed: ' + (err.message || err));
        progressStatus.classList.remove('show');
        translateBtn.disabled = false;
    }
});

function simulateProgress(job) {
    let progress = 0;
    const interval = setInterval(() => {
        progress += Math.random() * 8 + 4;
        if (progress > 95) progress = 95;

        progressFill.style.width = progress + '%';
        progressPercent.textContent = Math.floor(progress) + '%';

        if (progress >= 95) {
            clearInterval(interval);
            setTimeout(() => {
                progressFill.style.width = '100%';
                progressPercent.textContent = '100%';
                statusText.textContent = 'Finalizing...';

                setTimeout(() => {
                    progressStatus.classList.remove('show');
                    resultCard.classList.add('show');

                    const outputName = job.output || currentFile.name.replace(/\.[^/.]+$/, '_translated                                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.');
                    downloadLink.href = `/download/${encodeURIComponent(outputName)}`;
                    downloadLink.download = outputName;
                    translateBtn.disabled = false;
                }, 800);
            }, 500);
        }
    }, 600);
}