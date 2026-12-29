import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { z, type ZodType } from 'zod';
import type { VisualReferenceItem } from '../../src/types/pulma';
import {
  resolveStoredMedia,
  type SupportedMediaKind,
} from './mediaUploadStore';

export const GEMINI_DEFAULT_MODEL = 'gemini-helium';
const INLINE_MEDIA_MAX_BYTES = 4 * 1024 * 1024; // 4 MB threshold for inline vs Gemini Files API
const DEFAULT_TIMEOUT_MS = 90_000;
const MULTIMODAL_VIDEO_TIMEOUT_MS = 120_000;
const FILE_PROCESSING_POLL_INTERVAL_MS = 1_500;
const FILE_PROCESSING_MAX_WAIT_MS = 90_000;

export type GeminiErrorCode =
  | 'NOT_CONFIGURED'
  | 'INVALID_API_KEY'
  | 'QUOTA_EXCEEDED'
  | 'MODEL_UNAVAILABLE'
  | 'INVALID_INPUT'
  | 'PROVIDER_ERROR';

export class GeminiRuntimeError extends Error {
  public readonly code: GeminiErrorCode;
  public readonly httpStatus: number;
  public readonly model: string;
  public readonly detail?: string;

  constructor(params: {
    code: GeminiErrorCode;
    message: string;
    httpStatus: number;
    model: string;
    detail?: string;
  }) {
    super(params.message);
    this.name = 'GeminiRuntimeError';
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.model = params.model;
    this.detail = params.detail;
  }
}

export function isGeminiRuntimeError(err: unknown): err is GeminiRuntimeError {
  return err instanceof GeminiRuntimeError;
}

let envLoaded = false;
let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

/**
 * Loads server-side `.env` values once without requiring external packages.
 * Never overrides existing environment variables and never exposes values to clients.
 */
export function ensureServerEnvLoaded(): void {
  if (envLoaded) return;
  envLoaded = true;

  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (!key || process.env[key] !== undefined) continue;
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // Ignore unreadable .env silently; provider stays honestly NOT_CONFIGURED
  }
}

export function getConfiguredGeminiModel(): string {
  ensureServerEnvLoaded();
  return process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
}

export function getGeminiApiKey(): string | null {
  ensureServerEnvLoaded();
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

/**
 * Lazily initializes and caches the official `@google/genai` client.
 * Reads `GEMINI_API_KEY` exclusively from server-side environment secrets.
 */
export function getOrCreateGeminiClient(): { client: GoogleGenAI; model: string } {
  const apiKey = getGeminiApiKey();
  const model = getConfiguredGeminiModel();

  if (!apiKey) {
    throw new GeminiRuntimeError({
      code: 'NOT_CONFIGURED',
      httpStatus: 503,
      model,
      message: 'GEMINI_API_KEY não está configurada nos segredos do servidor.',
    });
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }

  return { client: cachedClient, model };
}

export function resetGeminiClientForTests(): void {
  cachedClient = null;
  cachedApiKey = null;
}

export interface GeminiRuntimeStatus {
  configured: boolean;
  status: 'OPERATIONAL' | 'NOT_CONFIGURED';
  model: string;
  apiLayer: 'interactions_api';
  sdk: '@google/genai';
  capabilities: {
    textGeneration: boolean;
    imageMultimodalInput: boolean;
    audioMultimodalInput: boolean;
    videoMultimodalInput: boolean;
    documentMultimodalInput: boolean;
    filesApiUpload: boolean;
    structuredJsonOutput: boolean;
  };
  statusMessagePtMz: string;
}

export function getGeminiRuntimeStatus(): GeminiRuntimeStatus {
  const configured = Boolean(getGeminiApiKey());
  const model = getConfiguredGeminiModel();

  return {
    configured,
    status: configured ? 'OPERATIONAL' : 'NOT_CONFIGURED',
    model,
    apiLayer: 'interactions_api',
    sdk: '@google/genai',
    capabilities: {
      textGeneration: true,
      imageMultimodalInput: true,
      audioMultimodalInput: true,
      videoMultimodalInput: true,
      documentMultimodalInput: true,
      filesApiUpload: true,
      structuredJsonOutput: true,
    },
    statusMessagePtMz: configured
      ? `API Gemini configurada no servidor via @google/genai (Interactions API · modelo ${model}).`
      : `GEMINI_API_KEY não configurada (modelo alvo: ${model}) — análise multimodal live (imagens/vídeo/áudio) e geração LLM live indisponíveis. O compilador especialista determinístico permanece operacional para texto, metadados e atalhos.`,
  };
}

export interface GeminiMediaPart {
  mediaKind: SupportedMediaKind;
  mimeType: string;
  base64Data?: string;
  filePath?: string;
  fileUri?: string;
  sizeBytes?: number;
  label?: string;
  assetId?: string;
  fileName?: string;
}

export type GeminiTextResult =
  | { configured: true; ok: true; text: string; model: string; interactionId?: string }
  | {
      configured: boolean;
      ok: false;
      errorCode: GeminiErrorCode;
      httpStatus: number;
      model: string;
      message: string;
      detail?: string;
    };

export type GeminiStructuredResult<T> =
  | { configured: true; ok: true; data: T; model: string; interactionId?: string }
  | {
      configured: boolean;
      ok: false;
      errorCode: GeminiErrorCode;
      httpStatus: number;
      model: string;
      message: string;
      detail?: string;
    };

function extractStatusNumber(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as Record<string, unknown>;
  for (const candidate of [e.status, e.statusCode, e.code]) {
    if (typeof candidate === 'number' && candidate >= 100 && candidate <= 599) {
      return candidate;
    }
  }
  if (e.error && typeof e.error === 'object') {
    const nested = e.error as Record<string, unknown>;
    if (typeof nested.code === 'number') return nested.code;
  }
  return undefined;
}

function extractSafeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'Erro desconhecido no fornecedor Gemini.';
  }
}

/**
 * Classifies SDK, HTTP, timeout, and validation errors into the canonical
 * PULMA Gemini error taxonomy without leaking API keys or raw secrets.
 */
export function classifyGeminiError(err: unknown, model: string): GeminiRuntimeError {
  if (err instanceof GeminiRuntimeError) return err;

  const status = extractStatusNumber(err);
  const rawMessage = extractSafeErrorMessage(err);
  // Strip any accidental key query param from error strings
  const safeMsg = rawMessage.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
  const lower = safeMsg.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    /api[_ ]?key[_ ]?invalid|invalid api key|unauthenticated|permission[_ ]?denied|api key not valid/i.test(
      lower,
    )
  ) {
    return new GeminiRuntimeError({
      code: 'INVALID_API_KEY',
      httpStatus: 401,
      model,
      message: 'A chave GEMINI_API_KEY configurada no servidor é inválida ou não tem permissão para este modelo.',
      detail: safeMsg.slice(0, 260),
    });
  }

  if (
    status === 429 ||
    /resource[_ ]?exhausted|quota|rate[_ ]?limit|too many requests/i.test(lower)
  ) {
    return new GeminiRuntimeError({
      code: 'QUOTA_EXCEEDED',
      httpStatus: 429,
      model,
      message: 'Limite de quota ou taxa da API Gemini excedido. Tenta novamente mais tarde ou verifica a facturação.',
      detail: safeMsg.slice(0, 260),
    });
  }

  if (
    status === 404 ||
    /model[_ ]?not[_ ]?found|not[_ ]?found|unsupported model|model.*unavailable|does not exist/i.test(
      lower,
    )
  ) {
    return new GeminiRuntimeError({
      code: 'MODEL_UNAVAILABLE',
      httpStatus: 503,
      model,
      message: `O modelo Gemini configurado ("${model}") não está disponível para esta conta ou endpoint. Nenhum modelo alternativo foi seleccionado silenciosamente.`,
      detail: safeMsg.slice(0, 260),
    });
  }

  if (
    status === 400 ||
    /invalid[_ ]?argument|invalid input|unsupported mime|file too large|payload too large|request payload size exceeds/i.test(
      lower,
    )
  ) {
    return new GeminiRuntimeError({
      code: 'INVALID_INPUT',
      httpStatus: 400,
      model,
      message: 'O pedido ou ficheiro multimédia enviado foi rejeitado pela validação de entrada da API Gemini.',
      detail: safeMsg.slice(0, 260),
    });
  }

  if (
    (err instanceof Error && err.name === 'AbortError') ||
    /timeout|timed out|aborted/i.test(lower)
  ) {
    return new GeminiRuntimeError({
      code: 'PROVIDER_ERROR',
      httpStatus: 504,
      model,
      message: `Tempo limite excedido ao aguardar resposta da API Gemini (${model}).`,
      detail: safeMsg.slice(0, 260),
    });
  }

  return new GeminiRuntimeError({
    code: 'PROVIDER_ERROR',
    httpStatus: status && status >= 500 ? status : 502,
    model,
    message: `Falha ao executar pedido na API Gemini (${model}).`,
    detail: safeMsg.slice(0, 260),
  });
}

function inferMediaKindFromMime(mimeType: string): SupportedMediaKind {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('image/')) return 'image';
  if (lower.startsWith('video/')) return 'video';
  if (lower.startsWith('audio/')) return 'audio';
  return 'document';
}

export function extractBase64MediaPart(
  dataUrl: string | undefined,
  label?: string,
  meta?: { assetId?: string; fileName?: string },
): GeminiMediaPart | null {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const match = dataUrl.match(
    /^data:((?:image|video|audio|application\/pdf|text\/plain|text\/markdown|application\/json)(?:\/[a-zA-Z0-9+.-]+)?);base64,(.+)$/,
  );
  if (!match) return null;
  const mimeType = match[1];
  const base64Data = match[2];
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  return {
    mediaKind: inferMediaKindFromMime(mimeType),
    mimeType,
    base64Data,
    sizeBytes: approxBytes,
    label,
    assetId: meta?.assetId,
    fileName: meta?.fileName,
  };
}

/**
 * Resolves user references into server-ready multimodal parts.
 * Preserves binary content from both inline data URLs (small images) and
 * server-uploaded media tokens (`serverMediaId` for videos, audio, PDFs, large images).
 * Accurately tracks which binary assets could NOT be attached so PULMA never
 * falsely claims visual/audio inspection.
 */
export function collectMediaPartsFromReferences(
  references: VisualReferenceItem[],
): {
  mediaParts: GeminiMediaPart[];
  attachedAssetIds: string[];
  unattachedBinaryAssetNames: string[];
} {
  const mediaParts: GeminiMediaPart[] = [];
  const attachedAssetIds: string[] = [];
  const unattachedBinaryAssetNames: string[] = [];

  for (const ref of references) {
    const modeTag = ref.usageMode === 'style_reference' ? 'STYLE_REFERENCE' : 'SOURCE_MATERIAL';
    const label = `[${modeTag}] ficheiro=${ref.name}${ref.description ? ` | nota=${ref.description}` : ''}`;

    // 1. Prefer server-uploaded binary file when present (avoids bloated JSON payloads)
    if (ref.serverMediaId) {
      const stored = resolveStoredMedia(ref.serverMediaId);
      if (stored) {
        mediaParts.push({
          mediaKind: stored.record.mediaKind,
          mimeType: stored.record.mimeType,
          filePath: stored.filePath,
          sizeBytes: stored.record.sizeBytes,
          label,
          assetId: ref.id,
          fileName: ref.name,
        });
        attachedAssetIds.push(ref.id);
        continue;
      }
    }

    // 2. Fall back to inline base64 data URL (e.g. compressed image references)
    const inlinePart = extractBase64MediaPart(ref.dataUrl, label, {
      assetId: ref.id,
      fileName: ref.name,
    });
    if (inlinePart) {
      mediaParts.push(inlinePart);
      attachedAssetIds.push(ref.id);
      continue;
    }

    // 3. Track unattached binary assets honestly
    const isBinary =
      ref.mediaKind === 'image' ||
      ref.mediaKind === 'video' ||
      ref.mediaKind === 'audio' ||
      ref.mimeType === 'application/pdf' ||
      /\.(png|jpe?g|webp|gif|mp4|mov|webm|mp3|wav|m4a|ogg|pdf)$/i.test(ref.name);
    if (isBinary) {
      unattachedBinaryAssetNames.push(ref.name);
    }
  }

  return { mediaParts, attachedAssetIds, unattachedBinaryAssetNames };
}

async function uploadToGeminiFilesAndWait(
  client: GoogleGenAI,
  filePath: string,
  mimeType: string,
  model: string,
): Promise<{ uri: string; name: string }> {
  const uploaded = await client.files.upload({
    file: filePath,
    config: { mimeType },
  });

  if (!uploaded.name) {
    throw new GeminiRuntimeError({
      code: 'PROVIDER_ERROR',
      httpStatus: 502,
      model,
      message: 'A API Gemini Files não devolveu um identificador de ficheiro válido.',
    });
  }

  let current = uploaded;
  const startedAt = Date.now();
  while (current.state === 'PROCESSING') {
    if (Date.now() - startedAt > FILE_PROCESSING_MAX_WAIT_MS) {
      throw new GeminiRuntimeError({
        code: 'PROVIDER_ERROR',
        httpStatus: 504,
        model,
        message: 'Tempo limite excedido durante o processamento do ficheiro multimédia na API Gemini Files.',
      });
    }
    await new Promise((resolve) => setTimeout(resolve, FILE_PROCESSING_POLL_INTERVAL_MS));
    current = await client.files.get({ name: uploaded.name });
  }

  if (current.state === 'FAILED' || !current.uri) {
    throw new GeminiRuntimeError({
      code: 'PROVIDER_ERROR',
      httpStatus: 502,
      model,
      message: 'O processamento do ficheiro multimédia na API Gemini Files falhou.',
    });
  }

  return { uri: current.uri, name: uploaded.name };
}

type InteractionContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data?: string; uri?: string }
  | { type: 'video'; mime_type: string; data?: string; uri?: string }
  | { type: 'audio'; mime_type: string; data?: string; uri?: string }
  | { type: 'document'; mime_type: string; data?: string; uri?: string };

async function buildInteractionInputBlocks(params: {
  client: GoogleGenAI;
  model: string;
  userPrompt: string;
  mediaParts?: GeminiMediaPart[];
}): Promise<{
  blocks: InteractionContentBlock[];
  uploadedFileNames: string[];
  hasHeavyMedia: boolean;
}> {
  const blocks: InteractionContentBlock[] = [{ type: 'text', text: params.userPrompt }];
  const uploadedFileNames: string[] = [];
  let hasHeavyMedia = false;

  for (const media of (params.mediaParts ?? []).slice(0, 6)) {
    if (media.label) {
      blocks.push({ type: 'text', text: media.label });
    }

    if (media.fileUri) {
      blocks.push({
        type: media.mediaKind,
        mime_type: media.mimeType,
        uri: media.fileUri,
      });
      if (media.mediaKind === 'video' || media.mediaKind === 'audio') hasHeavyMedia = true;
      continue;
    }

    if (media.filePath) {
      const stat = fs.statSync(media.filePath);
      const mustUseFilesApi =
        media.mediaKind === 'video' ||
        media.mediaKind === 'audio' ||
        stat.size > INLINE_MEDIA_MAX_BYTES;

      if (mustUseFilesApi) {
        hasHeavyMedia = true;
        const uploaded = await uploadToGeminiFilesAndWait(
          params.client,
          media.filePath,
          media.mimeType,
          params.model,
        );
        uploadedFileNames.push(uploaded.name);
        blocks.push({
          type: media.mediaKind,
          mime_type: media.mimeType,
          uri: uploaded.uri,
        });
      } else {
        const base64Data = fs.readFileSync(media.filePath).toString('base64');
        blocks.push({
          type: media.mediaKind,
          mime_type: media.mimeType,
          data: base64Data,
        });
      }
      continue;
    }

    if (media.base64Data) {
      const byteSize = media.sizeBytes ?? Math.floor((media.base64Data.length * 3) / 4);
      if (byteSize > INLINE_MEDIA_MAX_BYTES && (media.mediaKind === 'video' || media.mediaKind === 'audio')) {
        throw new GeminiRuntimeError({
          code: 'INVALID_INPUT',
          httpStatus: 400,
          model: params.model,
          message: 'Ficheiros de vídeo ou áudio acima de 4 MB devem ser carregados via /api/media/upload para envio seguro pela Gemini Files API.',
        });
      }
      blocks.push({
        type: media.mediaKind,
        mime_type: media.mimeType,
        data: media.base64Data,
      });
    }
  }

  return { blocks, uploadedFileNames, hasHeavyMedia };
}

function extractTextFromInteraction(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const obj = interaction as {
    output_text?: string;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
    outputs?: Array<{ type?: string; text?: string }>;
  };

  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }

  const chunks: string[] = [];
  if (Array.isArray(obj.steps)) {
    for (const step of obj.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            chunks.push(block.text);
          }
        }
      }
    }
  }
  if (chunks.length === 0 && Array.isArray(obj.outputs)) {
    for (const block of obj.outputs) {
      if (block?.type === 'text' && typeof block.text === 'string') {
        chunks.push(block.text);
      }
    }
  }
  return chunks.join('\n').trim();
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function cleanupUploadedFiles(client: GoogleGenAI, names: string[]): Promise<void> {
  for (const name of names) {
    try {
      await client.files.delete({ name });
    } catch {
      // Best-effort cleanup; ignore non-critical deletion errors
    }
  }
}

/**
 * Executes a plain-text (or multimodal -> text) request via the official
 * `@google/genai` Interactions API (`ai.interactions.create`).
 * Never silently switches models or fabricates responses.
 */
export async function invokeGeminiText(params: {
  systemInstruction?: string;
  userPrompt: string;
  mediaParts?: GeminiMediaPart[];
  timeoutMs?: number;
  maxOutputTokens?: number;
}): Promise<GeminiTextResult> {
  const model = getConfiguredGeminiModel();

  if (!params.userPrompt?.trim()) {
    return {
      configured: Boolean(getGeminiApiKey()),
      ok: false,
      errorCode: 'INVALID_INPUT',
      httpStatus: 400,
      model,
      message: 'O prompt enviado ao runtime Gemini não pode estar vazio.',
    };
  }

  let client: GoogleGenAI;
  try {
    client = getOrCreateGeminiClient().client;
  } catch (err) {
    const classified = classifyGeminiError(err, model);
    return {
      configured: classified.code !== 'NOT_CONFIGURED',
      ok: false,
      errorCode: classified.code,
      httpStatus: classified.httpStatus,
      model,
      message: classified.message,
      detail: classified.detail,
    };
  }

  const uploadedFileNames: string[] = [];
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const built = await buildInteractionInputBlocks({
      client,
      model,
      userPrompt: params.userPrompt,
      mediaParts: params.mediaParts,
    });
    uploadedFileNames.push(...built.uploadedFileNames);

    const effectiveTimeout =
      params.timeoutMs ?? (built.hasHeavyMedia ? MULTIMODAL_VIDEO_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
    timer = setTimeout(() => controller.abort(), effectiveTimeout);

    const interactionInput =
      built.blocks.length === 1 && built.blocks[0].type === 'text'
        ? built.blocks[0].text
        : built.blocks;

    const createParams: Record<string, unknown> = {
      model,
      input: interactionInput,
      store: false,
    };

    if (params.systemInstruction?.trim()) {
      createParams.system_instruction = params.systemInstruction.trim();
    }
    if (params.maxOutputTokens && params.maxOutputTokens > 0) {
      createParams.generation_config = {
        max_output_tokens: params.maxOutputTokens,
      };
    }

    const interaction = await client.interactions.create(
      createParams as unknown as Parameters<typeof client.interactions.create>[0],
      {
        signal: controller.signal,
        timeout: effectiveTimeout,
      },
    );

    const text = extractTextFromInteraction(interaction);
    if (!text) {
      return {
        configured: true,
        ok: false,
        errorCode: 'PROVIDER_ERROR',
        httpStatus: 502,
        model,
        message: `A resposta do modelo Gemini (${model}) veio vazia.`,
      };
    }

    const interactionId =
      interaction && typeof interaction === 'object' && 'id' in interaction
        ? String((interaction as { id?: unknown }).id || '')
        : undefined;

    return {
      configured: true,
      ok: true,
      text,
      model,
      interactionId: interactionId || undefined,
    };
  } catch (err) {
    const classified = classifyGeminiError(err, model);
    return {
      configured: classified.code !== 'NOT_CONFIGURED',
      ok: false,
      errorCode: classified.code,
      httpStatus: classified.httpStatus,
      model,
      message: classified.message,
      detail: classified.detail,
    };
  } finally {
    if (timer) clearTimeout(timer);
    if (uploadedFileNames.length > 0) {
      void cleanupUploadedFiles(client, uploadedFileNames);
    }
  }
}

/**
 * Converts a Zod schema into a clean JSON Schema object accepted by the
 * Gemini Interactions API (`response_format: { type: "text", mime_type: "application/json", schema }`).
 * Strips unsupported meta-keywords (`$schema`, `additionalProperties`, regex/length constraints)
 * and collapses nullable `anyOf: [T, { type: "null" }]` into `{ ...T, nullable: true }`.
 * Returns `undefined` if any object node has empty `properties` (falling back to unconstrained JSON).
 */
function buildGeminiJsonSchemaFromZod(schema: ZodType): Record<string, unknown> | undefined {
  let raw: unknown;
  try {
    raw = z.toJSONSchema(schema, { unrepresentable: 'any' });
  } catch {
    return undefined;
  }

  let hasInvalidEmptyObject = false;

  const sanitizeNode = (node: unknown): Record<string, unknown> | undefined => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return undefined;
    const src = node as Record<string, unknown>;

    if (Array.isArray(src.anyOf)) {
      const branches = src.anyOf.filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'));
      const nonNull = branches.filter((b) => b.type !== 'null');
      const hasNull = branches.some((b) => b.type === 'null');
      if (hasNull && nonNull.length === 1) {
        const sanitized = sanitizeNode(nonNull[0]);
        if (!sanitized) return undefined;
        return { ...sanitized, nullable: true };
      }
      const sanitizedBranches = nonNull.map(sanitizeNode).filter((b): b is Record<string, unknown> => Boolean(b));
      if (sanitizedBranches.length === 1) {
        return hasNull ? { ...sanitizedBranches[0], nullable: true } : sanitizedBranches[0];
      }
      if (sanitizedBranches.length > 1) {
        return { anyOf: sanitizedBranches };
      }
      return undefined;
    }

    const out: Record<string, unknown> = {};
    if (typeof src.type === 'string') {
      out.type = src.type;
    } else if (Array.isArray(src.type)) {
      const types = src.type.filter((t): t is string => typeof t === 'string');
      const nonNullTypes = types.filter((t) => t !== 'null');
      if (nonNullTypes.length === 1) {
        out.type = nonNullTypes[0];
        if (types.includes('null')) out.nullable = true;
      }
    }

    if (typeof src.description === 'string' && src.description.trim()) {
      out.description = src.description.trim();
    }
    if (Array.isArray(src.enum) && src.enum.length > 0) {
      out.enum = src.enum;
    }
    if (typeof src.minimum === 'number') out.minimum = src.minimum;
    if (typeof src.maximum === 'number') out.maximum = src.maximum;
    if (src.nullable === true) out.nullable = true;

    if (out.type === 'object') {
      const propsRaw = src.properties;
      if (!propsRaw || typeof propsRaw !== 'object' || Array.isArray(propsRaw)) {
        hasInvalidEmptyObject = true;
        return undefined;
      }
      const propEntries = Object.entries(propsRaw as Record<string, unknown>);
      if (propEntries.length === 0) {
        hasInvalidEmptyObject = true;
        return undefined;
      }
      const cleanProps: Record<string, unknown> = {};
      for (const [k, v] of propEntries) {
        const cleanVal = sanitizeNode(v);
        if (cleanVal) cleanProps[k] = cleanVal;
      }
      if (Object.keys(cleanProps).length === 0) {
        hasInvalidEmptyObject = true;
        return undefined;
      }
      out.properties = cleanProps;
      if (Array.isArray(src.required)) {
        const validReq = src.required.filter((r): r is string => typeof r === 'string' && r in cleanProps);
        if (validReq.length > 0) out.required = validReq;
      }
    }

    if (out.type === 'array' && src.items) {
      const cleanItems = sanitizeNode(src.items);
      if (cleanItems) out.items = cleanItems;
    }

    return out;
  };

  const result = sanitizeNode(raw);
  if (!result || hasInvalidEmptyObject) return undefined;
  return result;
}

/**
 * Invokes Google Gemini server-side via the Interactions API (`ai.interactions.create`)
 * with optional multimodal image/video/audio/document parts and validates the
 * structured JSON output strictly against the provided Zod schema.
 *
 * Never fabricates responses and never silently switches models on failure.
 */
export async function invokeGeminiStructured<T>(params: {
  systemInstruction?: string;
  userPrompt: string;
  mediaParts?: GeminiMediaPart[];
  schema: ZodType<T>;
  timeoutMs?: number;
  maxOutputTokens?: number;
  thinkingLevel?: 'low' | 'medium' | 'high';
  postProcessJson?: (parsed: Record<string, unknown>) => unknown;
}): Promise<GeminiStructuredResult<T>> {
  const model = getConfiguredGeminiModel();

  if (!params.userPrompt?.trim()) {
    return {
      configured: Boolean(getGeminiApiKey()),
      ok: false,
      errorCode: 'INVALID_INPUT',
      httpStatus: 400,
      model,
      message: 'O prompt estruturado enviado ao runtime Gemini não pode estar vazio.',
    };
  }

  let client: GoogleGenAI;
  try {
    client = getOrCreateGeminiClient().client;
  } catch (err) {
    const classified = classifyGeminiError(err, model);
    return {
      configured: classified.code !== 'NOT_CONFIGURED',
      ok: false,
      errorCode: classified.code,
      httpStatus: classified.httpStatus,
      model,
      message: classified.message,
      detail: classified.detail,
    };
  }

  const uploadedFileNames: string[] = [];
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const built = await buildInteractionInputBlocks({
      client,
      model,
      userPrompt: params.userPrompt,
      mediaParts: params.mediaParts,
    });
    uploadedFileNames.push(...built.uploadedFileNames);

    const effectiveTimeout =
      params.timeoutMs ?? (built.hasHeavyMedia ? MULTIMODAL_VIDEO_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
    timer = setTimeout(() => controller.abort(), effectiveTimeout);

    const interactionInput =
      built.blocks.length === 1 && built.blocks[0].type === 'text'
        ? built.blocks[0].text
        : built.blocks;

    const jsonSchema = buildGeminiJsonSchemaFromZod(params.schema);
    const responseFormat: Record<string, unknown> = {
      type: 'text',
      mime_type: 'application/json',
    };
    if (jsonSchema) {
      responseFormat.schema = jsonSchema;
    }

    const createParams: Record<string, unknown> = {
      model,
      input: interactionInput,
      store: false,
      response_format: responseFormat,
    };

    if (params.systemInstruction?.trim()) {
      createParams.system_instruction = params.systemInstruction.trim();
    }
    const generationConfig: Record<string, unknown> = {
      thinking_level: params.thinkingLevel ?? 'low',
    };
    if (params.maxOutputTokens && params.maxOutputTokens > 0) {
      generationConfig.max_output_tokens = params.maxOutputTokens;
    }
    createParams.generation_config = generationConfig;

    const interaction = await client.interactions.create(
      createParams as unknown as Parameters<typeof client.interactions.create>[0],
      {
        signal: controller.signal,
        timeout: effectiveTimeout,
      },
    );

    const rawText = extractTextFromInteraction(interaction);
    if (!rawText) {
      return {
        configured: true,
        ok: false,
        errorCode: 'PROVIDER_ERROR',
        httpStatus: 502,
        model,
        message: `A resposta estruturada do modelo Gemini (${model}) veio vazia.`,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripJsonCodeFences(rawText));
    } catch {
      return {
        configured: true,
        ok: false,
        errorCode: 'PROVIDER_ERROR',
        httpStatus: 502,
        model,
        message: 'A resposta do Gemini não era JSON válido.',
      };
    }

    const candidate =
      params.postProcessJson && parsedJson && typeof parsedJson === 'object' && !Array.isArray(parsedJson)
        ? params.postProcessJson(parsedJson as Record<string, unknown>)
        : parsedJson;

    const validated = params.schema.safeParse(candidate);
    if (!validated.success) {
      return {
        configured: true,
        ok: false,
        errorCode: 'PROVIDER_ERROR',
        httpStatus: 502,
        model,
        message: `Saída Gemini fora do esquema Zod esperado: ${validated.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.') || 'root'} (${i.message})`)
          .join(', ')}`,
      };
    }

    const interactionId =
      interaction && typeof interaction === 'object' && 'id' in interaction
        ? String((interaction as { id?: unknown }).id || '')
        : undefined;

    return {
      configured: true,
      ok: true,
      data: validated.data,
      model,
      interactionId: interactionId || undefined,
    };
  } catch (err) {
    const classified = classifyGeminiError(err, model);
    return {
      configured: classified.code !== 'NOT_CONFIGURED',
      ok: false,
      errorCode: classified.code,
      httpStatus: classified.httpStatus,
      model,
      message: classified.message,
      detail: classified.detail,
    };
  } finally {
    if (timer) clearTimeout(timer);
    if (uploadedFileNames.length > 0) {
      void cleanupUploadedFiles(client, uploadedFileNames);
    }
  }
}

export function throwIfLiveGeminiFailed(result: {
  configured: boolean;
  ok: false;
  errorCode: GeminiErrorCode;
  httpStatus: number;
  model: string;
  message: string;
  detail?: string;
}): never {
  throw new GeminiRuntimeError({
    code: result.errorCode,
    httpStatus: result.httpStatus,
    model: result.model,
    message: result.message,
    detail: result.detail,
  });
}
