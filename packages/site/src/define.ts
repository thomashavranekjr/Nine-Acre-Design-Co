// What every marketing-site section type declares. Same contract as a portal block
// (packages/blocks/src/define.ts): the code owns the section types and their React renderers
// (apps/web/components/site); content (pages, section order, props) is data, edited in the
// site editor and stored per version. Change a props shape by bumping `version` and teaching
// `migrate` the step, so content saved at an older version still renders.
import type { z } from 'zod';

export interface SectionDef<T extends string = string, S extends z.ZodType = z.ZodType> {
  type: T;
  /** Name in the editor ("Feature row"). */
  label: string;
  /** One line under the label in the editor's Add section menu. */
  blurb: string;
  /** Current props schema version. */
  version: number;
  /** Props at the current version. Defaults fill what older content leaves out. */
  schema: S;
  /** Lifts props saved at an older version to the current one. Runs on read only. */
  migrate?: (props: unknown, from: number) => unknown;
}

export const defineSection = <const T extends string, S extends z.ZodType>(def: SectionDef<T, S>) => def;
