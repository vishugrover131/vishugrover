const http = require('http');
const fs = require('fs');
const path = require('path');

const generateBrief = require('./api/generate-brief.js');

const PORT = process.env.PORT || 3000;

const STATIC_FILES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/styles.css': 'styles.css',
  '/script.js': 'script.js'
};

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8'
};

function serveStatic(req, res, filename) {
  const filePath = path.join(__dirname, filename);
  fs.readFile(filePath, (err, contents) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'content-type': CONTENT_TYPES[ext] || 'application/octet-stream' });
    res.end(contents);
  });
}

function wrapResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  };
  return res;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/generate-brief') {
    wrapResponse(res);
    generateBrief(req, res).catch((err) => {
      res.status(500).json({ error: 'internal_error', message: err.message });
    });
    return;
  }

  const staticFile = STATIC_FILES[url.pathname];
  if (staticFile) {
    serveStatic(req, res, staticFile);
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Creative Brief Generator running at http://localhost:${PORT}`);
});
