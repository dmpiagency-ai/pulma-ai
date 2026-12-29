import express from 'express';
import path from 'node:path';
import { createPulmaApiApp } from './apiMiddleware';

const app = createPulmaApiApp();
const distDir = path.resolve(process.cwd(), 'dist');

app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => {
  console.log(`PULMA AI servidor activo em http://0.0.0.0:${port}`);
});
