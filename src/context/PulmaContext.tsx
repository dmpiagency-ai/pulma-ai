import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_PLATFORMS, loadPlatformRegistry, savePlatformRegistry } from '../data/platforms';
import type {
  ExternalPlatformCapability,
  PulmaHistoryEntry,
  PulmaProject,
  ServerHealthStatus,
} from '../types/pulma';

const PROJECTS_LOCAL_KEY = 'pulma_projects_real_v2';
const HISTORY_LOCAL_KEY = 'pulma_history_real_v1';
const WELCOME_SEEN_KEY = 'pulma_welcome_seen_v1';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: 'default' | 'success' | 'warning';
}

interface PulmaContextValue {
  projects: PulmaProject[];
  history: PulmaHistoryEntry[];
  platforms: ExternalPlatformCapability[];
  health: ServerHealthStatus;
  loadingProjects: boolean;
  welcomeSeen: boolean;
  markWelcomeSeen: () => void;
  resetWelcome: () => void;
  getProjectById: (id: string) => PulmaProject | undefined;
  upsertProject: (project: PulmaProject) => Promise<PulmaProject>;
  updateProjectPatch: (id: string, patch: Partial<PulmaProject>) => Promise<PulmaProject | undefined>;
  duplicateProject: (id: string) => Promise<PulmaProject | undefined>;
  deleteProject: (id: string) => Promise<void>;
  recordHistoryEvent: (
    event: Omit<PulmaHistoryEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string },
  ) => Promise<void>;
  clearHistory: () => Promise<void>;
  savePlatform: (platform: ExternalPlatformCapability) => void;
  deletePlatform: (id: string) => void;
  resetPlatforms: () => void;
  toasts: ToastItem[];
  notify: (title: string, description?: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  refreshHealth: () => Promise<void>;
  platformModalOpen: boolean;
  setPlatformModalOpen: (open: boolean) => void;
}

const PulmaContext = createContext<PulmaContextValue | null>(null);

function readLocalProjects(): PulmaProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PulmaProject[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && !p.isDemo) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(projects: PulmaProject[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PROJECTS_LOCAL_KEY,
      JSON.stringify(projects.filter((p) => p && !p.isDemo)),
    );
  } catch {
    // ignore quota errors
  }
}

function readLocalHistory(): PulmaHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PulmaHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalHistory(entries: PulmaHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HISTORY_LOCAL_KEY, JSON.stringify(entries.slice(0, 200)));
  } catch {
    // ignore quota errors
  }
}

export function PulmaProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<PulmaProject[]>(() => readLocalProjects());
  const projectsRef = useRef<PulmaProject[]>(projects);
  projectsRef.current = projects;

  const [history, setHistory] = useState<PulmaHistoryEntry[]>(() => readLocalHistory());
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [platforms, setPlatforms] = useState<ExternalPlatformCapability[]>(() => loadPlatformRegistry());
  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [welcomeSeen, setWelcomeSeen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(WELCOME_SEEN_KEY) === '1';
  });
  const [health, setHealth] = useState<ServerHealthStatus>({
    ok: false,
    persistence: 'local_only',
    geminiConfigured: false,
    paymentGatewayConfigured: false,
    currency: 'MZN',
  });

  const notify = useCallback((title: string, description?: string, tone: ToastItem['tone'] = 'default') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const resp = await fetch('/api/health');
      if (!resp.ok) throw new Error('offline');
      const data = (await resp.json()) as ServerHealthStatus;
      setHealth(data);
    } catch {
      setHealth({
        ok: false,
        persistence: 'local_only',
        geminiConfigured: false,
        paymentGatewayConfigured: false,
        currency: 'MZN',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await refreshHealth();
      try {
        const [projResp, histResp] = await Promise.all([
          fetch('/api/projects'),
          fetch('/api/history'),
        ]);
        if (projResp.ok) {
          const data = (await projResp.json()) as { projects: PulmaProject[] };
          if (active && Array.isArray(data.projects)) {
            const realOnly = data.projects.filter((p) => p && !p.isDemo);
            setProjects(realOnly);
            writeLocalProjects(realOnly);
          }
        }
        if (histResp.ok) {
          const data = (await histResp.json()) as { history: PulmaHistoryEntry[] };
          if (active && Array.isArray(data.history)) {
            setHistory(data.history);
            writeLocalHistory(data.history);
          }
        }
      } catch {
        // Retain honest local state
      } finally {
        if (active) setLoadingProjects(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [refreshHealth]);

  const markWelcomeSeen = useCallback(() => {
    setWelcomeSeen(true);
    try {
      window.localStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const resetWelcome = useCallback(() => {
    setWelcomeSeen(false);
    try {
      window.localStorage.removeItem(WELCOME_SEEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  const getProjectById = useCallback(
    (id: string) => projects.find((p) => p.id === id),
    [projects],
  );

  const upsertProject = useCallback(async (project: PulmaProject): Promise<PulmaProject> => {
    const stamped: PulmaProject = {
      ...project,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === stamped.id);
      const next = idx >= 0 ? prev.map((p) => (p.id === stamped.id ? stamped : p)) : [stamped, ...prev];
      writeLocalProjects(next);
      return next;
    });
    try {
      await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stamped),
      });
    } catch {
      // Local copy kept
    }
    return stamped;
  }, []);

  const updateProjectPatch = useCallback(
    async (id: string, patch: Partial<PulmaProject>): Promise<PulmaProject | undefined> => {
      const current = projectsRef.current.find((p) => p.id === id);
      if (!current) return undefined;
      const updated: PulmaProject = {
        ...current,
        ...patch,
        id: current.id,
        isDemo: false,
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => {
        const next = prev.map((p) => (p.id === id ? updated : p));
        projectsRef.current = next;
        writeLocalProjects(next);
        return next;
      });
      try {
        await fetch(`/api/projects/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        });
      } catch {
        // Local copy kept
      }
      return updated;
    },
    [],
  );

  const duplicateProject = useCallback(
    async (id: string): Promise<PulmaProject | undefined> => {
      const source = projects.find((p) => p.id === id);
      if (!source) return undefined;
      const now = new Date().toISOString();
      const copy: PulmaProject = {
        ...structuredClone(source),
        id: `proj-${Date.now()}`,
        name: `${source.name} (Cópia)`,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      await upsertProject(copy);
      notify('Projecto duplicado', 'Cópia pronta para edição.', 'success');
      return copy;
    },
    [projects, upsertProject, notify],
  );

  const recordHistoryEvent = useCallback(
    async (
      event: Omit<PulmaHistoryEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string },
    ) => {
      const entry: PulmaHistoryEntry = {
        id: event.id || `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: event.timestamp || new Date().toISOString(),
        actionType: event.actionType,
        title: event.title,
        capabilityUsed: event.capabilityUsed,
        targetAdapterName: event.targetAdapterName,
        executionMode: event.executionMode,
        projectId: event.projectId,
        promptPreview: event.promptPreview,
        fullPromptText: event.fullPromptText,
      };
      setHistory((prev) => {
        const next = [entry, ...prev.filter((h) => h.id !== entry.id)].slice(0, 200);
        writeLocalHistory(next);
        return next;
      });
      try {
        await fetch('/api/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
        });
      } catch {
        // Kept locally
      }
    },
    [],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const removed = projectsRef.current.find((p) => p.id === id);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== id);
        writeLocalProjects(next);
        return next;
      });
      try {
        await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        // Local deletion applied
      }
      if (removed) {
        void recordHistoryEvent({
          actionType: 'project_deleted',
          title: `Eliminado: ${removed.name}`,
          capabilityUsed: removed.routedCapability || 'commercial-ad-design',
          targetAdapterName: removed.platformId,
          executionMode: removed.executionMode || 'deterministic_specialist_compiler',
        });
      }
      notify('Projecto eliminado', 'Removido da tua biblioteca.');
    },
    [notify, recordHistoryEvent],
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    writeLocalHistory([]);
    try {
      await fetch('/api/history', { method: 'DELETE' });
    } catch {
      // Cleared locally
    }
    notify('Histórico limpo', 'Todos os registos locais foram removidos.');
  }, [notify]);

  const savePlatform = useCallback(
    (platform: ExternalPlatformCapability) => {
      setPlatforms((prev) => {
        const exists = prev.some((p) => p.id === platform.id);
        const next = exists ? prev.map((p) => (p.id === platform.id ? platform : p)) : [...prev, platform];
        savePlatformRegistry(next);
        return next;
      });
      notify('Plataforma guardada', `${platform.name} actualizada.`, 'success');
    },
    [notify],
  );

  const deletePlatform = useCallback(
    (id: string) => {
      setPlatforms((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((p) => p.id !== id);
        savePlatformRegistry(next);
        return next;
      });
      notify('Plataforma removida', 'Registo actualizado.');
    },
    [notify],
  );

  const resetPlatforms = useCallback(() => {
    setPlatforms(DEFAULT_PLATFORMS);
    savePlatformRegistry(DEFAULT_PLATFORMS);
    notify('Registo reposto', 'Plataformas padrão restauradas.', 'success');
  }, [notify]);

  const value = useMemo<PulmaContextValue>(
    () => ({
      projects,
      history,
      platforms,
      health,
      loadingProjects,
      welcomeSeen,
      markWelcomeSeen,
      resetWelcome,
      getProjectById,
      upsertProject,
      updateProjectPatch,
      duplicateProject,
      deleteProject,
      recordHistoryEvent,
      clearHistory,
      savePlatform,
      deletePlatform,
      resetPlatforms,
      toasts,
      notify,
      dismissToast,
      refreshHealth,
      platformModalOpen,
      setPlatformModalOpen,
    }),
    [
      projects,
      history,
      platforms,
      health,
      loadingProjects,
      welcomeSeen,
      markWelcomeSeen,
      resetWelcome,
      getProjectById,
      upsertProject,
      updateProjectPatch,
      duplicateProject,
      deleteProject,
      recordHistoryEvent,
      clearHistory,
      savePlatform,
      deletePlatform,
      resetPlatforms,
      toasts,
      notify,
      dismissToast,
      refreshHealth,
      platformModalOpen,
    ],
  );

  return <PulmaContext.Provider value={value}>{children}</PulmaContext.Provider>;
}

export function usePulma(): PulmaContextValue {
  const ctx = useContext(PulmaContext);
  if (!ctx) throw new Error('usePulma deve ser usado dentro de PulmaProvider.');
  return ctx;
}
