import { useState } from 'react';

interface StudioImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function StudioImage({ src, alt, className = '', fallbackLabel = 'PULMA STUDIO' }: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-[#151619] ${className}`}
        aria-label={alt}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(80% 70% at 70% 25%, rgba(255,104,28,0.22) 0%, rgba(21,22,25,0.92) 65%)',
          }}
        />
        <div className="relative flex flex-col items-center gap-2 px-3 text-center">
          <img
            src="/brand/pulma-logo.png"
            alt="PULMA AI"
            className="h-9 w-9 object-contain opacity-90"
          />
          <span className="pulma-mono text-[10px] tracking-[0.18em] text-[#A4A7AD] uppercase">
            {fallbackLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
