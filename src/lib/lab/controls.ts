import { HERO_ROTATION } from '~/lib/hero';

export const LAB_ENABLED =
  import.meta.env.DEV || import.meta.env.PUBLIC_NOINDEX === 'true';

export const LAB_TABS = [
  { id: 'hero', label: 'Hero' },
  { id: 'type', label: 'Type' },
  { id: 'colour', label: 'Colour' },
  { id: 'layout', label: 'Layout' },
  { id: 'motion', label: 'Motion' },
  { id: 'texture', label: 'Texture' },
] as const;
type Tab = (typeof LAB_TABS)[number]['id'];

/** Cole's palette, docs/design/brief.md. Roles may only pick from these. */
export const LAB_PALETTE = [
  { value: 'ground', label: 'Ground', hex: '#f2f0f0' },
  { value: 'ink', label: 'Ink', hex: '#262626' },
  { value: 'accent', label: 'Blue', hex: '#0f5c8c' },
  { value: 'accentDeep', label: 'Deep blue', hex: '#0d518c' },
  { value: 'accentWarm', label: 'Rusty orange', hex: '#bf3706' },
] as const;
type Swatch = (typeof LAB_PALETTE)[number]['value'];

/** Local fonts only, so nothing loads for visitors; each stack falls back off macOS. */
export const LAB_FONTS = [
  {
    value: 'arial-black',
    label: 'Arial Black',
    stack: "'Arial Black', 'Helvetica Neue', Arial, sans-serif",
  },
  {
    value: 'helvetica',
    label: 'Helvetica Neue',
    stack: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  },
  { value: 'futura', label: 'Futura', stack: "Futura, 'Century Gothic', sans-serif" },
  {
    value: 'avenir',
    label: 'Avenir Next',
    stack: "'Avenir Next', Avenir, 'Segoe UI', sans-serif",
  },
  {
    value: 'gill-sans',
    label: 'Gill Sans',
    stack: "'Gill Sans', 'Gill Sans MT', Calibri, sans-serif",
  },
  {
    value: 'impact',
    label: 'Impact',
    stack: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif",
  },
  { value: 'system', label: 'System UI', stack: 'system-ui, sans-serif' },
  { value: 'georgia', label: 'Georgia', stack: 'Georgia, serif' },
  { value: 'didot', label: 'Didot', stack: "Didot, 'Bodoni 72', 'Bodoni MT', serif" },
  { value: 'times', label: 'Times', stack: "'Times New Roman', Times, serif" },
  { value: 'mono', label: 'Menlo', stack: 'Menlo, Consolas, monospace' },
] as const;

const EASINGS = [
  { value: 'expo', label: 'Ease out (current)', css: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { value: 'ease', label: 'Ease', css: 'ease' },
  { value: 'ease-in-out', label: 'Ease in-out', css: 'ease-in-out' },
  { value: 'overshoot', label: 'Overshoot', css: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { value: 'linear', label: 'Linear', css: 'linear' },
] as const;

/** Shared bounds, so every control of a kind has the same range. */
const MULTIPLIER = { min: 0.1, max: 4, step: 0.05, unit: '×' } as const;
const SECONDS = { min: 0.1, max: 20, step: 0.05, unit: ' s' } as const;
const FRACTION = { min: 0.01, max: 1, step: 0.01, unit: '' } as const;

interface Base {
  key: string;
  /** Existing param names are kept so links shared before the tabs still work. */
  param: string;
  tab: Tab;
  group: string;
  label: string;
  hint?: string;
}
interface Range extends Base {
  kind: 'range';
  min: number;
  max: number;
  step: number;
  default: number;
  unit: string;
}
interface Select extends Base {
  kind: 'select';
  options: readonly { value: string; label: string }[];
  default: string;
}
interface Swatches extends Base {
  kind: 'swatch';
  default: Swatch;
}
interface Toggle extends Base {
  kind: 'toggle';
  default: boolean;
}
export type LabControl = Range | Select | Swatches | Toggle;

export const LAB_CONTROLS = [
  {
    kind: 'swatch',
    key: 'homeGround',
    param: 'homeGround',
    tab: 'hero',
    group: 'Homepage colours',
    label: 'Background',
    default: 'accent',
  },
  {
    kind: 'swatch',
    key: 'homeInk',
    param: 'homeInk',
    tab: 'hero',
    group: 'Homepage colours',
    label: 'Text',
    default: 'ground',
  },
  {
    kind: 'swatch',
    key: 'homeDrawing',
    param: 'homeDrawing',
    tab: 'hero',
    group: 'Homepage colours',
    label: 'Drawings',
    default: 'ground',
  },
  {
    kind: 'range',
    key: 'heroArtSize',
    param: 'heroArtSize',
    tab: 'hero',
    group: 'Drawing',
    label: 'Size',
    ...MULTIPLIER,
    default: 1,
  },
  {
    kind: 'range',
    key: 'introLength',
    param: 'introLength',
    tab: 'hero',
    group: 'Landing intro',
    label: 'Length',
    hint: 'Stretches the whole intro. Changing anything here replays it.',
    ...MULTIPLIER,
    default: 0.8,
  },
  {
    kind: 'range',
    key: 'introDistance',
    param: 'introDistance',
    tab: 'hero',
    group: 'Landing intro',
    label: 'Start distance',
    hint: "How far out the pieces start, in Cole's burst frames.",
    min: 0,
    max: 6,
    step: 0.1,
    default: 2,
    unit: '×',
  },
  {
    kind: 'range',
    key: 'introBlur',
    param: 'introBlur',
    tab: 'hero',
    group: 'Landing intro',
    label: 'Start blur',
    hint: 'Further pieces start blurrier; this scales all of them.',
    min: 0,
    max: 4,
    step: 0.05,
    default: 1,
    unit: '×',
  },
  {
    kind: 'range',
    key: 'introStagger',
    param: 'introStagger',
    tab: 'hero',
    group: 'Landing intro',
    label: 'Stagger',
    hint: 'Gap between one piece setting off and the next.',
    min: 0,
    max: 400,
    step: 10,
    default: 70,
    unit: ' ms',
  },
  {
    kind: 'range',
    key: 'introHold',
    param: 'introHold',
    tab: 'hero',
    group: 'Landing intro',
    label: 'Hold before sketches',
    hint: 'After T 01 lands, before the rotation starts.',
    min: 0,
    max: 10,
    step: 0.1,
    default: 0.2,
    unit: ' s',
  },
  {
    kind: 'range',
    key: 'recedeTo',
    param: 'recedeTo',
    tab: 'hero',
    group: 'Scroll away',
    label: 'Shrinks to',
    min: 0.1,
    max: 1,
    step: 0.01,
    default: 0.68,
    unit: '×',
  },
  {
    kind: 'range',
    key: 'scrollBlur',
    param: 'scrollBlur',
    tab: 'hero',
    group: 'Scroll away',
    label: 'Blurs to',
    min: 0,
    max: 40,
    step: 1,
    default: 6,
    unit: ' px',
  },
  {
    kind: 'range',
    key: 'fadeBy',
    param: 'fadeBy',
    tab: 'hero',
    group: 'Scroll away',
    label: 'Gone by',
    hint: 'Fraction of the first screen scrolled. 1 fades as the text reaches the top.',
    ...FRACTION,
    default: 0.8,
  },
  {
    kind: 'select',
    key: 'displayFont',
    param: 'font',
    tab: 'type',
    group: 'Display face',
    label: 'Family',
    hint: 'Section words and headings. Local fonts, so check on more than one machine.',
    options: LAB_FONTS,
    default: 'arial-black',
  },
  {
    kind: 'range',
    key: 'displayWeight',
    param: 'fontWeight',
    tab: 'type',
    group: 'Display face',
    label: 'Weight',
    min: 100,
    max: 900,
    step: 100,
    default: 600,
    unit: '',
  },
  {
    kind: 'range',
    key: 'displayTracking',
    param: 'tracking',
    tab: 'type',
    group: 'Display face',
    label: 'Letter spacing',
    min: -0.5,
    max: 0.5,
    step: 0.005,
    default: -0.04,
    unit: 'em',
  },
  {
    kind: 'range',
    key: 'wordSize',
    param: 'wordSize',
    tab: 'type',
    group: 'Section words',
    label: 'Size',
    ...MULTIPLIER,
    default: 0.9,
  },
  {
    kind: 'swatch',
    key: 'ground',
    param: 'ground',
    tab: 'colour',
    group: 'Roles',
    label: 'Background',
    hint: 'Every page but the homepage, which has its own in the Hero tab.',
    default: 'ground',
  },
  {
    kind: 'swatch',
    key: 'ink',
    param: 'ink',
    tab: 'colour',
    group: 'Roles',
    label: 'Text',
    default: 'ink',
  },
  {
    kind: 'swatch',
    key: 'illustration',
    param: 'illustration',
    tab: 'colour',
    group: 'Roles',
    label: 'Illustrations',
    default: 'accentWarm',
  },
  {
    kind: 'swatch',
    key: 'illustrationHover',
    param: 'illustrationHover',
    tab: 'colour',
    group: 'Roles',
    label: 'Illustration hover',
    default: 'accentDeep',
  },
  {
    kind: 'swatch',
    key: 'accent',
    param: 'accent',
    tab: 'colour',
    group: 'Roles',
    label: 'Hover and focus',
    default: 'accent',
  },
  {
    kind: 'range',
    key: 'sectionHeight',
    param: 'sectionHeight',
    tab: 'layout',
    group: 'Section words',
    label: 'Height',
    min: 10,
    max: 300,
    step: 5,
    default: 135,
    unit: 'svh',
  },
  {
    kind: 'range',
    key: 'interval',
    param: 'heroInterval',
    tab: 'hero',
    group: 'Sketch rotation',
    label: 'Normal speed',
    ...SECONDS,
    default: HERO_ROTATION.interval,
  },
  {
    kind: 'range',
    key: 'reducedInterval',
    param: 'heroReducedInterval',
    tab: 'hero',
    group: 'Sketch rotation',
    label: 'Reduced motion speed',
    ...SECONDS,
    default: HERO_ROTATION.reducedInterval,
  },
  {
    kind: 'range',
    key: 'transitionDuration',
    param: 'transitionDuration',
    tab: 'motion',
    group: 'Page transition',
    label: 'Duration',
    hint: 'Navigate between pages to see it.',
    min: 0,
    max: 5000,
    step: 50,
    default: 650,
    unit: ' ms',
  },
  {
    kind: 'select',
    key: 'transitionEasing',
    param: 'transitionEasing',
    tab: 'motion',
    group: 'Page transition',
    label: 'Easing',
    options: EASINGS,
    default: 'expo',
  },
  {
    kind: 'toggle',
    key: 'smoothScroll',
    param: 'smoothScroll',
    tab: 'motion',
    group: 'Scrolling',
    label: 'Smooth scrolling',
    default: true,
  },
  {
    kind: 'range',
    key: 'scrollLerp',
    param: 'scrollLerp',
    tab: 'motion',
    group: 'Scrolling',
    label: 'Catch-up',
    hint: 'Lower feels floatier.',
    ...FRACTION,
    default: 0.18,
  },
  {
    kind: 'select',
    key: 'background',
    param: 'siteTexture',
    tab: 'texture',
    group: 'Site background',
    label: 'Texture',
    options: [
      { value: 'film', label: 'Film grain' },
      { value: 'paper', label: 'Paper fibres' },
      { value: 'none', label: 'None' },
    ],
    default: 'paper',
  },
  {
    kind: 'range',
    key: 'backgroundScale',
    param: 'siteTextureScale',
    tab: 'texture',
    group: 'Site background',
    label: 'Scale',
    ...MULTIPLIER,
    default: 0.5,
  },
  {
    kind: 'range',
    key: 'backgroundStrength',
    param: 'siteTextureStrength',
    tab: 'texture',
    group: 'Site background',
    label: 'Strength',
    ...FRACTION,
    default: 0.1,
  },
  {
    kind: 'select',
    key: 'backgroundBlend',
    param: 'siteTextureBlend',
    tab: 'texture',
    group: 'Site background',
    label: 'Blend',
    options: [
      { value: 'normal', label: 'Normal' },
      { value: 'multiply', label: 'Multiply' },
      { value: 'overlay', label: 'Overlay' },
      { value: 'soft-light', label: 'Soft light' },
      { value: 'screen', label: 'Screen' },
    ],
    default: 'normal',
  },
] as const satisfies readonly LabControl[];

type Control = (typeof LAB_CONTROLS)[number];
type ValueOf<C> = C extends { kind: 'range' }
  ? number
  : C extends { kind: 'toggle' }
    ? boolean
    : C extends { kind: 'swatch' }
      ? Swatch
      : C extends { options: readonly { value: infer V }[] }
        ? V
        : never;
export type LabValues = { [C in Control as C['key']]: ValueOf<C> };
export type LabKey = keyof LabValues;

export const LAB_DEFAULTS = Object.fromEntries(
  LAB_CONTROLS.map((control) => [control.key, control.default]),
) as LabValues;

export const swatchHex = (swatch: Swatch) =>
  LAB_PALETTE.find(({ value }) => value === swatch)!.hex;

/** Every CSS custom property the lab owns, so the pre-paint script can replay them. */
export function labCustomProperties(values: LabValues): Record<string, string> {
  return {
    '--display-font': LAB_FONTS.find(({ value }) => value === values.displayFont)!.stack,
    '--lab-display-weight': String(values.displayWeight),
    '--lab-display-tracking': `${values.displayTracking}em`,
    '--lab-word-scale': String(values.wordSize),
    '--lab-ground': swatchHex(values.ground),
    '--lab-ink': swatchHex(values.ink),
    '--lab-illustration': swatchHex(values.illustration),
    '--lab-illustration-hover': swatchHex(values.illustrationHover),
    '--lab-accent': swatchHex(values.accent),
    '--lab-home-ground': swatchHex(values.homeGround),
    '--lab-home-ink': swatchHex(values.homeInk),
    '--lab-home-drawing': swatchHex(values.homeDrawing),
    '--lab-hero-art-size': String(values.heroArtSize),
    '--lab-intro-length': String(values.introLength),
    '--lab-intro-distance': String(values.introDistance),
    '--lab-intro-blur': String(values.introBlur),
    '--lab-intro-stagger': `${values.introStagger}ms`,
    '--lab-section-height': `${values.sectionHeight}svh`,
    '--lab-transition-duration': `${values.transitionDuration}ms`,
    '--lab-transition-easing': EASINGS.find(
      ({ value }) => value === values.transitionEasing,
    )!.css,
    '--site-texture-size': `${256 * values.backgroundScale}px`,
    '--site-texture-strength': String(values.backgroundStrength),
    '--lab-texture-blend': values.backgroundBlend,
  };
}

/** WCAG 2 contrast ratio between two hex colours. */
export function contrast(a: string, b: string) {
  const luminance = (colour: string) => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((index) => {
      const channel = parseInt(colour.slice(index, index + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
