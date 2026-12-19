import { defineConfig, type Plugin, type Connect } from 'vite';
import type http from 'node:http';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { decide, isValidRequest } from './src/lib/context-war';

function contextWarApi(): Plugin {
  const handler = (req: Connect.IncomingMessage, res: http.ServerResponse) => {
    const send = (status: number, payload: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(payload));
    };
    if (req.method !== 'POST') {
      send(405, { error: 'Method not allowed. Use POST.' });
      return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      if (chunks.length < 1e4) chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw) {
          send(400, { error: 'Request body must be JSON.' });
          return;
        }
        let body: unknown;
        try {
          body = JSON.parse(raw);
        } catch {
          send(400, { error: 'Invalid JSON in request body.' });
          return;
        }
        if (!isValidRequest(body)) {
          send(422, {
            error:
              'Expected { case_id: string, question: string, documents: [{ id: string, text: string }] }.',
          });
          return;
        }
        send(200, decide(body));
      } catch (err) {
        send(500, {
          error: err instanceof Error ? err.message : 'Internal error.',
        });
      }
    });
  };

  return {
    name: 'context-war-api',
    configureServer(server) {
      server.middlewares.use('/api/context-war', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/context-war', handler);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), contextWarApi()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
