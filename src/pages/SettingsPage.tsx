import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  SlidersHorizontal,
  RefreshCw,
  Cpu,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';

export function SettingsPage() {
  const { health, platforms, refreshHealth, setPlatformModalOpen } = usePulma();

  const statusPill = (status: 'OPERATIONAL' | 'NOT_CONFIGURED' | 'NOT_IMPLEMENTED' | 'MISSING') => {
    if (status === 'OPERATIONAL') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
          <CheckCircle2 className="h-3 w-3" /> Operacional
        </span>
      );
    }
    if (status === 'NOT_CONFIGURED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
          <AlertTriangle className="h-3 w-3" /> Aguarda configuração
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#303238] bg-[#151619] px-2.5 py-0.5 text-[10px] font-bold text-[#A4A7AD]">
        <XCircle className="h-3 w-3" /> Não implementado
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Definições
          </h1>
          <p className="mt-1 text-sm text-[#A4A7AD]">
            Estado real dos fornecedores, skills instaladas e destinos de modelos externos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshHealth()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:border-[#FF681C]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#FF9B28]" />
          <span>Actualizar estado</span>
        </button>
      </div>

      {/* 1. Provider Connection Status */}
      <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-5">
        <h2 className="text-sm font-extrabold text-[#F6F6F4]">
          Estado dos Fornecedores (Servidor)
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-extrabold text-[#F6F6F4]">Google Gemini API</p>
              {statusPill(health.geminiConfigured ? 'OPERATIONAL' : 'NOT_CONFIGURED')}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A4A7AD]">
              {health.gemini?.statusMessagePtMz ||
                'GEMINI_API_KEY não configurada no servidor. A aplicação nunca simula respostas de IA live.'}
            </p>
            {!health.geminiConfigured && (
              <p className="mt-2 rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 pulma-mono text-[10px] text-[#FF9B28]">
                Configurar: GEMINI_API_KEY=... no ficheiro .env do servidor
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-extrabold text-[#F6F6F4]">Gateway de Pagamentos</p>
              {statusPill(health.paymentGatewayConfigured ? 'OPERATIONAL' : 'NOT_CONFIGURED')}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A4A7AD]">
              {health.paymentGatewayConfigured
                ? 'Segredo de gateway detectado no servidor (MZN).'
                : 'PAYMENT_GATEWAY_SECRET não configurada. Nenhuma cobrança nem bloqueio artificial está activo.'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Installed Specialist Skills in Runtime */}
      <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[#FF681C]" />
          <h2 className="text-sm font-extrabold text-[#F6F6F4]">
            Skills Especialistas Carregadas no Runtime
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(health.skills || []).map((skill) => (
            <div key={skill.id} className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#F6F6F4]">{skill.namePtMz}</p>
                  <p className="mt-0.5 pulma-mono text-[10px] text-[#A4A7AD]">
                    v{skill.version} · {skill.filesVerified} ficheiros verificados
                  </p>
                </div>
                {statusPill(skill.status)}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#A4A7AD]">{skill.summaryPtMz}</p>
              <p className="mt-1.5 pulma-mono text-[9px] text-[#A4A7AD]/70">{skill.sourcePath}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Explicit Capability Matrix */}
      {health.capabilityMatrix && health.capabilityMatrix.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-5">
          <h2 className="text-sm font-extrabold text-[#F6F6F4]">
            Matriz Honesta de Capacidades
          </h2>
          <div className="space-y-2">
            {health.capabilityMatrix.map((cap) => (
              <div
                key={cap.id}
                className="flex flex-col gap-1.5 rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F6F6F4]">{cap.labelPtMz}</p>
                  <p className="text-[11px] text-[#A4A7AD]">{cap.notePtMz}</p>
                </div>
                <div className="shrink-0">{statusPill(cap.status)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. External Model Destinations */}
      <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#F6F6F4]">
              Destinos de Modelos Externos ({platforms.length})
            </h2>
            <p className="text-[11px] text-[#A4A7AD]">
              Configura as plataformas externas para as quais os prompts são adaptados.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlatformModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FF681C] px-3.5 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Gerir adaptadores</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {platforms.map((p) => (
            <span
              key={p.id}
              className="rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-semibold text-[#F6F6F4]"
            >
              {p.name}{' '}
              <span className="text-[10px] text-[#A4A7AD]">
                ({p.category === 'video' ? 'Vídeo' : 'Imagem'})
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* Developer & Presentation links */}
      <div className="flex flex-wrap gap-3">
        <Link
          to="/dev/benchmark"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-[#303238] bg-[#1C1E22] px-4 py-2 text-xs font-bold text-[#A4A7AD] hover:border-[#FF681C] hover:text-[#F6F6F4]"
        >
          <FlaskConical className="h-4 w-4 text-[#FF9B28]" />
          <span>Painel de Benchmark (Dev)</span>
        </Link>
        <Link
          to="/boas-vindas"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-[#303238] bg-[#1C1E22] px-4 py-2 text-xs font-bold text-[#A4A7AD] hover:border-[#FF681C] hover:text-[#F6F6F4]"
        >
          <Sparkles className="h-4 w-4 text-[#FF9B28]" />
          <span>Rever boas-vindas</span>
        </Link>
      </div>
    </div>
  );
}
