import type { AspectRatioOption } from '../types/pulma';

export interface AspectRatioSpec {
  value: AspectRatioOption;
  label: string;
  shortUsePtMz: string;
  socialContextPtMz: string;
  orientation: 'square' | 'portrait' | 'landscape';
  /** Normalized SVG frame dimensions inside a 20x20 viewBox */
  iconWidth: number;
  iconHeight: number;
}

export const ASPECT_RATIO_SPECS: AspectRatioSpec[] = [
  {
    value: '1:1',
    label: '1:1',
    shortUsePtMz: 'Quadrado',
    socialContextPtMz: 'Post Feed · Instagram, Facebook, WhatsApp',
    orientation: 'square',
    iconWidth: 13,
    iconHeight: 13,
  },
  {
    value: '4:5',
    label: '4:5',
    shortUsePtMz: 'Retrato Feed',
    socialContextPtMz: 'Instagram Feed, Facebook, LinkedIn',
    orientation: 'portrait',
    iconWidth: 12,
    iconHeight: 15,
  },
  {
    value: '9:16',
    label: '9:16',
    shortUsePtMz: 'Stories & Reels',
    socialContextPtMz: 'Reels, TikTok, Stories, Shorts, Status',
    orientation: 'portrait',
    iconWidth: 9.5,
    iconHeight: 16.5,
  },
  {
    value: '3:4',
    label: '3:4',
    shortUsePtMz: 'Cartaz & Editorial',
    socialContextPtMz: 'Poster, Retrato, Pinterest',
    orientation: 'portrait',
    iconWidth: 11.5,
    iconHeight: 15.5,
  },
  {
    value: '16:9',
    label: '16:9',
    shortUsePtMz: 'Horizontal HD',
    socialContextPtMz: 'YouTube, Vídeo Widescreen, Apresentação',
    orientation: 'landscape',
    iconWidth: 16.5,
    iconHeight: 9.5,
  },
  {
    value: '4:3',
    label: '4:3',
    shortUsePtMz: 'Paisagem Clássica',
    socialContextPtMz: 'Fotografia, Slides, Facebook Horizontal',
    orientation: 'landscape',
    iconWidth: 15.5,
    iconHeight: 11.5,
  },
  {
    value: '3:2',
    label: '3:2',
    shortUsePtMz: 'Foto / Banner',
    socialContextPtMz: 'Fotografia DSLR, Capa Web, Editorial',
    orientation: 'landscape',
    iconWidth: 16,
    iconHeight: 10.5,
  },
  {
    value: '2:3',
    label: '2:3',
    shortUsePtMz: 'Poster Vertical',
    socialContextPtMz: 'Pinterest, Fotografia Vertical, Flyer',
    orientation: 'portrait',
    iconWidth: 10.5,
    iconHeight: 16,
  },
  {
    value: '21:9',
    label: '21:9',
    shortUsePtMz: 'Cinema / Capa',
    socialContextPtMz: 'Banner Largo, Capa de Canal, Ultrawide',
    orientation: 'landscape',
    iconWidth: 17.5,
    iconHeight: 7.5,
  },
];

export const ASPECT_RATIO_VALUES: AspectRatioOption[] = ASPECT_RATIO_SPECS.map((s) => s.value);

export function getAspectRatioSpec(ratio: string | undefined): AspectRatioSpec {
  return (
    ASPECT_RATIO_SPECS.find((s) => s.value === ratio) ||
    ASPECT_RATIO_SPECS.find((s) => s.value === '4:5')!
  );
}
