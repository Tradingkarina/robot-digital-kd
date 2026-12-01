
const http = require('node:http');
const crypto = require('node:crypto');

const port = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;
const accessKey = process.env.ROBOT_ACCESS_KEY;

function autorizado(req) {
  if (!accessKey) return false;
  const a = Buffer.from(req.headers.authorization || '');
  const b = Buffer.from('Bearer ' + accessKey);
  return a.length === b.length &&
    crypto.timingSafeEqual(a, b);
}

http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Access-Control-Allow-Origin',
    'https://tradingkarina.github.io');
  res.setHeader('Access-Control-Allow-Methods',
    'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers',
    'Content-Type, Authorization');

  function responder(status, data) {
    res.writeHead(status);
    res.end(JSON.stringify(data));
  }

  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'OPTIONS') {
    return responder(204);
  }

  if (req.method === 'GET' &&
      ['/', '/health'].includes(url.pathname)) {
    return responder(200, {
      ok: true,
      version: '3.1-diagnostico',
      servidor: 'Robot Digital KD activo',
      geminiConfigurado: Boolean(apiKey),
      accesoConfigurado: Boolean(accessKey)
    });
  }

  if (req.method !== 'POST' ||
      url.pathname !== '/generar') {
    return responder(404, {
      error: 'Ruta no encontrada'
    });
  }

  if (!autorizado(req)) {
    return responder(401, {
      error: 'Acceso no autorizado'
    });
  }

  if (!apiKey) {
    return responder(503, {
      error: 'Gemini no configurado'
    });
  }

  try {
    let body = '';

    for await (const chunk of req) {
      body += chunk.toString();
      if (Buffer.byteLength(body) > 16000) {
        return responder(413, {
          error: 'Solicitud demasiado grande'
        });
      }
    }

    const datos = JSON.parse(body);
    const prompt = datos.prompt;

    if (typeof prompt !== 'string' ||
        !prompt.trim() || prompt.length > 4000) {
      return responder(400, {
        error: 'Escribe una solicitud válida'
      });
    }

    console.log('Iniciando solicitud a Gemini');

    const respuesta = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: 'Eres un asistente de marketing digital. Responde en español y evita promesas falsas de ingresos. ' + prompt
            }]
          }],
          generationConfig: {
            maxOutputTokens: 1024
          }
        })
      }
    );

    console.log('Estado Gemini:', respuesta.status);

    if (!respuesta.ok) {
      return responder(502, {
        error: 'Error de Gemini',
        estado: respuesta.status
      });
    }

    const resultado = await respuesta.json();

    const texto = resultado.candidates?.[0]
      ?.content?.parts?.map(p => p.text || '')
      .join('') || '';

    if (!texto.trim()) {
      console.warn('Gemini devolvió una respuesta vacía');
      return responder(502, {
        error: 'Gemini no devolvió contenido'
      });
    }

    console.log('Contenido generado correctamente');

    return responder(200, { texto });

  } catch (error) {
    console.error(
      'Error IA:',
      error.name,
      error.cause?.code || ''
    );

    return responder(500, {
      error: error.name === 'TimeoutError'
        ? 'Gemini tardó demasiado en responder'
        : 'No se pudo generar contenido'
    });
  }

}).listen(port, '0.0.0.0', () => {
  console.log('Robot Digital KD 3.1 activo');
});
