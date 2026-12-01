
const http = require('node:http');
const port = process.env.PORT || 3000;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET') {
    res.writeHead(405);
    return res.end('Method not allowed');
  }

  if (url.pathname === '/health') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({
      ok: true,
      service: 'Robot Digital KD',
      iaConectada: false
    }));
  }

  if (url.pathname === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end('<h1>Servidor Robot Digital KD activo</h1><p>Inteligencia artificial: pendiente de conexión.</p>');
  }

  res.writeHead(404);
  res.end('No encontrado');

}).listen(port, '0.0.0.0', () => {
  console.log('Servidor Robot Digital KD activo');
});
