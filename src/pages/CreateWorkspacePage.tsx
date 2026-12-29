import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Paperclip,
  ClipboardPaste,
  Mic,
  MicOff,
  X,
  Sparkles,
  Loader2,
  Image as ImageIcon,
  Film,
  Volume2,
  FileText,
  ArrowRight,
  ChevronDown,
  Wand2,
  Palette,
  Compass,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  analyzeImageFileClient,
  dataUrlToFile,
  fileToCompressedDataUrl,
  fileToDataUrl,
  videoFileToThumbnailDataUrl,
} from '../utils/colorAnalysis';
import { resolveShortcutCommand } from '../data/shortcutPacks/presetsAndIndex';
import { type CreativeIntensity } from '../schemas/shortcutPackSchema';
import { UnifiedResultPanel } from '../components/workspace/UnifiedResultPanel';
import { StudioImage } from '../components/ui/StudioImage';
import { AspectRatioPicker } from '../components/ui/AspectRatioPicker';
import {
  CarouselRail,
  CreationPulseStage,
  EASE_SETTLE,
  SPRING_SNAPPY,
} from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';
import type {
  AspectRatioOption,
  PulmaProject,
  VisualReferenceItem,
} from '../types/pulma';

function isSyntheticAssetName(fileName: string): boolean {
  const stem = fileName.replace(/\.[a-z0-9]+$/i, '').trim();
  if (!stem) return true;
  if (
    /^(?:imagem[-_ ]?colada|video[-_ ]?colado|material[-_ ]?carregado|image|photo|foto|video|blob|capture|screenshot|captura|whatsapp[-_ ]?image|img|dsc|pxl|mvimg|dcim|bk\d+)[-_ \d]*[a-f0-9]*$/i.test(
      stem,
    )
  ) {
    return true;
  }
  return /^[a-z]{1,3}\d{4,}(?:[_-][a-z0-9]+)?$/i.test(stem) || /^[\d_-]+$/.test(stem);
}

function extensionFromMime(mime: string): string {
  const m = mime.toLowerCase().split(';')[0].trim();
  if (m === 'image/png') return '.png';
  if (m === 'image/webp') return '.webp';
  if (m === 'image/gif') return '.gif';
  if (m === 'image/avif') return '.avif';
  if (m === 'image/heic' || m === 'image/heif') return '.heic';
  if (m === 'image/jpeg' || m === 'image/jpg' || m === 'image/pjpeg') return '.jpg';
  if (m === 'video/mp4' || m === 'video/x-m4v') return '.mp4';
  if (m === 'video/quicktime') return '.mov';
  if (m === 'video/webm') return '.webm';
  if (m === 'video/3gpp') return '.3gp';
  if (m === 'video/x-matroska') return '.mkv';
  return '';
}

function normalizePastedFile(rawFile: File, index: number): File {
  const mime = (rawFile.type || '').toLowerCase();
  const isGenericName =
    !rawFile.name ||
    /^image\.(png|jpe?g|webp|gif)$/i.test(rawFile.name) ||
    /^video\.(mp4|mov|webm)$/i.test(rawFile.name) ||
    /^blob$/i.test(rawFile.name);
  if (!isGenericName) return rawFile;

  const stamp = new Date()
    .toTimeString()
    .slice(0, 8)
    .replace(/:/g, '');
  const prefix = mime.startsWith('video/') ? 'video-colado' : 'imagem-colada';
  const ext = extensionFromMime(mime) || (mime.startsWith('video/') ? '.mp4' : '.png');
  const suffix = index > 0 ? `-${index + 1}` : '';
  return new File([rawFile], `${prefix}-${stamp}${suffix}${ext}`, {
    type: rawFile.type || (mime.startsWith('video/') ? 'video/mp4' : 'image/png'),
  });
}

function extractMediaFilesFromDataTransfer(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  const collected: File[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (f: File | null | undefined) => {
    if (!f || f.size <= 0) return;
    const key = `${f.name}|${f.size}|${f.type}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    collected.push(normalizePastedFile(f, collected.length));
  };

  if (dt.items && dt.items.length > 0) {
    for (const item of Array.from(dt.items)) {
      if (item.kind === 'file') {
        pushUnique(item.getAsFile());
      }
    }
  }

  if (dt.files && dt.files.length > 0) {
    for (const file of Array.from(dt.files)) {
      pushUnique(file);
    }
  }

  // Fallback for mobile/web browsers that copy inline data:image or data:video inside text/html
  if (collected.length === 0) {
    const html = dt.getData('text/html') || '';
    const dataUriMatch = html.match(/src=["'](data:(?:image|video)\/[^"']+)["']/i);
    if (dataUriMatch?.[1]) {
      const mimeMatch = dataUriMatch[1].match(/^data:([^;,]+);base64,/i);
      const mime = mimeMatch?.[1] || 'image/png';
      const ext = extensionFromMime(mime) || '.png';
      const converted = dataUrlToFile(
        dataUriMatch[1],
        `${mime.startsWith('video/') ? 'video-colado' : 'imagem-colada'}${ext}`,
      );
      pushUnique(converted);
    }
  }

  return collected;
}

export function CreateWorkspacePage() {
  const [searchParams] = useSearchParams();
  const { platforms, health, defaultFormat, upsertProject, recordHistoryEvent, notify } = usePulma();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultSectionRef = useRef<HTMLDivElement | null>(null);

  const [idea, setIdea] = useState(searchParams.get('ideia') || searchParams.get('intencao') || '');
  const [references, setReferences] = useState<VisualReferenceItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [selectedShortcuts, setSelectedShortcuts] = useState<string[]>(() => {
    const raw = searchParams.get('atalhos') || '';
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => resolveShortcutCommand(s)?.command)
      .filter((c): c is string => Boolean(c));
  });
  const [creativeIntensity, setCreativeIntensity] = useState<CreativeIntensity>(() => {
    const raw = searchParams.get('intensidade') || '';
    if (raw === 'subtle' || raw === 'bold' || raw === 'surreal' || raw === 'cinematic') return raw;
    return 'bold';
  });
  const [shortcutDrawerOpen, setShortcutDrawerOpen] = useState(false);

  const [platformId, setPlatformId] = useState<string>('auto');
  const [format, setFormat] = useState<AspectRatioOption>(defaultFormat);

  const [compiling, setCompiling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<PulmaProject | null>(null);

  const voice = useSpeechRecognition((transcript) => {
    setIdea((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  const canCompile = idea.trim().length >= 3 || references.length > 0 || selectedShortcuts.length > 0;

  const toggleShortcut = (cmd: string) => {
    triggerHaptic('light');
    setSelectedShortcuts((prev) => {
      if (prev.includes(cmd)) return prev.filter((c) => c !== cmd);
      const def = resolveShortcutCommand(cmd);
      if (prev.length === 0 && def) {
        setCreativeIntensity(def.creativeIntensity.default);
      }
      return [...prev, cmd];
    });
  };

  const uploadBinaryMediaToServer = useCallback(
    async (
      file: File,
      options?: { precomputedDataUrl?: string; allowInlineFallback?: boolean },
    ): Promise<{
      mediaId?: string;
      mimeType: string;
      mediaKind: 'image' | 'video' | 'audio' | 'document';
      sizeBytes: number;
    }> => {
      const inferKind = (): 'image' | 'video' | 'audio' | 'document' => {
        const m = (file.type || '').toLowerCase();
        if (m.startsWith('image/') || /\.(png|jpe?g|jfif|webp|gif|avif|heic|heif|bmp)$/i.test(file.name)) {
          return 'image';
        }
        if (m.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp|mkv|mpe?g)$/i.test(file.name)) {
          return 'video';
        }
        if (m.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(file.name)) {
          return 'audio';
        }
        return 'document';
      };

      const inferredKind = inferKind();
      let lastServerError = '';

      // 1. Primary path: multipart FormData upload (for images > 2.5 MB or quirky mobile MIME, send normalized compressed blob)
      let fileToSend = file;
      if (
        inferredKind === 'image' &&
        options?.precomputedDataUrl &&
        (file.size > 2.5 * 1024 * 1024 ||
          !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes((file.type || '').toLowerCase()))
      ) {
        const normalized = dataUrlToFile(
          options.precomputedDataUrl,
          file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg',
        );
        if (normalized && normalized.size > 0) {
          fileToSend = normalized;
        }
      }

      try {
        const formData = new FormData();
        formData.append('file', fileToSend, fileToSend.name);
        const resp = await fetch('/api/media/upload', {
          method: 'POST',
          body: formData,
        });
        const payload = await resp.json().catch(() => null);
        if (resp.ok && payload?.mediaId) {
          return {
            mediaId: String(payload.mediaId),
            mimeType: String(payload.mimeType || fileToSend.type || 'application/octet-stream'),
            mediaKind: payload.mediaKind as 'image' | 'video' | 'audio' | 'document',
            sizeBytes: Number(payload.sizeBytes || fileToSend.size),
          };
        }
        if (payload?.error) {
          lastServerError = String(payload.error);
        }
      } catch {
        // Fall through to JSON base64 upload fallback
      }

      // 2. Fallback path: JSON base64 upload (reliable behind reverse proxies that restrict multipart/form-data)
      if (options?.precomputedDataUrl || fileToSend.size <= 10 * 1024 * 1024) {
        try {
          const dataUrlForUpload = options?.precomputedDataUrl || (await fileToDataUrl(fileToSend));
          const b64Resp = await fetch('/api/media/upload-base64', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: fileToSend.name,
              mimeType: fileToSend.type,
              dataUrl: dataUrlForUpload,
            }),
          });
          const b64Payload = await b64Resp.json().catch(() => null);
          if (b64Resp.ok && b64Payload?.mediaId) {
            return {
              mediaId: String(b64Payload.mediaId),
              mimeType: String(b64Payload.mimeType || fileToSend.type || 'application/octet-stream'),
              mediaKind: b64Payload.mediaKind as 'image' | 'video' | 'audio' | 'document',
              sizeBytes: Number(b64Payload.sizeBytes || fileToSend.size),
            };
          }
          if (b64Payload?.error) {
            lastServerError = String(b64Payload.error);
          }
        } catch {
          // Fall through to inline fallback for images
        }
      }

      // 3. Final graceful fallback for images: keep inline compressed base64 dataUrl (natively supported by pipeline & Gemini runtime)
      if (options?.allowInlineFallback && inferredKind === 'image' && options.precomputedDataUrl) {
        const mimeMatch = options.precomputedDataUrl.match(/^data:([^;,]+);base64,/i);
        return {
          mediaId: undefined,
          mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
          mediaKind: 'image',
          sizeBytes: fileToSend.size,
        };
      }

      throw new Error(
        lastServerError || `Não foi possível carregar "${file.name}". Tenta novamente ou reduz o tamanho do ficheiro.`,
      );
    },
    [],
  );

  const handleFilesSelected = useCallback(
    async (files: FileList | File[] | null, source: 'picker' | 'paste' | 'drop' = 'picker') => {
      const fileArray = files ? Array.from(files) : [];
      if (fileArray.length === 0) return;
      setUploading(true);
      setErrorMsg(null);
      const rejectedMessages: string[] = [];

      try {
        const additions: VisualReferenceItem[] = [];
        for (const file of fileArray) {
          const mime = (file.type || '').toLowerCase();
          const isImage =
            mime.startsWith('image/') || /\.(png|jpe?g|jfif|webp|gif|avif|heic|heif|bmp)$/i.test(file.name);
          const isVideo =
            mime.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp|mkv|mpe?g)$/i.test(file.name);
          const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(file.name);
          const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(file.name);
          const isText = mime.startsWith('text/') || /\.(txt|md|json|prompt)$/i.test(file.name);

          if (!isImage && !isVideo && !isAudio && !isPdf && !isText) {
            rejectedMessages.push(
              `"${file.name}": formato não suportado. Usa JPG, PNG, WebP, GIF, AVIF, HEIC, MP4, MOV, WebM, MP3, WAV, M4A, OGG, PDF, TXT, MD ou JSON.`,
            );
            continue;
          }

          const maxBytes = isVideo
            ? 50 * 1024 * 1024
            : isAudio
              ? 25 * 1024 * 1024
              : 15 * 1024 * 1024;
          if (file.size <= 0 || file.size > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            rejectedMessages.push(
              file.size <= 0
                ? `"${file.name}": o ficheiro está vazio.`
                : `"${file.name}": excede o limite de ${maxMb} MB.`,
            );
            continue;
          }

          if (isText) {
            const textContent = await file.text();
            additions.push({
              id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              dataUrl: '',
              role: 'product_reference',
              usageMode: 'source_material',
              mediaKind: 'document',
              mimeType: mime || 'text/plain',
              fileSizeBytes: file.size,
              ocrTextHint: textContent.slice(0, 6000),
              description: textContent.slice(0, 140),
              extractedColors: [],
              contrastLabel: 'Texto',
              aspectLabel: 'Documento',
            });
            continue;
          }

          if (isImage) {
            try {
              const dataUrl = await fileToCompressedDataUrl(file);
              const [metrics, uploaded] = await Promise.all([
                analyzeImageFileClient(dataUrl),
                uploadBinaryMediaToServer(file, {
                  precomputedDataUrl: dataUrl,
                  allowInlineFallback: true,
                }),
              ]);
              additions.push({
                id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: file.name,
                dataUrl,
                serverMediaId: uploaded.mediaId,
                fileSizeBytes: uploaded.sizeBytes,
                role: /\b(logo|logotipo)\b/i.test(file.name) ? 'brand_logo' : 'product_reference',
                usageMode: 'source_material',
                mediaKind: 'image',
                mimeType: uploaded.mimeType,
                description: '',
                extractedColors: metrics.extractedColors,
                contrastLabel: metrics.contrastLabel,
                aspectLabel: metrics.aspectLabel,
              });
            } catch (uploadErr) {
              rejectedMessages.push(
                uploadErr instanceof Error ? uploadErr.message : `Falha ao carregar "${file.name}".`,
              );
            }
            continue;
          }

          // Video, Audio, and PDF binary assets
          try {
            const [uploaded, videoThumb] = await Promise.all([
              uploadBinaryMediaToServer(file),
              isVideo ? videoFileToThumbnailDataUrl(file) : Promise.resolve(''),
            ]);
            const sizeMb = (uploaded.sizeBytes / (1024 * 1024)).toFixed(1);
            additions.push({
              id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              dataUrl: videoThumb,
              serverMediaId: uploaded.mediaId,
              fileSizeBytes: uploaded.sizeBytes,
              role: 'product_reference',
              usageMode: 'source_material',
              mediaKind: uploaded.mediaKind,
              mimeType: uploaded.mimeType,
              description: '',
              extractedColors: [],
              contrastLabel: isVideo ? `Vídeo (${sizeMb} MB)` : isAudio ? `Áudio (${sizeMb} MB)` : `PDF (${sizeMb} MB)`,
              aspectLabel: isVideo ? 'Vídeo' : isAudio ? 'Áudio' : 'Documento',
            });
          } catch (uploadErr) {
            rejectedMessages.push(
              uploadErr instanceof Error ? uploadErr.message : `Não foi possível adicionar "${file.name}".`,
            );
          }
        }

        if (additions.length > 0) {
          setReferences((prev) => [...prev, ...additions]);
          if (source === 'paste') {
            const hasVid = additions.some((a) => a.mediaKind === 'video');
            const hasImg = additions.some((a) => a.mediaKind === 'image');
            const label =
              additions.length > 1
                ? `${additions.length} ficheiros colados`
                : hasVid
                  ? 'Vídeo colado'
                  : hasImg
                    ? 'Imagem colada'
                    : 'Ficheiro colado';
            notify(label, 'Pronto para usar na tua ideia.', 'success');
          }
        }
        if (rejectedMessages.length > 0) {
          const msg = rejectedMessages.join(' ');
          setErrorMsg(msg);
          notify('Ficheiro rejeitado', msg, 'warning');
        }
      } catch {
        const msg = 'Erro ao anexar ficheiro. Verifica o formato e o tamanho e tenta novamente.';
        setErrorMsg(msg);
        notify('Erro ao anexar ficheiro', msg, 'warning');
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [notify, uploadBinaryMediaToServer],
  );

  // Support copy-paste of images & videos directly inside the textarea (desktop + mobile)
  const handleTextareaPaste = (e: ReactClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = extractMediaFilesFromDataTransfer(e.clipboardData);
    if (pastedFiles.length === 0) return;
    const pastedText = e.clipboardData?.getData('text/plain')?.trim() || '';
    if (!pastedText) {
      e.preventDefault();
    }
    void handleFilesSelected(pastedFiles, 'paste');
  };

  // Global paste listener so Ctrl+V / Cmd+V works anywhere on the Criar page (when not inside another input)
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target === textareaRef.current) return; // already handled by onPaste on textarea
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const pastedFiles = extractMediaFilesFromDataTransfer(e.clipboardData);
      if (pastedFiles.length > 0) {
        e.preventDefault();
        void handleFilesSelected(pastedFiles, 'paste');
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [handleFilesSelected]);

  // 1-tap Paste button for mobile & desktop browsers supporting Async Clipboard API
  const handleClipboardButtonClick = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && 'read' in navigator.clipboard) {
      try {
        const items = await navigator.clipboard.read();
        const filesToAttach: File[] = [];
        let textFallback = '';

        for (const item of items) {
          const mediaType = item.types.find((t) => t.startsWith('image/') || t.startsWith('video/'));
          if (mediaType) {
            const blob = await item.getType(mediaType);
            const ext = extensionFromMime(mediaType) || (mediaType.startsWith('video/') ? '.mp4' : '.png');
            const raw = new File(
              [blob],
              `${mediaType.startsWith('video/') ? 'video-colado' : 'imagem-colada'}${ext}`,
              { type: mediaType },
            );
            filesToAttach.push(normalizePastedFile(raw, filesToAttach.length));
          } else if (!textFallback && item.types.includes('text/plain')) {
            const txtBlob = await item.getType('text/plain');
            textFallback = (await txtBlob.text()).trim();
          }
        }

        if (filesToAttach.length > 0) {
          void handleFilesSelected(filesToAttach, 'paste');
          return;
        }
        if (textFallback) {
          setIdea((prev) => (prev ? `${prev}\n${textFallback}` : textFallback));
          notify('Texto colado', 'O texto foi adicionado à tua ideia.', 'success');
          return;
        }
        notify('Área de transferência vazia', 'Copia uma imagem, vídeo ou texto primeiro.', 'warning');
        return;
      } catch {
        // Browser or iframe blocked programmatic clipboard.read() — guide user cleanly to native paste
      }
    }

    textareaRef.current?.focus();
    notify(
      'Cola directamente na caixa de texto',
      'No telemóvel, toca e segura no campo de texto e escolhe "Colar". No computador, usa Ctrl+V ou Cmd+V.',
    );
  };

  const handleDragOver = (e: ReactDragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: ReactDragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragActive(false);
  };

  const handleDrop = (e: ReactDragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = extractMediaFilesFromDataTransfer(e.dataTransfer);
    if (dropped.length > 0) {
      void handleFilesSelected(dropped, 'drop');
    }
  };

  const updateRef = (id: string, patch: Partial<VisualReferenceItem>) => {
    setReferences((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRef = (id: string) => {
    const target = references.find((r) => r.id === id);
    if (target?.serverMediaId) {
      void fetch(`/api/media/${encodeURIComponent(target.serverMediaId)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
    }
    setReferences((prev) => prev.filter((r) => r.id !== id));
  };

  const buildCleanTitle = (rawIdea: string, refs: VisualReferenceItem[]) => {
    const words = rawIdea.trim().split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
    if (words) return words;
    if (refs.length > 0 && !isSyntheticAssetName(refs[0].name)) {
      return refs[0].name.replace(/\.[a-z0-9]+$/i, '');
    }
    if (refs.length > 0) return 'Criação visual';
    return 'Nova criação';
  };

  const executeCompile = async (overrides?: {
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }) => {
    if (!canCompile) return;

    const effectiveIdea = idea.trim() || selectedShortcuts.join(' ');
    const hasOnlyUninspectedBinaryMedia =
      !health.geminiConfigured &&
      !effectiveIdea &&
      selectedShortcuts.length === 0 &&
      references.length > 0 &&
      references.every(
        (r) =>
          (r.mediaKind === 'image' || r.mediaKind === 'video' || r.mediaKind === 'audio') &&
          !r.description.trim() &&
          !r.ocrTextHint?.trim(),
      );

    if (hasOnlyUninspectedBinaryMedia) {
      setErrorMsg('Escreve uma frase curta sobre o que queres fazer com esta imagem.');
      return;
    }

    setCompiling(true);
    setErrorMsg(null);

    const id = activeResult?.id || `proj-${Date.now()}`;
    const now = new Date().toISOString();
    const title = buildCleanTitle(idea, references);
    const chosenPlatformId = platformId === 'auto' ? undefined : platformId;

    try {
      const resp = await fetch('/api/pipeline/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: id,
          projectName: title,
          specialistId: 'image-prompt',
          objective: title,
          idea: effectiveIdea,
          references,
          platformId: chosenPlatformId,
          format,
          ...(overrides ? { confirmedOverrides: overrides } : {}),
          ...(selectedShortcuts.length > 0
            ? { shortcutCommands: selectedShortcuts, creativeIntensity }
            : {}),
        }),
      });

      if (!resp.ok) {
        const errPayload = await resp.json().catch(() => ({}));
        throw new Error(
          String(errPayload?.error || 'Não foi possível criar agora. Tenta novamente.'),
        );
      }

      const data = await resp.json();
      const patch = data.projectPatch as Partial<PulmaProject>;
      const resolvedPlatformId =
        patch.animationDeliverable?.targetAdapterId ||
        patch.pipelineDeliverable?.compiledPrompt.targetAdapterId ||
        chosenPlatformId ||
        'nano-banana';
      const resolvedPlatformName =
        platforms.find((p) => p.id === resolvedPlatformId)?.name || resolvedPlatformId;

      const project: PulmaProject = {
        id,
        name: title,
        specialistId: patch.animationDeliverable ? 'video-direction' : 'image-prompt',
        objective: title,
        intention: effectiveIdea,
        answers: {},
        references,
        referenceUrl: '',
        platformId: resolvedPlatformId,
        format,
        visualDNA: patch.visualDNA ?? null,
        creativeBrief: patch.creativeBrief || '',
        artDirectionSummary: patch.artDirectionSummary || '',
        storyboard: patch.storyboard || [],
        productionNotes: patch.productionNotes || [],
        assistantHistory: [],
        thumbnailUrl:
          references.find((r) => r.dataUrl)?.dataUrl || '/media/packs/pack-ai-art-director.png',
        isDemo: false,
        isUnlocked: true,
        status: 'em_producao',
        createdAt: activeResult?.createdAt || now,
        updatedAt: now,
        ...patch,
      };

      setActiveResult(project);
      await upsertProject(project);

      const promptText =
        project.animationDeliverable?.compiledPrompt ||
        project.shortcutDeliverable?.compiledPrompt.promptText ||
        project.vreDeliverable?.generatorAdaptation?.deliveredPrompt ||
        project.pipelineDeliverable?.compiledPrompt.promptText ||
        '';

      void recordHistoryEvent({
        actionType: 'prompt_compiled',
        title: project.name,
        capabilityUsed: project.routedCapability || 'commercial-ad-design',
        targetAdapterName: resolvedPlatformName,
        executionMode: project.executionMode || 'deterministic_specialist_compiler',
        projectId: project.id,
        promptPreview: promptText.slice(0, 220),
        fullPromptText: promptText,
      });

      triggerHaptic('success');
      notify(
        'Pronto a usar',
        `Preparado para ${resolvedPlatformName}.`,
        'success',
      );
      window.setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Algo falhou. Tenta novamente dentro de instantes.',
      );
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 pb-12 md:px-8 md:pt-10">
      {/* Focused Header */}
      <header className="mb-6">
        <div className="flex items-center gap-2.5 md:hidden">
          <img src="/brand/pulma-logo.png" alt="PULMA AI" className="h-8 w-8 object-contain" />
          <span className="text-sm font-extrabold tracking-tight text-[#F6F6F4]">
            PULMA <span className="font-bold text-[#A4A7AD]">AI</span>
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.03em] text-[#F6F6F4] md:mt-0 md:text-4xl">
          O que queres <span className="text-[#FF681C]">criar?</span>
        </h1>
        <p className="mt-1.5 text-sm text-[#A4A7AD]">
          Escreve a tua ideia ou junta uma foto. A PULMA prepara tudo pronto a usar.
        </p>
      </header>

      {/* Single Unified Creation Composer */}
      <section
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-3xl border bg-[#151619] p-4 shadow-xl transition-colors focus-within:border-[#FF681C]/75 md:p-5 ${
          dragActive ? 'border-[#FF681C] bg-[#1C1E22]' : 'border-[#303238]'
        }`}
      >
        <textarea
          ref={textareaRef}
          rows={5}
          value={
            voice.listening && voice.interimText ? `${idea} ${voice.interimText}`.trim() : idea
          }
          onChange={(e) => setIdea(e.target.value)}
          onPaste={handleTextareaPaste}
          placeholder="Descreve o que imaginas ou cola uma imagem aqui..."
          className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#F6F6F4] placeholder-[#A4A7AD]/60 outline-none md:text-[15px]"
        />

        {voice.errorMsg && <p className="mt-1.5 text-xs text-[#A4A7AD]">{voice.errorMsg}</p>}

        {/* Active Styles */}
        <AnimatePresence>
          {selectedShortcuts.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_SETTLE }}
              className="mt-3 flex flex-wrap gap-1.5"
            >
              {selectedShortcuts.map((cmd) => {
                const def = resolveShortcutCommand(cmd);
                return (
                  <motion.button
                    key={cmd}
                    layout
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    whileTap={{ scale: 0.93 }}
                    transition={SPRING_SNAPPY}
                    type="button"
                    onClick={() => toggleShortcut(cmd)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#FF681C]/45 bg-[#24272C] px-2.5 py-1 text-[11px] font-semibold text-[#F6F6F4] hover:border-[#FF681C]"
                  >
                    <Sparkles className="h-3 w-3 text-[#FF9B28]" />
                    <span>{def?.displayNamePtMz || cmd}</span>
                    <X className="h-3 w-3 text-[#A4A7AD]" />
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Attached Photos & Files — horizontal rail when multiple, crisp card when single */}
        <AnimatePresence>
          {references.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_SETTLE }}
              className={`mt-4 border-t border-[#303238]/70 pt-3 ${
                references.length > 1
                  ? 'flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 no-scrollbar'
                  : 'space-y-2'
              }`}
            >
              {references.map((ref) => {
                const Icon =
                  ref.mediaKind === 'video'
                    ? Film
                    : ref.mediaKind === 'audio'
                      ? Volume2
                      : ref.mediaKind === 'document'
                        ? FileText
                        : ImageIcon;
                const isStyle = ref.usageMode === 'style_reference';
                const displayLabel = isSyntheticAssetName(ref.name)
                  ? ref.mediaKind === 'video'
                    ? 'Vídeo anexado'
                    : ref.mediaKind === 'audio'
                      ? 'Áudio anexado'
                      : 'Imagem anexada'
                  : ref.name;

                return (
                  <motion.div
                    key={ref.id}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={SPRING_SNAPPY}
                    className={`flex items-center gap-3 rounded-2xl border border-[#303238] bg-[#1C1E22] p-2.5 ${
                      references.length > 1 ? 'w-[280px] shrink-0 snap-start' : 'w-full'
                    }`}
                  >
                    {ref.dataUrl ? (
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#151619]">
                        <StudioImage
                          src={ref.dataUrl}
                          alt={displayLabel}
                          className="h-12 w-12 object-cover"
                        />
                        {ref.mediaKind === 'video' && (
                          <span className="absolute right-0.5 bottom-0.5 rounded bg-[#0D0E10]/85 px-1 py-0.5 text-[8px] font-bold text-[#F6F6F4]">
                            VÍDEO
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#151619] text-[#A4A7AD]">
                        <Icon className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#F6F6F4]">{displayLabel}</p>
                      {ref.mediaKind === 'image' && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              updateRef(ref.id, { usageMode: 'source_material' });
                            }}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition tap-press ${
                              !isStyle
                                ? 'border-[#FF681C]/60 bg-[#24272C] text-[#F6F6F4]'
                                : 'border-[#303238] bg-[#151619] text-[#A4A7AD] hover:text-[#F6F6F4]'
                            }`}
                          >
                            <ImageIcon className="h-3 w-3" />
                            <span>Usar esta foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              updateRef(ref.id, { usageMode: 'style_reference' });
                            }}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition tap-press ${
                              isStyle
                                ? 'border-[#FF681C]/60 bg-[#24272C] text-[#F6F6F4]'
                                : 'border-[#303238] bg-[#151619] text-[#A4A7AD] hover:text-[#F6F6F4]'
                            }`}
                          >
                            <Palette className="h-3 w-3" />
                            <span>Seguir este estilo</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        removeRef(ref.id);
                      }}
                      className="shrink-0 rounded-lg p-1.5 text-[#A4A7AD] hover:bg-[#24272C] hover:text-red-400 tap-press"
                      aria-label={`Remover ${displayLabel}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Composer Controls Bar — single swipeable thumb strip on mobile, clean row on desktop */}
        <div className="mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-[#303238]/70 pt-3 pb-0.5 no-scrollbar sm:flex-wrap sm:overflow-visible">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*,.jpg,.jpeg,.jfif,.png,.webp,.gif,.avif,.heic,.heif,.mp4,.mov,.webm,.m4v,.3gp,.mkv,.txt,.md,.json,.pdf"
            onChange={(e) => void handleFilesSelected(e.target.files, 'picker')}
            className="hidden"
          />

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              triggerHaptic('light');
              fileInputRef.current?.click();
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-3.5 py-1.5 text-xs font-semibold text-[#F6F6F4] transition-colors hover:border-[#474A52]"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF681C]" />
            ) : (
              <Paperclip className="h-3.5 w-3.5 text-[#A4A7AD]" />
            )}
            <span>Anexar</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              triggerHaptic('light');
              void handleClipboardButtonClick();
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-semibold text-[#F6F6F4] transition-colors hover:border-[#474A52]"
            aria-label="Colar imagem ou vídeo"
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-[#A4A7AD]" />
            <span>Colar</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              triggerHaptic('light');
              voice.toggle();
            }}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              voice.listening
                ? 'border-[#FF681C] bg-[#FF681C] text-[#F6F6F4] animate-pulse-ember'
                : 'border-[#303238] bg-[#1C1E22] text-[#F6F6F4] hover:border-[#474A52]'
            }`}
            aria-label={voice.listening ? 'Parar ditado' : 'Ditar por voz'}
          >
            {voice.listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#A4A7AD]" />}
            <span className="hidden sm:inline">{voice.listening ? 'A ouvir…' : 'Ditar'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              triggerHaptic('light');
              setShortcutDrawerOpen((p) => !p);
            }}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              shortcutDrawerOpen || selectedShortcuts.length > 0
                ? 'border-[#FF681C]/60 bg-[#24272C] text-[#F6F6F4]'
                : 'border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:border-[#474A52] hover:text-[#F6F6F4]'
            }`}
          >
            <Sparkles className={`h-3.5 w-3.5 ${shortcutDrawerOpen || selectedShortcuts.length > 0 ? 'text-[#FF9B28]' : 'text-[#A4A7AD]'}`} />
            <span>Estilo</span>
          </motion.button>

          <AspectRatioPicker value={format} onChange={setFormat} />

          <div className="relative inline-flex min-h-[40px] shrink-0 items-center rounded-full border border-[#303238] bg-[#1C1E22] pl-3 pr-2.5 transition hover:border-[#474A52] focus-within:border-[#474A52]">
            {platformId === 'auto' ? (
              <Wand2 className="pointer-events-none mr-1.5 h-3.5 w-3.5 shrink-0 text-[#A4A7AD]" />
            ) : platforms.find((p) => p.id === platformId)?.category === 'video' ? (
              <Film className="pointer-events-none mr-1.5 h-3.5 w-3.5 shrink-0 text-[#A4A7AD]" />
            ) : (
              <ImageIcon className="pointer-events-none mr-1.5 h-3.5 w-3.5 shrink-0 text-[#A4A7AD]" />
            )}
            <select
              aria-label="Onde criar"
              value={platformId}
              onChange={(e) => {
                triggerHaptic('light');
                setPlatformId(e.target.value);
              }}
              className="appearance-none bg-transparent pr-5 text-[11px] font-semibold text-[#F6F6F4] outline-none"
            >
              <option value="auto" className="bg-[#151619]">
                Automático
              </option>
              {platforms.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#151619]">
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#A4A7AD]" />
          </div>
        </div>

        {/* Visual Quick Style Slide Rail */}
        <AnimatePresence>
          {shortcutDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.985 }}
              transition={{ duration: 0.22, ease: EASE_SETTLE }}
              className="mt-3 space-y-2.5 rounded-2xl border border-[#303238] bg-[#1C1E22] p-3"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F6F6F4]">
                  <Sparkles className="h-3.5 w-3.5 text-[#FF9B28]" />
                  <span>Escolhe um estilo</span>
                </span>
                <Link
                  to="/explorar"
                  onClick={() => triggerHaptic('light')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A4A7AD] underline underline-offset-4 hover:text-[#F6F6F4]"
                >
                  <Compass className="h-3 w-3" />
                  <span>Ver todos</span>
                </Link>
              </div>
              <CarouselRail ariaLabel="Estilos rápidos" className="gap-2 pb-1">
                {[
                  '/artdirector',
                  '/conceptforge',
                  '/surrealad',
                  '/ue5cinematic',
                  '/portalbreak',
                  '/splashfreeze',
                  '/filmstill',
                  '/afrofuturism',
                ].map((cmd) => {
                  const def = resolveShortcutCommand(cmd);
                  if (!def) return null;
                  const active = selectedShortcuts.includes(cmd);
                  return (
                    <motion.button
                      key={cmd}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => toggleShortcut(cmd)}
                      className={`group relative w-[126px] shrink-0 snap-start overflow-hidden rounded-2xl border text-left transition-colors ${
                        active
                          ? 'border-[#FF681C] bg-[#24272C]'
                          : 'border-[#303238] bg-[#151619] hover:border-[#474A52]'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0E10]">
                        <StudioImage
                          src={def.previewThumbnail}
                          alt={def.displayNamePtMz}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#151619] via-transparent to-transparent" />
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="line-clamp-1 text-[11px] font-bold text-[#F6F6F4]">
                          {def.displayNamePtMz}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </CarouselRail>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Action */}
        <motion.button
          type="button"
          whileHover={canCompile && !compiling ? { scale: 1.01 } : undefined}
          whileTap={canCompile && !compiling ? { scale: 0.97 } : undefined}
          transition={SPRING_SNAPPY}
          disabled={!canCompile || compiling}
          onClick={() => {
            triggerHaptic('medium');
            void executeCompile();
          }}
          className={`mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-3 text-sm font-extrabold text-[#F6F6F4] transition-colors hover:bg-[#ff7835] disabled:cursor-not-allowed disabled:opacity-45 pulma-ember-ring ${
            compiling ? 'animate-pulse-ember' : ''
          }`}
        >
          {compiling ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>A criar a tua ideia…</span>
            </>
          ) : (
            <>
              <span>Criar agora</span>
              <ArrowRight className="h-4 w-4 stroke-[2.5]" />
            </>
          )}
        </motion.button>

        <AnimatePresence>
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {errorMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Animated Living Generation Stage */}
      <div ref={resultSectionRef} className="mt-6">
        <AnimatePresence mode="wait">
          {compiling ? (
            <CreationPulseStage key="pulse-stage" hasMedia={references.length > 0} />
          ) : activeResult ? (
            <motion.div
              key={activeResult.id + activeResult.updatedAt}
              initial={{ opacity: 0, y: 16, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.34, ease: EASE_SETTLE }}
            >
              <UnifiedResultPanel
                project={activeResult}
                onUpdateProject={setActiveResult}
                onRecompileWithOverrides={(ov) => executeCompile(ov)}
                recompiling={compiling}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
