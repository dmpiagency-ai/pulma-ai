import fs from 'node:fs';
import path from 'node:path';
import type { ZodType } from 'zod';

const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

let envLoaded = false;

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

export interface GeminiRuntimeStatus {
  configured: boolean;
  status: 'OPERATIONAL' | 'NOT_CONFIGURED';
  model: string;
  capabilities: {
    textGeneration: boolean;
    imageMultimodalInput: boolean;
    videoMultimodalInput: boolean;
    structuredJsonOutput: boolean;
  };
  statusMessagePtMz: string;
}

export function getGeminiRuntimeStatus(): GeminiRuntimeStatus {
  ensureServerEnvLoaded();
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;

  return {
    configured,
    status: configured ? 'OPERATIONAL' : 'NOT_CONFIGURED',
    model,
    capabilities: {
      textGeneration: true,
      imageMultimodalInput: true,
      videoMultimodalInput: true,
      structuredJsonOutput: true,
    },
    statusMessagePtMz: configured
      ? 'API Gemini configurada no servidor.'
      : 'GEMINI_API_KEY não configurada — análise multimodal de pixéis/vídeo e geração LLM live indisponíveis. O compilador especialista determinístico permanece operacional para texto, metadados e atalhos.',
  };
}

export interface GeminiMediaPart {
  mimeType: string;
  base64Data: string;
  label?: string;
}

export type GeminiStructuredResult<T> =
  | { configured: true; ok: true; data: T; model: string }
  | {
      configured: boolean;
      ok: false;
      errorCode: 'NOT_CONFIGURED' | 'API_ERROR' | 'INVALID_JSON' | 'SCHEMA_MISMATCH' | 'NETWORK_ERROR';
      message: string;
    };

/**
 * Invokes Google Gemini server-side with optional multimodal image/video parts
 * and validates the structured JSON output with Zod.
 * Never fabricates responses when GEMINI_API_KEY is unset.
 */
export async function invokeGeminiStructured<T>(params: {
  systemInstruction?: string;
  userPrompt: string;
  mediaParts?: GeminiMediaPart[];
  schema: ZodType<T>;
  temperature?: number;
}): Promise<GeminiStructuredResult<T>> {
  ensureServerEnvLoaded();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;

  if (!apiKey) {
    return {
      configured: false,
      ok: false,
      errorCode: 'NOT_CONFIGURED',
      message: 'GEMINI_API_KEY não está configurada no ambiente do servidor.',
    };
  }

  try {
    const parts: Array<Record<string, unknown>> = [{ text: params.userPrompt }];
    for (const media of (params.mediaParts ?? []).slice(0, 6)) {
      if (media.label) {
        parts.push({ text: media.label });
      }
      parts.push({
        inlineData: {
          mimeType: media.mimeType,
          data: media.base64Data,
        },
      });
    }

    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: params.temperature ?? 0.25,
      },
    };
    if (params.systemInstruction?.trim()) {
      body.system_instruction = { parts: [{ text: params.systemInstruction }] };
    }

    const resp = await fetch(
      `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );

    if (!resp.ok) {
      return {
        configured: true,
        ok: false,
        errorCode: 'API_ERROR',
        message: `O servidor Gemini devolveu estado HTTP ${resp.status}.`,
      };
    }

    const payload = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        configured: true,
        ok: false,
        errorCode: 'INVALID_JSON',
        message: 'A resposta do Gemini veio vazia.',
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return {
        configured: true,
        ok: false,
        errorCode: 'INVALID_JSON',
        message: 'A resposta do Gemini não era JSON válido.',
      };
    }

    const validated = params.schema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        configured: true,
        ok: false,
        errorCode: 'SCHEMA_MISMATCH',
        message: `Saída Gemini fora do esquema esperado: ${validated.error.issues
          .slice(0, 3)
          .map((i) => i.path.join('.'))
          .join(', ')}`,
      };
    }

    return { configured: true, ok: true, data: validated.data, model };
  } catch {
    return {
      configured: true,
      ok: false,
      errorCode: 'NETWORK_ERROR',
      message: 'Não foi possível comunicar com o endpoint Gemini.',
    };
  }
}

export function extractBase64MediaPart(
  dataUrl: string | undefined,
  label?: string,
): GeminiMediaPart | null {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const match = dataUrl.match(/^data:((?:image|video|audio)\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    base64Data: match[2],
    label,
  };
}
