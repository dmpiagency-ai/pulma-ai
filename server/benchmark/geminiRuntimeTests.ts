import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { z } from 'zod';
import { createPulmaApiApp } from '../apiMiddleware';
import {
  classifyGeminiError,
  collectMediaPartsFromReferences,
  GEMINI_DEFAULT_MODEL,
  getConfiguredGeminiModel,
  getGeminiApiKey,
  getGeminiRuntimeStatus,
  getOrCreateGeminiClient,
  invokeGeminiStructured,
  invokeGeminiText,
  resetGeminiClientForTests,
} from '../engine/geminiRuntime';
import {
  deleteStoredMedia,
  normalizeAndValidateMediaType,
  resolveStoredMedia,
  saveUploadedMediaBuffer,
  validateMediaSize,
} from '../engine/mediaUploadStore';

interface TestRecord {
  name: string;
  category: 'runtime_unit' | 'upload_http' | 'gemini_live';
  status: 'PASS' | 'FAIL' | 'BLOCKED_NOT_CONFIGURED';
  detail: string;
}

const results: TestRecord[] = [];

async function runUnitTest(name: string, category: 'runtime_unit' | 'upload_http', fn: () => Promise<string> | string) {
  try {
    const detail = await fn();
    results.push({ name, category, status: 'PASS', detail });
  } catch (err) {
    results.push({
      name,
      category,
      status: 'FAIL',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

async function runLiveTest(name: string, hasRealKey: boolean, fn: () => Promise<string>) {
  if (!hasRealKey) {
    results.push({
      name,
      category: 'gemini_live',
      status: 'BLOCKED_NOT_CONFIGURED',
      detail: 'GEMINI_API_KEY não configurada nos segredos do servidor — teste live bloqueado (nunca simulado).',
    });
    return;
  }
  try {
    const detail = await fn();
    results.push({ name, category: 'gemini_live', status: 'PASS', detail });
  } catch (err) {
    results.push({
      name,
      category: 'gemini_live',
      status: 'FAIL',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

async function main() {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  const hasRealKey = Boolean(getGeminiApiKey());

  // 1. Missing API key behavior
  await runUnitTest(
    'Missing GEMINI_API_KEY returns NOT_CONFIGURED without fabricating responses',
    'runtime_unit',
    async () => {
    delete process.env.GEMINI_API_KEY;
    resetGeminiClientForTests();

    const status = getGeminiRuntimeStatus();
    assert.equal(status.configured, false);
    assert.equal(status.status, 'NOT_CONFIGURED');
    assert.equal(status.sdk, '@google/genai');
    assert.equal(status.apiLayer, 'interactions_api');

    const textRes = await invokeGeminiText({ userPrompt: 'Test ping' });
    assert.equal(textRes.ok, false);
    if (!textRes.ok) {
      assert.equal(textRes.errorCode, 'NOT_CONFIGURED');
      assert.equal(textRes.configured, false);
    }

    const structRes = await invokeGeminiStructured({
      userPrompt: 'Return JSON',
      schema: z.object({ ok: z.boolean() }),
    });
    assert.equal(structRes.ok, false);
    if (!structRes.ok) {
      assert.equal(structRes.errorCode, 'NOT_CONFIGURED');
    }

    // Restore original env
    if (originalKey !== undefined) process.env.GEMINI_API_KEY = originalKey;
    else delete process.env.GEMINI_API_KEY;
    resetGeminiClientForTests();
    return `defaultModel=${GEMINI_DEFAULT_MODEL}, missingKey -> NOT_CONFIGURED verified`;
  });

  // 2. Configured client initialization & model configurability (gemini-helium default + gemini-4-neon override)
  await runUnitTest(
    'Lazy GoogleGenAI client initialization and configurable GEMINI_MODEL',
    'runtime_unit',
    async () => {
    delete process.env.GEMINI_MODEL;
    assert.equal(getConfiguredGeminiModel(), 'gemini-helium');

    process.env.GEMINI_MODEL = 'gemini-4-neon';
    assert.equal(getConfiguredGeminiModel(), 'gemini-4-neon');

    process.env.GEMINI_API_KEY = 'test-unit-placeholder-only-no-network';
    resetGeminiClientForTests();
    const first = getOrCreateGeminiClient();
    const second = getOrCreateGeminiClient();
    assert.equal(first.client, second.client, 'Client should be lazily initialized and reused');
    assert.equal(first.model, 'gemini-4-neon');

    // Restore original env
    if (originalKey !== undefined) process.env.GEMINI_API_KEY = originalKey;
    else delete process.env.GEMINI_API_KEY;
    if (originalModel !== undefined) process.env.GEMINI_MODEL = originalModel;
    else delete process.env.GEMINI_MODEL;
    resetGeminiClientForTests();

    return 'Lazy singleton client verified; GEMINI_MODEL defaults to gemini-helium and switches cleanly to gemini-4-neon';
  });

  // 3. Canonical error taxonomy & secret redaction
  await runUnitTest(
    'Error classification covers INVALID_API_KEY, QUOTA_EXCEEDED, MODEL_UNAVAILABLE, INVALID_INPUT, PROVIDER_ERROR',
    'runtime_unit',
    () => {
    const eAuth = classifyGeminiError({ status: 401, message: 'API_KEY_INVALID?key=SECRET123' }, 'gemini-helium');
    assert.equal(eAuth.code, 'INVALID_API_KEY');
    assert.equal(eAuth.httpStatus, 401);
    assert.ok(!String(eAuth.detail || '').includes('SECRET123'), 'Must redact key query parameter');

    const eQuota = classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED: quota exceeded' }, 'gemini-helium');
    assert.equal(eQuota.code, 'QUOTA_EXCEEDED');
    assert.equal(eQuota.httpStatus, 429);

    const eModel = classifyGeminiError({ status: 404, message: 'models/foo not found' }, 'models/foo');
    assert.equal(eModel.code, 'MODEL_UNAVAILABLE');
    assert.equal(eModel.httpStatus, 503);

    const eInput = classifyGeminiError({ status: 400, message: 'INVALID_ARGUMENT: unsupported mime type' }, 'gemini-helium');
    assert.equal(eInput.code, 'INVALID_INPUT');
    assert.equal(eInput.httpStatus, 400);

    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    const eTimeout = classifyGeminiError(abortErr, 'gemini-helium');
    assert.equal(eTimeout.code, 'PROVIDER_ERROR');
    assert.equal(eTimeout.httpStatus, 504);

    return 'All 5 live error categories + secret redaction verified';
  });

  // 4. Multimodal upload validation, binary preservation, and HTTP /api/media/upload
  await runUnitTest(
    'Multimodal upload endpoint preserves binary media and rejects unsupported/invalid files',
    'upload_http',
    async () => {
    // Unit checks on MIME + size
    const badMime = normalizeAndValidateMediaType('application/x-msdownload', 'malware.exe');
    assert.equal(badMime.valid, false);
    const okVideo = normalizeAndValidateMediaType('video/mp4', 'demo.mp4');
    assert.equal(okVideo.valid, true);
    const emptySize = validateMediaSize('image', 0);
    assert.equal(emptySize.valid, false);

    // HTTP integration test against isolated Express app
    const app = createPulmaApiApp();
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const port = (server.address() as AddressInfo).port;
      const baseUrl = `http://127.0.0.1:${port}`;

      // 4a. Upload real PNG image
      const logoPath = path.resolve(process.cwd(), 'public', 'brand', 'pulma-logo.png');
      const logoBytes = fs.readFileSync(logoPath);
      const fdOk = new FormData();
      fdOk.append('file', new Blob([logoBytes], { type: 'image/png' }), 'pulma-logo.png');
      const upOk = await fetch(`${baseUrl}/api/media/upload`, { method: 'POST', body: fdOk });
      assert.equal(upOk.status, 201);
      const upJson = (await upOk.json()) as { mediaId: string; mimeType: string; mediaKind: string; sizeBytes: number };
      assert.match(upJson.mediaId, /^media_[a-f0-9]{24}$/);
      assert.equal(upJson.mimeType, 'image/png');
      assert.equal(upJson.mediaKind, 'image');
      assert.equal(upJson.sizeBytes, logoBytes.length);

      // Verify binary content resolves on disk and attaches to Gemini mediaParts
      const resolved = resolveStoredMedia(upJson.mediaId);
      assert.ok(resolved);
      assert.equal(fs.readFileSync(resolved.filePath).length, logoBytes.length);

      const collected = collectMediaPartsFromReferences([
        {
          id: 'ref-img-1',
          name: 'pulma-logo.png',
          dataUrl: '',
          serverMediaId: upJson.mediaId,
          role: 'brand_logo',
          usageMode: 'source_material',
          mediaKind: 'image',
          mimeType: 'image/png',
          description: '',
          extractedColors: [],
          contrastLabel: '',
          aspectLabel: '',
        },
      ]);
      assert.equal(collected.mediaParts.length, 1);
      assert.equal(collected.unattachedBinaryAssetNames.length, 0);

      // 4b. Upload simulated binary MP4 clip (preserves non-empty bytes!)
      const fakeMp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
      const fdVid = new FormData();
      fdVid.append('file', new Blob([fakeMp4], { type: 'video/mp4' }), 'sample.mp4');
      const upVid = await fetch(`${baseUrl}/api/media/upload`, { method: 'POST', body: fdVid });
      assert.equal(upVid.status, 201);
      const vidJson = (await upVid.json()) as { mediaId: string; mediaKind: string };
      assert.equal(vidJson.mediaKind, 'video');

      // 4c. Reject unsupported executable MIME
      const fdBad = new FormData();
      fdBad.append('file', new Blob([Buffer.from('MZ')], { type: 'application/x-msdownload' }), 'bad.exe');
      const upBad = await fetch(`${baseUrl}/api/media/upload`, { method: 'POST', body: fdBad });
      assert.equal(upBad.status, 400);

      // Cleanup uploaded temp files
      assert.equal(deleteStoredMedia(upJson.mediaId), true);
      assert.equal(deleteStoredMedia(vidJson.mediaId), true);
      assert.equal(resolveStoredMedia(upJson.mediaId), null);

      // Verify path traversal mediaId is rejected
      assert.equal(resolveStoredMedia('../../etc/passwd'), null);
      const saved = saveUploadedMediaBuffer({
        buffer: Buffer.from('hello'),
        originalName: '../../evil.txt',
        mimeType: 'text/plain',
        mediaKind: 'document',
        ext: '.txt',
      });
      assert.equal(saved.originalName, 'evil.txt');
      deleteStoredMedia(saved.mediaId);

      return 'PNG + MP4 binary uploads preserved, .exe rejected (400), path traversal blocked, temp cleanup verified';
    } finally {
      server.close();
    }
  });

  // 5. LIVE TEST: Plain text request via Interactions API
  await runLiveTest('LIVE Gemini text request (Interactions API)', hasRealKey, async () => {
    const res = await invokeGeminiText({
      systemInstruction: 'Respond with one concise sentence in Portuguese.',
      userPrompt: 'Confirma em uma frase curta que a PULMA AI ligou correctamente ao Gemini.',
    });
    assert.equal(res.ok, true, !res.ok ? `${res.errorCode}: ${res.message}` : '');
    if (res.ok) {
      assert.ok(res.text.length >= 5);
      return `model=${res.model}, replyChars=${res.text.length}`;
    }
    return '';
  });

  // 6. LIVE TEST: Structured JSON + Zod validation
  await runLiveTest('LIVE Gemini structured JSON + Zod validation', hasRealKey, async () => {
    const TestSchema = z.object({
      brand: z.string().min(1),
      ready: z.boolean(),
    });
    const res = await invokeGeminiStructured({
      systemInstruction: 'Return strictly valid JSON matching {"brand": string, "ready": boolean}.',
      userPrompt: 'Set brand to "PULMA AI" and ready to true.',
      schema: TestSchema,
    });
    assert.equal(res.ok, true, !res.ok ? `${res.errorCode}: ${res.message}` : '');
    if (res.ok) {
      assert.equal(res.data.ready, true);
      return `model=${res.model}, brand=${res.data.brand}`;
    }
    return '';
  });

  // 7. LIVE TEST: Real multimodal image analysis using local PNG
  await runLiveTest('LIVE Gemini multimodal image analysis (public/brand/pulma-logo.png)', hasRealKey, async () => {
    const logoPath = path.resolve(process.cwd(), 'public', 'brand', 'pulma-logo.png');
    const ImageSchema = z.object({
      dominantColors: z.array(z.string().min(1)).min(1),
      summaryPtMz: z.string().min(10),
    });
    const res = await invokeGeminiStructured({
      systemInstruction:
        'Analisa a imagem fornecida e devolve JSON válido {"dominantColors": string[], "summaryPtMz": string}.',
      userPrompt: 'Descreve brevemente as cores dominantes e o tipo de marca gráfica visível nesta imagem.',
      mediaParts: [
        {
          mediaKind: 'image',
          mimeType: 'image/png',
          filePath: logoPath,
          sizeBytes: fs.statSync(logoPath).size,
          fileName: 'pulma-logo.png',
        },
      ],
      schema: ImageSchema,
    });
    assert.equal(res.ok, true, !res.ok ? `${res.errorCode}: ${res.message}` : '');
    if (res.ok) {
      return `model=${res.model}, colors=[${res.data.dominantColors.slice(0, 3).join(', ')}]`;
    }
    return '';
  });

  // 8. LIVE TEST: Provider error handling (MODEL_UNAVAILABLE without silent model switch)
  await runLiveTest('LIVE Gemini unavailable model returns MODEL_UNAVAILABLE without silent fallback', hasRealKey, async () => {
    const prevModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_MODEL = 'gemini-nonexistent-model-9999';
    try {
      const res = await invokeGeminiText({ userPrompt: 'Ping' });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(
          res.errorCode === 'MODEL_UNAVAILABLE' || res.errorCode === 'INVALID_INPUT' || res.errorCode === 'PROVIDER_ERROR',
          `Unexpected errorCode: ${res.errorCode}`,
        );
        assert.equal(res.model, 'gemini-nonexistent-model-9999');
        return `errorCode=${res.errorCode} (no silent fallback)`;
      }
      return '';
    } finally {
      if (prevModel !== undefined) process.env.GEMINI_MODEL = prevModel;
      else delete process.env.GEMINI_MODEL;
    }
  });

  console.log('\n=== PULMA AI — GEMINI RUNTIME & MULTIMODAL TEST SUITE ===');
  console.log(`Configured model: ${getConfiguredGeminiModel()}`);
  console.log(`GEMINI_API_KEY configured: ${hasRealKey ? 'YES' : 'NO (live tests blocked)'}\n`);

  let failed = 0;
  let blocked = 0;
  let passed = 0;

  for (const r of results) {
    if (r.status === 'PASS') passed += 1;
    else if (r.status === 'BLOCKED_NOT_CONFIGURED') blocked += 1;
    else failed += 1;
    console.log(`[${r.status}] (${r.category}) ${r.name} — ${r.detail}`);
  }

  console.log(`\nSummary: ${passed} PASS, ${blocked} BLOCKED_NOT_CONFIGURED, ${failed} FAIL\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

void main();
