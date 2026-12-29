import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { sitePath } from './urls.ts';

const text = z.string().trim().min(1);
const id = text.regex(/^[a-z][a-z0-9-]*$/, 'Use lowercase letters, numbers, and hyphens');
const webUrl = z.url().refine((value) => /^https?:\/\//.test(value), 'Use an http or https URL');
const date = text.regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');
const sections = [
  'experience',
  'selected',
  'other',
  'expertise',
  'certifications',
  'principles',
  'education',
] as const;
const asset = text.refine(
  (value) => /^\/(?!\/)[a-zA-Z0-9_./-]+$/.test(value) && !value.includes('..'),
  'Use a local /images/file path',
);

export const contentSchema = z
  .strictObject({
    sample: z.boolean(),
    profile: z.strictObject({
      name: text,
      title: text,
      summary: text,
      introLocation: text.optional(),
      location: text.optional(),
      email: z.email(),
      document: z
        .strictObject({ title: text.optional(), summary: z.union([text, z.literal(false)]).optional() })
        .optional(),
      links: z
        .array(z.strictObject({ label: text, url: webUrl, includeInDocuments: z.boolean().optional() }))
        .default([]),
      documentName: text.regex(
        /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
        'Use letters, numbers, underscores, and hyphens without an extension',
      ),
    }),
    sections: z.array(
      z.strictObject({ id: z.enum(sections), label: text, visible: z.boolean().default(true) }),
    ),
    impact: z.array(z.strictObject({ id, value: text, label: text, context: text })).default([]),
    experience: z
      .array(
        z.strictObject({
          id,
          company: text,
          location: text.optional(),
          roles: z
            .array(
              z.strictObject({
                title: text,
                start: date,
                end: z.union([date, z.literal('Present')]),
                scope: text.optional(),
                highlights: z
                  .array(z.strictObject({ id, text, skills: z.array(text).default([]) }))
                  .default([]),
              }),
            )
            .min(1),
        }),
      )
      .default([]),
    work: z
      .array(
        z.strictObject({
          id,
          title: text,
          summary: text,
          placement: z.enum(['selected', 'other']),
          visible: z.boolean().default(true),
          type: text,
          year: text,
          technologies: z.array(text).default([]),
          slug: id.optional(),
          destination: webUrl.optional(),
          source: webUrl.optional(),
          demo: webUrl.optional(),
          details: z
            .strictObject({
              problem: text,
              contribution: text,
              tradeoff: text,
              outcome: text,
              screenshot: z.strictObject({ src: asset, alt: text }).optional(),
              pipeline: z
                .strictObject({ label: text, nodes: z.array(text).length(3), caption: text })
                .optional(),
            })
            .optional(),
        }),
      )
      .default([]),
    expertise: z.array(z.strictObject({ area: text, tools: z.array(text).min(1) })).default([]),
    certifications: z
      .array(
        z.strictObject({
          name: text,
          issuer: text,
          issued: date.optional(),
          skills: z.array(text).default([]),
          expires: date.optional(),
          credentialUrl: webUrl.optional(),
          includeInDocuments: z.boolean().optional(),
        }),
      )
      .default([]),
    principles: z.array(z.strictObject({ title: text, description: text })).default([]),
    education: z
      .array(
        z.strictObject({
          institution: text,
          qualification: text,
          year: text,
          honors: text.optional(),
          highlights: z.array(text).default([]),
        }),
      )
      .default([]),
    exports: z.strictObject({
      default: id,
      profiles: z
        .array(z.strictObject({ id, label: text, highlightIds: z.array(id), workIds: z.array(id) }))
        .min(1),
    }),
  })
  .superRefine((data, ctx) => {
    const add = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const reservedIds = new Set<string>([
      'main',
      'top',
      'intro-title',
      ...sections,
      ...sections.map((section) => `${section}-title`),
    ]);
    const seen = new Set<string>();
    const unique = (value: string, path: (string | number)[]) => {
      if (reservedIds.has(value) || value.startsWith('skill-proof-')) add(path, `Reserved ID: ${value}`);
      if (seen.has(value)) add(path, `Duplicate ID: ${value}`);
      seen.add(value);
    };
    const sectionIds = new Set<string>();
    data.sections.forEach((section, i) => {
      if (sectionIds.has(section.id)) add(['sections', i, 'id'], 'Duplicate section');
      sectionIds.add(section.id);
    });
    data.impact.forEach((item, i) => unique(item.id, ['impact', i, 'id']));
    data.certifications.forEach((item, i) => {
      if (item.issued && item.expires && item.expires < item.issued)
        add(['certifications', i, 'expires'], 'Expiry must follow issue date');
    });
    const highlights = new Set<string>();
    data.experience.forEach((job, i) => {
      unique(job.id, ['experience', i, 'id']);
      job.roles.forEach((role, j) => {
        if (role.end !== 'Present' && role.end < role.start)
          add(['experience', i, 'roles', j, 'end'], 'End must follow start');
        role.highlights.forEach((item, k) => {
          unique(item.id, ['experience', i, 'roles', j, 'highlights', k, 'id']);
          highlights.add(item.id);
        });
      });
    });
    const reserved = new Set([
      'resume',
      'downloads',
      '404',
      'images',
      'fonts',
      'assets',
      'sitemap',
      'robots',
      '_astro',
    ]);
    const slugs = new Set<string>();
    data.work.forEach((item, i) => {
      unique(item.id, ['work', i, 'id']);
      if (item.slug && item.destination) add(['work', i], 'Choose a local slug OR an external destination');
      if (item.slug && !item.details) add(['work', i, 'details'], 'Local showcases require details');
      if (item.slug) {
        if (reserved.has(item.slug) || slugs.has(item.slug))
          add(['work', i, 'slug'], 'Reserved or duplicate slug');
        slugs.add(item.slug);
      }
    });
    const profiles = new Set<string>();
    data.exports.profiles.forEach((profile, i) => {
      if (profiles.has(profile.id)) add(['exports', 'profiles', i, 'id'], 'Duplicate export profile');
      profiles.add(profile.id);
      if (
        new Set(profile.highlightIds).size !== profile.highlightIds.length ||
        new Set(profile.workIds).size !== profile.workIds.length
      )
        add(['exports', 'profiles', i], 'Profile references must be unique');
      profile.highlightIds.forEach((ref, j) => {
        if (!highlights.has(ref))
          add(['exports', 'profiles', i, 'highlightIds', j], `Unknown highlight: ${ref}`);
      });
      profile.workIds.forEach((ref, j) => {
        const work = data.work.find((item) => item.id === ref);
        if (!work || !work.visible || work.placement !== 'selected')
          add(['exports', 'profiles', i, 'workIds', j], `Work must be visible and selected: ${ref}`);
      });
    });
    if (!profiles.has(data.exports.default)) add(['exports', 'default'], 'Unknown default profile');
  });

export type Resume = z.infer<typeof contentSchema>;
export type Certification = Resume['certifications'][number];
export type Work = Resume['work'][number];
export type ExportProfile = Resume['exports']['profiles'][number];
export type SectionId = (typeof sections)[number];

export function parseContent(source: string): Resume {
  const result = contentSchema.safeParse(parse(source));
  if (!result.success)
    throw new Error(
      `Content validation failed:\n${result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n')}`,
    );
  return result.data;
}

export function loadContent(): Resume {
  return parseContent(
    readFileSync(resolve(process.env.PORTFOLIO_CONTENT_FILE ?? 'src/content/resume.yml'), 'utf8'),
  );
}

export function displayDate(value: string): string {
  if (value === 'Present') return value;
  const [year, month] = value.split('-');
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1]} ${year}`;
}

export function credentialDates({ issued, expires }: Certification): string[] {
  const dates = [];
  if (issued) dates.push(`Issued ${displayDate(issued)}`);
  if (expires) dates.push(`Expires ${displayDate(expires)}`);
  return dates;
}

export function workHref(work: Work): string | undefined {
  return work.slug ? sitePath(`${work.slug}/`) : work.destination;
}

export function sectionVisible(data: Resume, id: SectionId): boolean {
  return data.sections.some((section) => section.id === id && section.visible);
}

export type Showcase = Work & { slug: string; details: NonNullable<Work['details']> };

// A hidden section can still have public, directly accessible showcases.
export function publishedShowcases(data: Resume): Showcase[] {
  return data.work.filter((work): work is Showcase => work.visible && !!work.slug && !!work.details);
}
