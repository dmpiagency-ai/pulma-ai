import { getAspectRatioSpec } from '../../data/aspectRatios';

interface AspectRatioIconProps {
  ratio?: string;
  className?: string;
}

/**
 * Crisp geometric frame icon whose width/height accurately reflects the chosen
 * social-media / image / video aspect ratio (1:1, 4:5, 9:16, 3:4, 16:9, etc.).
 */
export function AspectRatioIcon({ ratio, className = 'h-4 w-4' }: AspectRatioIconProps) {
  const spec = getAspectRatioSpec(ratio);
  const x = Number(((20 - spec.iconWidth) / 2).toFixed(2));
  const y = Number(((20 - spec.iconHeight) / 2).toFixed(2));

  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x={x}
        y={y}
        width={spec.iconWidth}
        height={spec.iconHeight}
        rx={1.8}
        stroke="currentColor"
        strokeWidth={1.6}
      />
    </svg>
  );
}
