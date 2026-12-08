// An educational resource's access assessment (Decision 64): what kind of
// resource it is, which access capabilities it provides — organised by the kind
// of access, never by disability — and how that was established. The taxonomy
// lives in accessTaxonomy.json, shared with the validator.
import taxonomy from './accessTaxonomy.json';
import type { AccessAnswer, AccessStatus, ResourceAccess } from './types';

export interface AccessCapability {
  key: string;
  /** What it provides, as a filter would name it */
  label: string;
  /** What the contributor is asked: observable, answerable */
  question: string;
  /** The kinds of resource it's asked for; all when absent */
  formats?: string[];
}

export interface AccessCategory {
  key: string;
  label: string;
  capabilities: AccessCapability[];
}

export const ACCESS_FORMATS: { key: string; label: string }[] = taxonomy.formats;
export const ACCESS_ANSWERS = taxonomy.answers as { key: AccessAnswer; label: string }[];
export const ACCESS_STATUSES = taxonomy.statuses as { key: AccessStatus; label: string; description: string }[];
export const ACCESS_CATEGORIES: AccessCategory[] = taxonomy.categories;

const answerKeys = new Set<string>(ACCESS_ANSWERS.map((a) => a.key));
const statusKeys = new Set<string>(ACCESS_STATUSES.map((s) => s.key));
const formatKeys = new Set<string>(ACCESS_FORMATS.map((f) => f.key));

export const isAccessFormat = (v: string) => formatKeys.has(v);
export const isAccessStatus = (v: string): v is AccessStatus => statusKeys.has(v);
export const isAccessAnswer = (v: string): v is AccessAnswer => answerKeys.has(v);

export const appliesTo = (c: AccessCapability, format: string) => !c.formats || c.formats.includes(format);

/** The questions asked for a kind of resource, by category (empty categories left out). */
export function accessQuestions(format: string): AccessCategory[] {
  if (!isAccessFormat(format)) return [];
  return ACCESS_CATEGORIES.map((c) => ({ ...c, capabilities: c.capabilities.filter((x) => appliesTo(x, format)) })).filter(
    (c) => c.capabilities.length,
  );
}

/** The questions for its kind still without an answer. */
export function unansweredAccess(format: string, answers: Record<string, string>): AccessCapability[] {
  return accessQuestions(format)
    .flatMap((c) => c.capabilities)
    .filter((x) => !isAccessAnswer(answers[x.key] ?? ''));
}

/** The assessment as stored: only the questions its kind asks, each answered. */
export function cleanAccess(format: string, status: string, answers: Record<string, string>): ResourceAccess | undefined {
  if (!isAccessFormat(format) || !isAccessStatus(status)) return undefined;
  const kept: Record<string, AccessAnswer> = {};
  for (const c of accessQuestions(format).flatMap((x) => x.capabilities)) {
    const a = answers[c.key] ?? '';
    if (isAccessAnswer(a)) kept[c.key] = a;
  }
  return { format, status, answers: kept };
}

/** A first guess at the kind from the resource's media type; the contributor confirms it. */
export const FORMAT_FROM_MEDIA: Record<string, string> = { text: 'text', video: 'video', quiz: 'exercise' };

export const formatLabel = (key: string) => ACCESS_FORMATS.find((f) => f.key === key)?.label ?? key;
export const statusLabel = (key: string) => ACCESS_STATUSES.find((s) => s.key === key)?.label ?? key;
export const answerLabel = (key: string) => ACCESS_ANSWERS.find((a) => a.key === key)?.label ?? key;

/** The assessment in a few lines, for a proposal's list of changes. */
export function accessText(access: ResourceAccess | undefined): string {
  if (!access) return '';
  const by = (want: AccessAnswer) =>
    ACCESS_CATEGORIES.flatMap((c) => c.capabilities)
      .filter((x) => access.answers[x.key] === want)
      .map((x) => x.label);
  return [
    `${formatLabel(access.format)}; ${statusLabel(access.status)}`,
    ...(['yes', 'no', 'unsure', 'na'] as const)
      .map((k) => [answerLabel(k), by(k)] as const)
      .filter(([, list]) => list.length)
      .map(([name, list]) => `${name}: ${list.join('; ')}`),
  ].join('\n');
}

/** What's wrong with a stored assessment, in words; empty when it's complete. */
export function accessProblems(access: unknown): string[] {
  if (access === undefined) return ['needs its access assessment (access)'];
  const a = access as Partial<ResourceAccess>;
  if (!a || typeof a !== 'object') return ['access must be an object'];
  const out: string[] = [];
  if (typeof a.format !== 'string' || !isAccessFormat(a.format)) out.push(`access has an unknown format "${String(a.format)}"`);
  if (typeof a.status !== 'string' || !isAccessStatus(a.status)) out.push(`access has an unknown status "${String(a.status)}"`);
  const answers = a.answers;
  if (!answers || typeof answers !== 'object') return [...out, 'access needs its answers'];
  const known = new Set(ACCESS_CATEGORIES.flatMap((c) => c.capabilities.map((x) => x.key)));
  for (const [k, v] of Object.entries(answers)) {
    if (!known.has(k)) out.push(`access answers an unknown question "${k}"`);
    else if (!isAccessAnswer(String(v))) out.push(`access answer for "${k}" must be yes, no, unsure or na`);
  }
  if (typeof a.format === 'string' && isAccessFormat(a.format)) {
    const left = unansweredAccess(a.format, answers as Record<string, string>).map((x) => x.key);
    if (left.length) out.push(`access leaves questions unanswered: ${left.join(', ')}`);
    const asked = new Set(accessQuestions(a.format).flatMap((c) => c.capabilities.map((x) => x.key)));
    const extra = Object.keys(answers).filter((k) => known.has(k) && !asked.has(k));
    if (extra.length) out.push(`access answers questions a ${a.format} isn't asked: ${extra.join(', ')}`);
  }
  return out;
}
