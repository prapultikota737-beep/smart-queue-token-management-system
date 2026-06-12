const socket = io();
const pageType = document.documentElement.dataset.page;
const currentTokenElement = document.getElementById('currentToken');
const waitingCountElement = document.getElementById('waitingCount');
const queueListElement = document.getElementById('queueList');
const generateButton = document.getElementById('generateToken');
const nextButton = document.getElementById('nextToken');
const resetButton = document.getElementById('resetQueue');
const toastElement = document.getElementById('toastMessage');
const toastText = document.getElementById('toastText');
let bootstrapToast = null;

if (toastElement) {
  bootstrapToast = new bootstrap.Toast(toastElement, { delay: 3500 });
}

function renderQueue(data) {
  currentTokenElement.textContent = data.currentToken === null ? 'No token yet' : `#${data.currentToken}`;
  waitingCountElement.textContent = data.waitingCount;

  if (!data.queueList.length) {
    queueListElement.innerHTML = '<div class="alert alert-secondary w-100 mb-0">No waiting tokens</div>';
    return;
  }

  queueListElement.innerHTML = data.queueList
    .slice()
    .reverse()
    .map((token) => `<span class="badge rounded-pill bg-primary text-white px-3 py-2">#${token}</span>`)
    .join('');
}

function showToast(message) {
  if (!bootstrapToast || !toastText) {
    return;
  }

  toastText.textContent = message;
  bootstrapToast.show();
}

socket.on('connect', () => {
  console.debug('Connected to server via Socket.IO');
});

socket.on('queueUpdate', (data) => {
  renderQueue(data);
});

socket.on('actionError', (message) => {
  showToast(message);
});

if (generateButton) {
  generateButton.addEventListener('click', () => {
    socket.emit('generateToken');
    if (pageType === 'customer') {
      generateButton.classList.add('btn-loading');
      setTimeout(() => generateButton.classList.remove('btn-loading'), 500);
    }
  });
}

if (nextButton) {
  nextButton.addEventListener('click', () => {
    socket.emit('nextToken');
  });
}

if (resetButton) {
  resetButton.addEventListener('click', () => {
    const confirmed = confirm('Resetting the queue will clear all waiting tokens. Continue?');
    if (confirmed) {
      socket.emit('resetQueue');
    }
  });
}

window.addEventListener('load', () => {
  if (!currentTokenElement || !waitingCountElement || !queueListElement) {
    return;
  }
});
