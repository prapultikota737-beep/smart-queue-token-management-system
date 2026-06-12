const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs/promises');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const queueFile = path.join(__dirname, 'queue.json');

let queueData = {
  lastToken: 0,
  currentToken: null,
  waiting: []
};

async function loadQueue() {
  try {
    const raw = await fs.readFile(queueFile, 'utf8');
    const parsed = JSON.parse(raw);

    queueData = {
      lastToken: Number(parsed.lastToken) || 0,
      currentToken: parsed.currentToken === null ? null : parsed.currentToken,
      waiting: Array.isArray(parsed.waiting) ? parsed.waiting : []
    };
  } catch (error) {
    queueData = {
      lastToken: 0,
      currentToken: null,
      waiting: []
    };
    await saveQueue();
  }
}

async function saveQueue() {
  await fs.writeFile(queueFile, JSON.stringify(queueData, null, 2), 'utf8');
}

function getQueueStatus() {
  return {
    currentToken: queueData.currentToken,
    waitingCount: queueData.waiting.length,
    queueList: queueData.waiting,
    lastToken: queueData.lastToken
  };
}

async function updateAndBroadcast() {
  await saveQueue();
  io.emit('queueUpdate', getQueueStatus());
}

app.use(express.static(path.join(__dirname, 'public')));
app.get('/status', (req, res) => res.json(getQueueStatus()));

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.emit('queueUpdate', getQueueStatus());

  socket.on('generateToken', async () => {
    const nextToken = queueData.lastToken + 1;
    queueData.lastToken = nextToken;
    queueData.waiting.push(nextToken);
    await updateAndBroadcast();
  });

  socket.on('nextToken', async () => {
    if (queueData.waiting.length === 0) {
      socket.emit('actionError', 'There are no waiting tokens to serve.');
      return;
    }

    queueData.currentToken = queueData.waiting.shift();
    await updateAndBroadcast();
  });

  socket.on('resetQueue', async () => {
    queueData = {
      lastToken: 0,
      currentToken: null,
      waiting: []
    };
    await updateAndBroadcast();
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;

loadQueue()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Unable to start server:', error);
    process.exit(1);
  });
