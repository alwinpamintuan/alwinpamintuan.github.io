import { existsSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'zod';
const text = z.string().trim().min(1);
const bridge = z.strictObject({ heading: text, description: text });
export const homeSchema = z.strictObject({
  heading: text,
  intro: text,
  location: text,
  toResume: bridge,
  toProjects: bridge,
});
const screenshot = z
  .string()
  .regex(/^\/previews\/[\w/-]+\.(png|webp|jpg|svg|avif)$/)
  .refine((path) => existsSync('public' + path), 'Missing image in public/previews');
const project = z.strictObject({
  title: text,
  description: text,
  url: z.url({ protocol: /^https$/ }),
  action: z.enum(['Open', 'Explore', 'Try']).default('Open'),
  order: z.number().default(100),
  visible: z.boolean().default(true),
  preview: z.strictObject({
    image: screenshot,
    alt: text,
    card: screenshot.optional(),
    hover: screenshot.optional(),
    video: z
      .string()
      .regex(/^\/previews\/[\w-]+\.webm$/)
      .refine((path) => existsSync('public' + path), 'Missing video in public/previews')
      .optional(),
    accent: z
      .string()
      .regex(/^#[a-f0-9]{6}$/i)
      .optional(),
  }),
});

export function readProject(file: string, source: string) {
  const result = project.safeParse(parse(source));
  if (!result.success) throw new Error(file + ': ' + result.error.message);
  return {
    ...result.data,
    id: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .parse(file.split('/').pop()!.slice(0, -4)),
  };
}
export type Project = ReturnType<typeof readProject>;
