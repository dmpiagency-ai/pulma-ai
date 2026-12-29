/**
 * Subtle tactile feedback for mobile touch interactions.
 * Safely no-ops on desktop or browsers without Vibration API support.
 */
export type HapticStyle = 'light' | 'medium' | 'success';

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 10,
  medium: 18,
  success: [12, 36, 16],
};

export function triggerHaptic(style: HapticStyle = 'light'): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[style]);
    }
  } catch {
    // Ignore unsupported environments
  }
}
