'use client';
// Phosphor icons for pages and block types (replacing the prototypes' placeholder glyphs).
import {
  Article, Browsers, CheckCircle, ClockCounterClockwise, DownloadSimple, File, FrameCorners, House, Images,
  MagnifyingGlass, MonitorPlay, Palette, Path, PenNib, Quotes, Sparkle, TextAa, TextT, Trophy, UsersThree, VideoCamera,
  type Icon,
} from '@phosphor-icons/react';
import type { BlockType } from '@nineacre/db';

const BY_SLUG: Record<string, Icon> = {
  overview: House, reviews: CheckCircle, timeline: Path, roadmap: Path, audit: Article, strategy: Article,
  story: Quotes, guidelines: Article, logo: PenNib, color: Palette, type: TextAa, athletics: Trophy,
  prototype: Browsers, research: MagnifyingGlass, files: DownloadSimple, metrics: FrameCorners,
};
// Fallback for pages created later, keyed by the glyph the design used.
const BY_GLYPH: Record<string, Icon> = {
  '◎': House, '✓': CheckCircle, '→': Path, '¶': Article, '“': Quotes, '◆': PenNib, '◐': Palette, Aa: TextAa,
  '★': Trophy, '↓': DownloadSimple, '▦': Browsers, '◉': MagnifyingGlass,
};
export const pageIcon = (slug: string, glyph?: string): Icon => BY_SLUG[slug] ?? (glyph ? BY_GLYPH[glyph] : undefined) ?? File;

export const BLOCK_ICON: Record<BlockType, Icon> = {
  hero: Sparkle, activity: ClockCounterClockwise, team: UsersThree, review: CheckCircle, timeline: Path,
  readout: Article, doc: Quotes, palette: Palette, type: TextAa, files: DownloadSimple, gallery: Images,
  text: TextT, embed: FrameCorners, video: VideoCamera, viewer: MonitorPlay,
};
/** Tile colors per block type, from the Studio design. */
export const BLOCK_TONE: Record<BlockType, string> = {
  hero: 'bg-tint-blue text-tint-blue-fg', activity: 'bg-tint-gray text-tint-gray-fg', team: 'bg-tint-gray text-tint-gray-fg',
  review: 'bg-tint-green text-tint-green-fg', timeline: 'bg-tint-blue text-tint-blue-fg', readout: 'bg-ink text-white',
  doc: 'bg-tint-blue text-tint-blue-fg', palette: 'bg-tint-amber text-tint-amber-fg', files: 'bg-tint-gray text-tint-gray-fg',
  type: 'bg-tint-blue text-tint-blue-fg', text: 'bg-tint-gray text-tint-gray-fg', gallery: 'bg-tint-blue text-tint-blue-fg',
  embed: 'bg-tint-gray text-tint-gray-fg', video: 'bg-tint-gray text-tint-gray-fg', viewer: 'bg-tint-blue text-tint-blue-fg',
};
