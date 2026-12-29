import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { refineProjectWithAssistant } from './geminiService';
import { getKnowledgeCatalogSummary } from './engine/knowledge/retriever';
import { SPECIALIST_ENGINE_REGISTRY } from './engine/specialistRegistry';
import {
  mapDeliverableToProjectPatch,
  runPulmaVideoDirector,
} from './engine/videoDirector';
import { extractVerifiedAssetProfile } from './engine/assetIntelligence';
import { runPulmaExecutionPipeline } from './engine/executionPipeline';
import { getVreSkillRuntimeStatus } from './engine/knowledge/vreSkillLoader';
import { getAllInstalledSkillsStatus } from './engine/knowledge/skillRegistryLoader';
import {
  getGeminiRuntimeStatus,
  isGeminiRuntimeError,
} from './engine/geminiRuntime';
import {
  deleteStoredMedia,
  MAX_UPLOAD_BYTES,
  normalizeAndValidateMediaType,
  saveUploadedMediaBuffer,
  validateMediaSize,
} from './engine/mediaUploadStore';
import { runVisualReverseEngineering } from './engine/visualReverseEngineer';
import { resolveVreRoutingDecision } from './engine/vreRouter';
import { runCreativeShortcutEngine } from './engine/creativeShortcutEngine';
import {
  ALL_SHORTCUTS,
  SHORTCUT_COMBINATION_PRESETS,
  SHORTCUT_PACK_CATEGORIES,
} from '../src/data/shortcutPacks/presetsAndIndex';
import {
  CREATIVE_INTENSITY_DESCRIPTIONS_PT,
  CREATIVE_INTENSITY_LABELS_PT,
} from '../src/schemas/shortcutPackSchema';
import {
  listModelAdapters,
  updateModelAdapterTemplate,
} from './engine/adapters/modelAdapterRegistry';
import { BENCHMARK_SCENARIOS } from './benchmark/scenarios';
import { runBenchmarkSuite } from './benchmark/runner';
import type { PulmaHistoryEntry, PulmaProject } from '../src/types/pulma';

function getStoragePaths() {
  const dataDir = process.env.PULMA_DATA_DIR?.trim()
    ? path.resolve(process.env.PULMA_DATA_DIR.trim())
    : path.resolve(process.cwd(), 'server', 'data');
  return {
    dataDir,
    projectsFile: path.join(dataDir, 'projects.json'),
    historyFile: path.join(dataDir, 'history.json'),
    benchmarkFeedbackFile: path.join(dataDir, 'benchmark-feedback.json'),
  };
}

function sendRouteError(res: Response, err: unknown, fallbackMessage: string): void {
  if (isGeminiRuntimeError(err)) {
    res.status(err.httpStatus).json({
      error: err.message,
      errorCode: err.code,
      model: err.model,
    });
    return;
  }
  res.status(500).json({ error: fallbackMessage });
}

function ensureStorage(): void {
  const { dataDir, projectsFile, historyFile } = getStoragePaths();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(projectsFile)) {
    fs.writeFileSync(projectsFile, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(historyFile)) {
    fs.writeFileSync(historyFile, JSON.stringify([], null, 2), 'utf8');
  }
}

function readProjects(): PulmaProject[] {
  ensureStorage();
  const { projectsFile } = getStoragePaths();
  try {
    const raw = fs.readFileSync(projectsFile, 'utf8');
    const parsed = JSON.parse(raw) as PulmaProject[];
    if (!Array.isArray(parsed)) return [];
    // Never expose legacy seeded fake demo projects as user records
    const realOnly = parsed.filter((p) => p && !p.isDemo);
    if (realOnly.length !== parsed.length) {
      fs.writeFileSync(projectsFile, JSON.stringify(realOnly, null, 2), 'utf8');
    }
    return realOnly;
  } catch {
    return [];
  }
}

function writeProjects(projects: PulmaProject[]): void {
  ensureStorage();
  const { projectsFile } = getStoragePaths();
  const realOnly = projects.filter((p) => p && !p.isDemo);
  fs.writeFileSync(projectsFile, JSON.stringify(realOnly, null, 2), 'utf8');
}

function readHistory(): PulmaHistoryEntry[] {
  ensureStorage();
  const { historyFile } = getStoragePaths();
  try {
    const raw = fs.readFileSync(historyFile, 'utf8');
    const parsed = JSON.parse(raw) as PulmaHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(entries: PulmaHistoryEntry[]): void {
  ensureStorage();
  const { historyFile } = getStoragePaths();
  fs.writeFileSync(historyFile, JSON.stringify(entries.slice(0, 200), null, 2), 'utf8');
}

function buildCapabilityMatrix() {
  const gemini = getGeminiRuntimeStatus();
  const payConfigured = Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim());
  return [
    {
      id: 'cap-shortcuts',
      labelPtMz: `Biblioteca de ${ALL_SHORTCUTS.length} Atalhos Criativos & cópia de templates`,
      status: 'OPERATIONAL' as const,
      notePtMz: 'Funcional sem chave externa; templates prontos para copiar e aplicar no Criar.',
    },
    {
      id: 'cap-deterministic-orchestrator',
      labelPtMz: 'Orquestrador especialista determinístico (Anúncios, VRE, Animação ANIMATE.md)',
      status: 'OPERATIONAL' as const,
      notePtMz: 'Compila prompts estruturados a partir do texto, metadados e regras das skills instaladas.',
    },
    {
      id: 'cap-model-adapters',
      labelPtMz: `Registo de ${listModelAdapters().length} destinos externos activos`,
      status: 'OPERATIONAL' as const,
      notePtMz: 'Adaptação para Gemini — Nano Banana, ChatGPT Images e Google Flow — Veo.',
    },
    {
      id: 'cap-persistence',
      labelPtMz: 'Persistência local de projectos e histórico real',
      status: 'OPERATIONAL' as const,
      notePtMz: 'Armazenado em ficheiros JSON do servidor (`projects.json` e `history.json`), sem dados falsos.',
    },
    {
      id: 'cap-gemini-multimodal',
      labelPtMz: 'Análise multimodal de pixéis/vídeo/áudio e geração LLM live (Gemini)',
      status: gemini.configured ? ('OPERATIONAL' as const) : ('NOT_CONFIGURED' as const),
      notePtMz: gemini.statusMessagePtMz,
    },
    {
      id: 'cap-payments',
      labelPtMz: 'Cobrança e desbloqueio verificado (M-Pesa / Cartão)',
      status: payConfigured ? ('OPERATIONAL' as const) : ('NOT_CONFIGURED' as const),
      notePtMz: payConfigured
        ? 'Segredo de gateway detectado no servidor.'
        : 'PAYMENT_GATEWAY_SECRET não configurada — nenhuma cobrança ou bloqueio artificial activo.',
    },
    {
      id: 'cap-cloud-auth',
      labelPtMz: 'Autenticação multi-utilizador e base de dados na cloud',
      status: 'NOT_IMPLEMENTED' as const,
      notePtMz: 'A versão actual destina-se a estúdio local / instância dedicada com persistência em disco.',
    },
    {
      id: 'cap-direct-media-gen',
      labelPtMz: 'Geração directa de imagem ou vídeo dentro da PULMA',
      status: 'NOT_IMPLEMENTED' as const,
      notePtMz: 'Por desenho, a PULMA gera direcção criativa e prompts para ferramentas externas.',
    },
  ];
}

export function createPulmaApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  const mediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: 1,
    },
  });

  app.post('/api/media/upload', (req: Request, res: Response) => {
    mediaUpload.single('file')(req, res, (uploadErr: unknown) => {
      if (uploadErr) {
        const isMulterLimit =
          uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE';
        res.status(isMulterLimit ? 413 : 400).json({
          error: isMulterLimit
            ? 'Ficheiro demasiado grande. O limite máximo absoluto é 50 MB.'
            : 'Não foi possível processar o carregamento multipart do ficheiro.',
          errorCode: 'INVALID_INPUT',
        });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({
          error: 'Nenhum ficheiro recebido no campo "file".',
          errorCode: 'INVALID_INPUT',
        });
        return;
      }

      const typeCheck = normalizeAndValidateMediaType(file.mimetype, file.originalname);
      if (!typeCheck.valid) {
        res.status(400).json({
          error: typeCheck.reason,
          errorCode: 'INVALID_INPUT',
        });
        return;
      }

      const sizeCheck = validateMediaSize(typeCheck.mediaKind, file.size);
      if (!sizeCheck.valid) {
        res.status(413).json({
          error: sizeCheck.reason,
          errorCode: 'INVALID_INPUT',
        });
        return;
      }

      try {
        const stored = saveUploadedMediaBuffer({
          buffer: file.buffer,
          originalName: file.originalname,
          mimeType: typeCheck.mimeType,
          mediaKind: typeCheck.mediaKind,
          ext: typeCheck.ext,
        });
        res.status(201).json({
          mediaId: stored.mediaId,
          originalName: stored.originalName,
          mimeType: stored.mimeType,
          mediaKind: stored.mediaKind,
          sizeBytes: stored.sizeBytes,
        });
      } catch {
        res.status(500).json({
          error: 'Erro interno ao guardar temporariamente o ficheiro multimédia no servidor.',
        });
      }
    });
  });

  // JSON base64 fallback upload endpoint for reverse proxies / mobile browsers where multipart may fail
  app.post('/api/media/upload-base64', (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      fileName?: string;
      mimeType?: string;
      dataUrl?: string;
      base64Data?: string;
    };

    let rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
    let base64Str = typeof body.base64Data === 'string' ? body.base64Data : '';

    if (!base64Str && typeof body.dataUrl === 'string') {
      const match = body.dataUrl.match(/^data:([^;,]+);base64,(.+)$/);
      if (match) {
        rawMime = rawMime || match[1];
        base64Str = match[2];
      }
    }

    if (!base64Str) {
      res.status(400).json({
        error: 'Nenhum conteúdo multimédia válido recebido.',
        errorCode: 'INVALID_INPUT',
      });
      return;
    }

    const originalName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? body.fileName.trim()
        : 'material-carregado';

    const typeCheck = normalizeAndValidateMediaType(rawMime, originalName);
    if (!typeCheck.valid) {
      res.status(400).json({
        error: typeCheck.reason,
        errorCode: 'INVALID_INPUT',
      });
      return;
    }

    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Str, 'base64');
    } catch {
      res.status(400).json({
        error: 'Conteúdo base64 inválido.',
        errorCode: 'INVALID_INPUT',
      });
      return;
    }

    const sizeCheck = validateMediaSize(typeCheck.mediaKind, buffer.length);
    if (!sizeCheck.valid) {
      res.status(413).json({
        error: sizeCheck.reason,
        errorCode: 'INVALID_INPUT',
      });
      return;
    }

    try {
      const stored = saveUploadedMediaBuffer({
        buffer,
        originalName,
        mimeType: typeCheck.mimeType,
        mediaKind: typeCheck.mediaKind,
        ext: typeCheck.ext,
      });
      res.status(201).json({
        mediaId: stored.mediaId,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        mediaKind: stored.mediaKind,
        sizeBytes: stored.sizeBytes,
      });
    } catch {
      res.status(500).json({
        error: 'Erro interno ao guardar temporariamente o ficheiro multimédia no servidor.',
      });
    }
  });

  app.delete('/api/media/:mediaId', (req: Request, res: Response) => {
    const mediaId = String(req.params.mediaId || '');
    const deleted = deleteStoredMedia(mediaId);
    res.json({ ok: true, deleted });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const projects = readProjects();
    const history = readHistory();
    const gemini = getGeminiRuntimeStatus();
    res.json({
      ok: true,
      persistence: 'server_json',
      geminiConfigured: gemini.configured,
      paymentGatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim()),
      currency: 'MZN',
      projectCount: projects.length,
      historyCount: history.length,
      gemini,
      skills: getAllInstalledSkillsStatus(),
      capabilityMatrix: buildCapabilityMatrix(),
      adaptersCount: listModelAdapters().length,
      vreSkillRuntime: getVreSkillRuntimeStatus(),
    });
  });

  app.get('/api/system/status', (_req: Request, res: Response) => {
    const gemini = getGeminiRuntimeStatus();
    res.json({
      gemini,
      paymentGateway: {
        configured: Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim()),
        status: process.env.PAYMENT_GATEWAY_SECRET?.trim() ? 'OPERATIONAL' : 'NOT_CONFIGURED',
      },
      skills: getAllInstalledSkillsStatus(),
      adaptersCount: listModelAdapters().length,
      capabilityMatrix: buildCapabilityMatrix(),
    });
  });

  app.get('/api/projects', (_req: Request, res: Response) => {
    res.json({ projects: readProjects() });
  });

  app.post('/api/projects', (req: Request, res: Response) => {
    const project = req.body as PulmaProject;
    if (!project || !project.id || !project.name) {
      res.status(400).json({ error: 'Dados de projecto inválidos.' });
      return;
    }
    const cleanProject: PulmaProject = {
      ...project,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    const projects = readProjects();
    const idx = projects.findIndex((p) => p.id === cleanProject.id);
    if (idx >= 0) {
      projects[idx] = cleanProject;
    } else {
      projects.unshift(cleanProject);
    }
    writeProjects(projects);
    res.status(201).json({ project: cleanProject });
  });

  app.put('/api/projects/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const incoming = req.body as PulmaProject;
    const projects = readProjects();
    const idx = projects.findIndex((p) => p.id === id);
    const updated: PulmaProject = {
      ...incoming,
      id,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      projects[idx] = updated;
    } else {
      projects.unshift(updated);
    }
    writeProjects(projects);
    res.json({ project: updated });
  });

  app.delete('/api/projects/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const projects = readProjects().filter((p) => p.id !== id);
    writeProjects(projects);
    res.json({ ok: true, id });
  });

  app.get('/api/history', (_req: Request, res: Response) => {
    res.json({ history: readHistory() });
  });

  app.post('/api/history', (req: Request, res: Response) => {
    const body = req.body as Partial<PulmaHistoryEntry>;
    if (!body?.actionType || !body?.title) {
      res.status(400).json({ error: 'Registo de histórico inválido.' });
      return;
    }
    const entry: PulmaHistoryEntry = {
      id: body.id || `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: body.timestamp || new Date().toISOString(),
      actionType: body.actionType,
      title: String(body.title).slice(0, 140),
      capabilityUsed: body.capabilityUsed || 'commercial-ad-design',
      targetAdapterName: String(body.targetAdapterName || 'Nano Banana'),
      executionMode: body.executionMode || 'deterministic_specialist_compiler',
      projectId: body.projectId,
      promptPreview: body.promptPreview ? String(body.promptPreview).slice(0, 260) : undefined,
      fullPromptText: body.fullPromptText ? String(body.fullPromptText).slice(0, 16000) : undefined,
    };
    const next = [entry, ...readHistory().filter((h) => h.id !== entry.id)];
    writeHistory(next);
    res.status(201).json({ entry });
  });

  app.delete('/api/history', (_req: Request, res: Response) => {
    writeHistory([]);
    res.json({ ok: true });
  });

  app.get('/api/specialist/knowledge', (_req: Request, res: Response) => {
    res.json({
      registry: SPECIALIST_ENGINE_REGISTRY,
      domains: getKnowledgeCatalogSummary(),
      skills: getAllInstalledSkillsStatus(),
      gemini: getGeminiRuntimeStatus(),
      vreSkillRuntime: getVreSkillRuntimeStatus(),
    });
  });

  app.get('/api/shortcuts', (_req: Request, res: Response) => {
    res.json({
      categories: SHORTCUT_PACK_CATEGORIES,
      shortcuts: ALL_SHORTCUTS,
      presets: SHORTCUT_COMBINATION_PRESETS,
      intensities: (['subtle', 'bold', 'surreal', 'cinematic'] as const).map((id) => ({
        id,
        label: CREATIVE_INTENSITY_LABELS_PT[id],
        description: CREATIVE_INTENSITY_DESCRIPTIONS_PT[id],
      })),
    });
  });

  app.post('/api/shortcuts/compile', async (req: Request, res: Response) => {
    try {
      const result = await runCreativeShortcutEngine(req.body ?? {});
      if (!result.valid || !result.deliverable) {
        res.status(422).json({
          error: 'Saída estruturada inválida face ao ShortcutEngineDeliverableSchema.',
          validationErrors: result.validationErrors,
        });
        return;
      }
      res.json({ deliverable: result.deliverable });
    } catch (err) {
      sendRouteError(res, err, 'Erro interno no motor de atalhos criativos PULMA.');
    }
  });

  app.post('/api/specialist/visual-reverse-engineering', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const references = Array.isArray(body.references) ? body.references : [];
      const instruction = String(body.instruction || body.idea || '');
      const routing = resolveVreRoutingDecision({
        specialistId: 'visual-reverse-engineering',
        idea: instruction,
        references,
        platformId: body.targetAdapterId || body.platformId,
        explicitVreMode: body.mode,
        explicitOutputStrategy: body.outputStrategy,
      });

      const resolvedMode = routing.mode || (references.length > 0 ? 'RECREATE' : 'PROMPT_ONLY');
      const result = await runVisualReverseEngineering({
        projectId: body.projectId,
        projectName: body.projectName,
        instruction,
        mode: resolvedMode,
        outputStrategy: body.outputStrategy || routing.outputStrategy,
        generationSubMode: routing.generationSubMode,
        targetAdapterId: body.targetAdapterId || body.platformId || 'nano-banana',
        format: body.format || '4:5',
        references,
        useLiveApi: body.useLiveApi,
      });

      if (!result.valid || !result.deliverable) {
        res.status(422).json({
          error: 'Saída estruturada inválida face ao VreDeliverableSchema.',
          validationErrors: result.validationErrors,
        });
        return;
      }

      res.json({
        routing,
        deliverable: result.deliverable,
      });
    } catch (err) {
      sendRouteError(res, err, 'Erro interno no motor Engenharia Reversa Visual.');
    }
  });

  app.get('/api/adapters', (_req: Request, res: Response) => {
    res.json({ adapters: listModelAdapters() });
  });

  app.put('/api/adapters/:id', (req: Request, res: Response) => {
    const adapterId = String(req.params.id);
    const updated = updateModelAdapterTemplate(adapterId, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Adaptador de modelo não encontrado.' });
      return;
    }
    res.json({ adapter: updated });
  });

  app.post('/api/assets/extract', async (req: Request, res: Response) => {
    try {
      const { idea, references, referenceUrl, confirmedOverrides, useLiveApi } = req.body ?? {};
      const assetProfile = await extractVerifiedAssetProfile({
        idea: String(idea || ''),
        references: Array.isArray(references) ? references : [],
        referenceUrl: referenceUrl ? String(referenceUrl) : undefined,
        confirmedOverrides,
        useLiveApi,
      });
      res.json({ assetProfile });
    } catch (err) {
      sendRouteError(res, err, 'Não foi possível analisar os materiais carregados.');
    }
  });

  app.post('/api/pipeline/execute', async (req: Request, res: Response) => {
    try {
      const result = await runPulmaExecutionPipeline(req.body);
      if (!result.valid || !result.deliverable) {
        res.status(422).json({
          error: 'Saída estruturada inválida face ao PulmaPipelineDeliverableSchema.',
          validationErrors: result.validationErrors,
        });
        return;
      }
      res.json({
        deliverable: result.deliverable,
        projectPatch: result.projectPatch,
        gemini: getGeminiRuntimeStatus(),
      });
    } catch (err) {
      sendRouteError(res, err, 'Erro interno no pipeline de execução PULMA.');
    }
  });

  app.post('/api/specialist/video-director', async (req: Request, res: Response) => {
    try {
      const result = await runPulmaVideoDirector(req.body);
      if (!result.valid || !result.deliverable) {
        res.status(422).json({
          error: 'Saída estruturada inválida face ao VideoDirectorDeliverableSchema.',
          validationErrors: result.validationErrors,
        });
        return;
      }
      res.json({
        deliverable: result.deliverable,
        projectPatch: mapDeliverableToProjectPatch(result.deliverable),
      });
    } catch (err) {
      sendRouteError(res, err, 'Erro interno no motor PULMA VIDEO DIRECTOR.');
    }
  });

  app.get('/api/dev/benchmark/scenarios', (_req: Request, res: Response) => {
    ensureStorage();
    const { benchmarkFeedbackFile } = getStoragePaths();
    let feedback: Record<string, unknown> = {};
    if (fs.existsSync(benchmarkFeedbackFile)) {
      try {
        feedback = JSON.parse(fs.readFileSync(benchmarkFeedbackFile, 'utf8'));
      } catch {
        feedback = {};
      }
    }
    res.json({
      scenarios: BENCHMARK_SCENARIOS,
      feedback,
    });
  });

  app.post('/api/dev/benchmark/run', async (req: Request, res: Response) => {
    try {
      const { scenarioId, includeDeliverables } = (req.body ?? {}) as {
        scenarioId?: string;
        includeDeliverables?: boolean;
      };
      const summary = await runBenchmarkSuite({
        scenarioId,
        includeDeliverables: includeDeliverables ?? Boolean(scenarioId),
      });
      res.json(summary);
    } catch {
      res.status(500).json({ error: 'Falha ao executar benchmark de validação.' });
    }
  });

  app.post('/api/dev/benchmark/feedback', (req: Request, res: Response) => {
    ensureStorage();
    const { benchmarkFeedbackFile } = getStoragePaths();
    const { scenarioId, reviewer, verdict, rating, notes } = req.body as {
      scenarioId?: string;
      reviewer?: string;
      verdict?: 'aprovado' | 'requer_ajuste' | 'reprovado';
      rating?: number;
      notes?: string;
    };
    if (!scenarioId || !verdict) {
      res.status(400).json({ error: 'scenarioId e verdict são obrigatórios.' });
      return;
    }
    let current: Record<string, unknown> = {};
    if (fs.existsSync(benchmarkFeedbackFile)) {
      try {
        current = JSON.parse(fs.readFileSync(benchmarkFeedbackFile, 'utf8'));
      } catch {
        current = {};
      }
    }
    const entry = {
      scenarioId,
      reviewer: reviewer?.trim() || 'Revisor interno',
      verdict,
      rating: Math.max(1, Math.min(5, Number(rating ?? 3))),
      notes: notes?.trim() || '',
      updatedAt: new Date().toISOString(),
    };
    current[scenarioId] = entry;
    fs.writeFileSync(benchmarkFeedbackFile, JSON.stringify(current, null, 2), 'utf8');
    res.json({ ok: true, entry });
  });

  app.post('/api/assistant/refine', async (req: Request, res: Response) => {
    try {
      const result = await refineProjectWithAssistant(req.body);
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 'Não foi possível processar o ajuste do assistente.');
    }
  });

  app.post('/api/payments/create-checkout', (req: Request, res: Response) => {
    const { packageId, projectId } = req.body as { packageId?: string; projectId?: string };
    const configured = Boolean(process.env.PAYMENT_GATEWAY_SECRET?.trim());
    if (!configured) {
      res.json({
        verified: false,
        status: 'gateway_unconfigured',
        packageId,
        projectId,
        currency: 'MZN',
        message:
          'Gateway de pagamento não configurado neste servidor. Nenhuma cobrança foi efectuada e nenhum desbloqueio simulado foi emitido.',
      });
      return;
    }
    res.json({
      verified: false,
      status: 'pending_gateway_redirect',
      packageId,
      projectId,
      currency: 'MZN',
      message: 'Aguardando confirmação verificada do gateway de pagamento.',
    });
  });

  return app;
}
