const pickBtn = document.getElementById('pickBtn');
const fileInput = document.getElementById('fileInput');
const fileMeta = document.getElementById('fileMeta');
const preview = document.getElementById('preview');
const fileTitle = document.getElementById('fileTitle');
const fileSnippet = document.getElementById('fileSnippet');
const cancelBtn = document.getElementById('cancelBtn');
const detectBtn = document.getElementById('detectBtn');
const detected = document.getElementById('detected');
const translateBtn = document.getElementById('translateBtn');
const targetLang = document.getElementById('targetLang');
const progressWrap = document.getElementById('progressWrap');
const progressBar = document.getElementById('progressBar');
const statusText = document.getElementById('statusText');
const downloadArea = document.getElementById('downloadArea');
const downloadLink = document.getElementById('downloadLink');
const errorBox = document.getElementById('error');

let currentFile = null;
let detectedLang = null;
let jobId = null;

pickBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', onFileChosen);
cancelBtn.addEventListener('click', reset);

function reset() {
    fileInput.value = '';
    currentFile = null;
    preview.style.display = 'none';
    fileMeta.textContent = 'No file selected';
    detected.textContent = 'Detected: —';
    detectedLang = null;
    downloadArea.style.display = 'none';
    progressWrap.style.display = 'none';
    errorBox.style.display = 'none';
}

async function onFileChosen(e) {
    const f = e.target.files[0];
    if (!f) {
        return;
    }
    currentFile = f;
    fileMeta.textContent = `Selected: ${f.name} — ${Math.round(f.size / 1024)} KB`;

    fileTitle.textContent = f.name;
    preview.style.display = 'block';

    const text = await f.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
    const slice = lines.slice(0, 30).join('\n');
    fileSnippet.textContent = slice || '(empty preview)';
    detected.textContent = 'Detected: —';
    detectedLang = null;
    downloadArea.style.display = 'none';
    progressWrap.style.display = 'none';
    errorBox.style.display = 'none';
}

detectBtn.addEventListener('click', async () => {
    if (!currentFile) { alert('Choose a file first'); return; }
    detectBtn.disabled = true;
    detected.textContent = 'Detecting...';
    errorBox.style.display = 'none';
    try {
        const text = (await currentFile.text())
            .split(/\r?\n/)
            .filter(l => l.trim() !== '')
            .slice(0, 30)
            .join('\n');
        const resp = await fetch('/detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: text })
        });
        if (!resp.ok) throw await resp.text();
        const data = await resp.json();
        detectedLang = data.language || 'auto';
        detected.textContent = `Detected: ${detectedLang} (confidence: ${Math.round((data.confidence || 0) * 100)}%)`;
    } catch (err) {
        console.error(err);
        errorBox.style.display = 'block';
        errorBox.textContent = 'Language detection failed: ' + (err.message || err);
        detected.textContent = 'Detected: auto';
        detectedLang = 'auto';
    } finally {
        detectBtn.disabled = false;
    }
});

translateBtn.addEventListener('click', async () => {
    if (!currentFile) { alert('Choose a file first'); return; }
    translateBtn.disabled = true;
    errorBox.style.display = 'none';
    progressWrap.style.display = 'block';
    progressBar.value = 0;
    statusText.textContent = 'Uploading file...';

    const form = new FormData();
    form.append('file', currentFile);
    form.append('src', detectedLang || 'auto');
    form.append('dst', targetLang.value || 'en');

    try {
        const resp = await fetch('/translate', { method: 'POST', body: form });
        if (!resp.ok) {
            const text = await resp.text();
            throw new Error(text || 'Server error');
        }
        const job = await resp.json();
        jobId = job.job_id;
        statusText.textContent = 'Translation queued...';
        pollProgress(jobId);
    } catch (err) {
        console.error(err);
        errorBox.style.display = 'block';
        errorBox.textContent = 'Translation failed: ' + (err.message || err);
        translateBtn.disabled = false;
        progressWrap.style.display = 'none';
    }
});

async function pollProgress(id) {
    statusText.textContent = 'Translating...';
    const interval = 2000;
    const maxTries = 600; // timeout ~20 minutes
    let tries = 0;
    const tick = async () => {
        tries++;
        try {
            const resp = await fetch(`/api/status/${id}`);
            if (!resp.ok) throw new Error('Failed to get status');
            const s = await resp.json();
            const pct = s.progress || 0;
            progressBar.value = Math.min(100, Math.floor(pct));
            statusText.textContent = s.status;
            if (s.status === 'completed') {
                progressBar.value = 100;
                // show download link
                downloadArea.style.display = 'block';
                downloadLink.href = `/download/${encodeURIComponent(s.output_filename)}`;
                downloadLink.textContent = 'Download: ' + s.output_filename;
                translateBtn.disabled = false;
                return;
            } else if (s.status === 'failed') {
                errorBox.style.display = 'block';
                errorBox.textContent = 'Translation failed: ' + (s.error || 'unknown');
                translateBtn.disabled = false;
                return;
            } else {
                if (tries > maxTries) {
                    errorBox.style.display = 'block';
                    errorBox.textContent = 'Translation timed out.';
                    translateBtn.disabled = false;
                    return;
                }
                setTimeout(tick, interval);
            }
        } catch (err) {
            console.error(err);
            errorBox.style.display = 'block';
            errorBox.textContent = 'Status check failed: ' + (err.message || err);
            translateBtn.disabled = false;
        }
    };
    tick();
}
