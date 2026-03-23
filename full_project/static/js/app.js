// Simple markdown to HTML renderer
function renderMarkdown(md) {
  let html = md
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/^---$/gm, '<hr>')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^\* (.+)$/gm, '<li>$1</li>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li>$2</li>');

  // Wrap consecutive li elements
  html = html.replace(/(<li>.*<\/li>\n?)+/g, (match) => `<ul>${match}</ul>`);

  // Wrap paragraphs
  html = html.split('\n\n').map(block => {
    block = block.trim();
    if (!block) return '';
    if (/^<(h[1-3]|ul|ol|hr|blockquote)/.test(block)) return block;
    if (block.includes('\n')) block = block.replace(/\n/g, ' ');
    return `<p>${block}</p>`;
  }).join('\n');

  return html;
}

// State
let files = [];

// DOM refs
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const fileList = document.getElementById('file-list');
const synthesizeBtn = document.getElementById('synthesize-btn');
const fileCountLabel = document.getElementById('file-count-label');
const uploadSection = document.getElementById('upload-section');
const resultsSection = document.getElementById('results-section');
const reportContent = document.getElementById('report-content');
const cursor = document.getElementById('cursor');
const resultsMeta = document.getElementById('results-meta');

// Drag & drop
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  addFiles(Array.from(e.dataTransfer.files));
});
dropZone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
  addFiles(Array.from(fileInput.files));
  fileInput.value = '';
});

function addFiles(newFiles) {
  const allowed = ['pdf', 'txt', 'md', 'csv'];
  newFiles.forEach(f => {
    const ext = f.name.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) { showToast(`Skipped: ${f.name} (unsupported format)`); return; }
    if (files.find(x => x.name === f.name)) return;
    files.push(f);
  });
  renderFileList();
  updateBtn();
}

function removeFile(name) {
  files = files.filter(f => f.name !== name);
  renderFileList();
  updateBtn();
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function renderFileList() {
  fileList.innerHTML = files.map(f => {
    const ext = f.name.split('.').pop().toUpperCase();
    return `
      <div class="file-item">
        <span class="file-ext">${ext}</span>
        <span class="file-name" title="${f.name}">${f.name}</span>
        <span class="file-size">${formatSize(f.size)}</span>
        <button class="file-remove" onclick="removeFile('${f.name.replace(/'/g, "\\'")}')" title="Remove">×</button>
      </div>`;
  }).join('');
  fileCountLabel.textContent = files.length === 0
    ? '0 documents ready'
    : `${files.length} document${files.length > 1 ? 's' : ''} ready`;
}

function updateBtn() {
  synthesizeBtn.disabled = files.length === 0;
}

function getCsrfToken() {
  const cookie = document.cookie.split(';').find(c => c.trim().startsWith('csrftoken='));
  return cookie ? cookie.split('=')[1] : '';
}

async function startSynthesis() {
  if (files.length === 0) return;

  const focus = document.getElementById('focus').value;
  const style = document.querySelector('input[name="style"]:checked').value;

  // Switch to results view
  uploadSection.style.display = 'none';
  resultsSection.style.display = 'flex';
  reportContent.innerHTML = '';
  cursor.classList.remove('hidden');
  resultsMeta.textContent = `Synthesizing ${files.length} document${files.length > 1 ? 's' : ''}…`;

  const formData = new FormData();
  files.forEach(f => formData.append('files', f));
  formData.append('focus', focus);
  formData.append('style', style);
  formData.append('csrfmiddlewaretoken', getCsrfToken());

  let raw = '';
  const start = Date.now();

  try {
    const response = await fetch('/synthesize/', {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Server error');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const text = decoder.decode(value, { stream: true });
      const lines = text.split('\n');

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const data = JSON.parse(line.slice(6));
          if (data.error) throw new Error(data.error);
          if (data.chunk) {
            raw += data.chunk;
            reportContent.innerHTML = renderMarkdown(raw);
          }
          if (data.done) {
            cursor.classList.add('hidden');
            const elapsed = ((Date.now() - start) / 1000).toFixed(1);
            resultsMeta.textContent = `Synthesized ${files.length} document${files.length > 1 ? 's' : ''} in ${elapsed}s`;
          }
        } catch (e) {
          if (e.message !== 'Unexpected end of JSON input') {
            showError(e.message);
          }
        }
      }
    }
  } catch (err) {
    showError(err.message);
  }
}

function showError(msg) {
  cursor.classList.add('hidden');
  reportContent.innerHTML += `<p style="color:var(--red);margin-top:16px">Error: ${msg}</p>`;
  resultsMeta.textContent = 'Synthesis failed';
}

function resetApp() {
  files = [];
  renderFileList();
  updateBtn();
  reportContent.innerHTML = '';
  resultsSection.style.display = 'none';
  uploadSection.style.display = 'flex';
  cursor.classList.remove('hidden');
}

function copyReport() {
  const text = reportContent.innerText;
  navigator.clipboard.writeText(text).then(() => showToast('Report copied to clipboard'));
}

function downloadReport() {
  const text = reportContent.innerText;
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `synthesis-${new Date().toISOString().slice(0,10)}.txt`;
  a.click();
  showToast('Report downloaded');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}
