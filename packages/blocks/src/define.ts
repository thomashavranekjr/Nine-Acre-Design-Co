// What every block type declares (Addendum A4). Framework-free: the React renderers live in
// apps/web and are keyed by these types, so the same definitions can drive a static export.
import type { z } from 'zod';

export interface BlockDef<T extends string = string, S extends z.ZodType = z.ZodType> {
  type: T;
  /** Name in Studio ("Type specimen"). */
  label: string;
  /** One line under the label in Studio's Add block menu. Blocks without one can't be added by hand. */
  blurb?: string;
  /** 'core' for every project, or a project id for a custom module only that project offers. */
  scope: 'core' | (string & {});
  /** Current props schema version. Bump it when the props shape changes and teach migrate the step. */
  version: number;
  /** Props at the current version. Defaults fill what a new or older block leaves out. */
  schema: S;
  /** Lifts props saved at an older version to the current one. Runs on read only: published
   *  versions are never rewritten. */
  migrate?: (props: unknown, from: number) => unknown;
}

export const defineBlock = <const T extends string, S extends z.ZodType>(def: BlockDef<T, S>) => def;
