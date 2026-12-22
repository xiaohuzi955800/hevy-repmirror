// Local dev server (production uses Vercel functions in api/ + static public/).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { loginHandler, callbackHandler, logoutHandler, dataHandler, demoHandler } from './lib/handlers.js';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const routes = {
  '/api/auth/login': loginHandler,
  '/api/auth/callback': callbackHandler,
  '/api/auth/logout': logoutHandler,
  '/api/data': dataHandler,
  '/api/demo': demoHandler,
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (routes[pathname]) return routes[pathname](req, res);
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  try {
    const body = await readFile(join(import.meta.dirname, 'public', file));
    res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
}).listen(process.env.PORT ?? 3000, () => console.log(`RepMirror dev: http://localhost:${process.env.PORT ?? 3000}`));
