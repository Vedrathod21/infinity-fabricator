import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FabricatorEngine } from './src/lib/core.ts';
import { DEMO_IDEAS } from './src/lib/demos.ts';
import {
  exportGcode,
  exportJson,
  exportManufacturingSummary,
  exportMarkdown,
} from './src/lib/exporters.ts';
import { fabricateWithGemini } from './src/lib/gemini.ts';
import { BRAND, TAGLINE, VERSION } from './src/lib/models.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const engine = new FabricatorEngine(BRAND);

// Seed in-memory history with the 5 demo ideas
for (const idea of [...DEMO_IDEAS].reverse()) {
  engine.fabricate(idea);
}

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/version', (_req, res) => {
  res.json({
    name: 'Infinity Fabricator',
    brand: BRAND,
    tagline: TAGLINE,
    version: VERSION,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.get('/api/demos', (_req, res) => {
  res.json({ demos: DEMO_IDEAS });
});

app.get('/api/history', (_req, res) => {
  res.json({ history: engine.history });
});

app.get('/api/results/:id', (req, res) => {
  const { id } = req.params;
  const found = engine.history.find(
    (item) => item.design.design_id === id || item.result_id === id,
  );
  if (!found) {
    res.status(404).json({ error: 'Fabrication result not found' });
    return;
  }
  res.json(found);
});

app.post('/api/fabricate', (req, res) => {
  const idea = typeof req.body?.idea === 'string' ? req.body.idea : '';
  const name = typeof req.body?.name === 'string' ? req.body.name : undefined;

  try {
    const result = engine.fabricate(idea, name);
    res.status(201).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid idea input';
    res.status(400).json({ error: message });
  }
});

app.post('/api/fabricate/ai', async (req, res) => {
  const idea = typeof req.body?.idea === 'string' ? req.body.idea.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name : undefined;

  if (!idea) {
    res.status(400).json({ error: 'Idea cannot be empty' });
    return;
  }

  try {
    const result = await fabricateWithGemini(idea, name);
    engine.history.unshift(result);
    res.status(201).json(result);
  } catch (err) {
    const status = (err as Error & { statusCode?: number }).statusCode ?? 502;
    const message =
      err instanceof Error
        ? err.message
        : 'AI fabrication request failed. Please check GEMINI_API_KEY in Settings > Secrets.';
    res.status(status).json({ error: message });
  }
});

app.get('/api/results/:id/export/:format', (req, res) => {
  const { id, format } = req.params;
  const found = engine.history.find(
    (item) => item.design.design_id === id || item.result_id === id,
  );
  if (!found) {
    res.status(404).json({ error: 'Fabrication result not found' });
    return;
  }

  const designId = found.design.design_id;

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_result.json"`);
    res.send(exportJson(found));
    return;
  }

  if (format === 'md' || format === 'markdown') {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_report.md"`);
    res.send(exportMarkdown(found));
    return;
  }

  if (format === 'txt' || format === 'mfg') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${designId}_manufacturing.txt"`,
    );
    res.send(exportManufacturingSummary(found));
    return;
  }

  if (format === 'gcode') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_toolpath.gcode"`);
    res.send(exportGcode(found));
    return;
  }

  res.status(400).json({ error: 'Unsupported export format. Use json, md, txt, or gcode.' });
});

app.delete('/api/history/:id', (req, res) => {
  const { id } = req.params;
  const idx = engine.history.findIndex(
    (item) => item.design.design_id === id || item.result_id === id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Fabrication result not found' });
    return;
  }
  engine.history.splice(idx, 1);
  res.json({ ok: true });
});

function resolvePort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const parsed = Number(process.argv[portArgIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT) || 3000;
}

async function startServer() {
  const port = resolvePort();
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Infinity Fabricator listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
