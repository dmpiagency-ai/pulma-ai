import type { ShortcutDefinition } from '../../schemas/shortcutPackSchema';

/**
 * Shared model adaptation helper ensuring each shortcut exposes explicit,
 * honest instructions strictly for the 3 active external destinations.
 */
export function buildModelAdaptations(
  command: string,
  focusClause: string,
  isVideoFriendly = true,
): Record<string, string> {
  const base: Record<string, string> = {
    'nano-banana': `Natural structured briefing highlighting ${focusClause} first, binding real product/subject reference strictly for preservation.`,
    'gpt-image': `Clear spatial prose establishing foreground, midground, and lighting around ${focusClause} with clean composition and readable hierarchy.`,
  };
  if (isVideoFriendly) {
    base['google-flow-veo'] = `Anchor a clean First Frame built with ${command} and animate controlled camera/atmospheric drift around ${focusClause}.`;
  }
  return base;
}

export type ShortcutInput = ShortcutDefinition;
