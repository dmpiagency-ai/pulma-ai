import type { ShortcutDefinition } from '../../schemas/shortcutPackSchema';

/**
 * Shared model adaptation helper ensuring each shortcut exposes explicit,
 * honest instructions per external destination without inventing proprietary flags.
 */
export function buildModelAdaptations(
  command: string,
  focusClause: string,
  isVideoFriendly = true,
): Record<string, string> {
  const base: Record<string, string> = {
    'nano-banana': `Natural structured briefing highlighting ${focusClause} first, binding real product/subject reference strictly for preservation.`,
    'gpt-image': `Clear spatial prose establishing foreground, midground, and lighting around ${focusClause} with reserved clean text zones.`,
    'meta-ai': `Direct affirmative visual framing centered on ${focusClause} without unsupported CLI flags.`,
    'midjourney-v7': `Dense visual descriptors emphasizing ${focusClause}; append --ar and concise --no exclusions only at the very end.`,
    'flux-pro': `Rich affirmative physical and spatial scene description for ${focusClause}; keep exclusions out of the main prompt.`,
  };
  if (isVideoFriendly) {
    base['google-flow-veo'] = `Anchor a clean First Frame built with ${command} and animate controlled camera/atmospheric drift around ${focusClause}.`;
    base['seedance'] = `Maintain subject geometry lock while executing smooth temporal motion coherent with ${focusClause}.`;
    base['kling-ai'] = `Use Start/End Frame anchoring and keep motion trajectory focused smoothly around ${focusClause}.`;
  }
  return base;
}

export type ShortcutInput = ShortcutDefinition;
