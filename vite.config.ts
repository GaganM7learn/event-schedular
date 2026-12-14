import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localVercelApiDevPlugin(envVars: Record<string, string>): Plugin {
  return {
    name: 'local-vercel-api-dev',
    apply: 'serve',
    configureServer(server) {
      if (envVars.VITE_DEV_API_PROXY) {
        return;
      }

      for (const [k, v] of Object.entries(envVars)) {
        if (!(k in process.env)) {
          process.env[k] = v;
        }
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const rawUrl = req.url || '';
        if (!rawUrl.startsWith('/api/')) {
          next();
          return;
        }

        const parsedUrl = new URL(rawUrl, 'http://localhost');
        const pathname = parsedUrl.pathname.replace(/\/+$/, '');

        let moduleRelPath: string | null = null;
        const routeParams: Record<string, string> = {};

        if (pathname === '/api/health') {
          moduleRelPath = 'api/health.ts';
        } else if (pathname === '/api/events') {
          moduleRelPath = 'api/events/index.ts';
        } else if (pathname.startsWith('/api/events/')) {
          routeParams.id = decodeURIComponent(pathname.slice('/api/events/'.length));
          moduleRelPath = 'api/events/[id].ts';
        } else if (pathname === '/api/registrations') {
          moduleRelPath = 'api/registrations/index.ts';
        } else if (pathname === '/api/host/dashboard') {
          moduleRelPath = 'api/host/dashboard.ts';
        } else if (pathname === '/api/host/events') {
          moduleRelPath = 'api/host/events/index.ts';
        } else if (pathname.startsWith('/api/host/events/')) {
          routeParams.id = decodeURIComponent(pathname.slice('/api/host/events/'.length));
          moduleRelPath = 'api/host/events/[id].ts';
        } else if (pathname === '/api/host/registrations') {
          moduleRelPath = 'api/host/registrations/index.ts';
        } else if (pathname === '/api/host/export') {
          moduleRelPath = 'api/host/export.ts';
        }

        if (!moduleRelPath) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'API route not found.' } }));
          return;
        }

        try {
          const query: Record<string, string | string[]> = { ...routeParams };
          for (const key of new Set(parsedUrl.searchParams.keys())) {
            const values = parsedUrl.searchParams.getAll(key);
            query[key] = values.length > 1 ? values : values[0];
          }

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const contentType = String(req.headers['content-type'] || '').toLowerCase();
          let parsedBody: unknown = undefined;
          if (rawBody.length > 0) {
            if (contentType.includes('application/json')) {
              try {
                parsedBody = JSON.parse(rawBody);
              } catch {
                parsedBody = rawBody;
              }
            } else {
              parsedBody = rawBody;
            }
          }

          const vercelReq = Object.assign(req, {
            query,
            cookies: {},
            body: parsedBody,
          });

          const vercelRes = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(jsonBody: unknown) {
              if (!res.headersSent) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
              }
              res.end(JSON.stringify(jsonBody));
              return vercelRes;
            },
            send(body: unknown) {
              if (Buffer.isBuffer(body) || typeof body === 'string') {
                res.end(body);
              } else if (body === undefined || body === null) {
                res.end();
              } else {
                if (!res.headersSent) {
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                }
                res.end(JSON.stringify(body));
              }
              return vercelRes;
            },
            redirect(statusOrUrl: string | number, url?: string) {
              if (typeof statusOrUrl === 'number') {
                res.statusCode = statusOrUrl;
                res.setHeader('Location', url || '/');
              } else {
                res.statusCode = 307;
                res.setHeader('Location', statusOrUrl);
              }
              res.end();
              return vercelRes;
            },
          });

          const absoluteModulePath = path.resolve(process.cwd(), moduleRelPath);
          const mod = await server.ssrLoadModule(absoluteModulePath);
          await mod.default(vercelReq, vercelRes);
        } catch (err) {
          console.error('[Local API Dev Middleware]', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: { code: 'DEV_API_ERROR', message: 'Internal dev API error.' },
              }),
            );
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const envVars = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss(), localVercelApiDevPlugin(envVars)],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/,
              },
              {
                name: 'vendor-supabase',
                test: /[\\/]node_modules[\\/]@supabase[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      ...(envVars.VITE_DEV_API_PROXY
        ? {
            proxy: {
              '/api': {
                target: envVars.VITE_DEV_API_PROXY,
                changeOrigin: true,
              },
            },
          }
        : {}),
    },
  };
});
