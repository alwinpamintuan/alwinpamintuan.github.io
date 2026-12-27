import { displayDate, sectionVisible, workHref, type Resume } from './content.ts';
import { sitePath } from './urls.ts';

export const skillKey = (value: string) => value.trim().toLocaleLowerCase('en');
export interface SkillEvidence {
  title: string;
  context: string;
  excerpt: string;
  href: string;
}

/** Explicit content tags provide evidence; untagged prose is never interpreted. */
export function skillEvidence(data: Resume): Map<string, SkillEvidence[]> {
  const result = new Map<string, SkillEvidence[]>();
  const add = (skills: string[], evidence: SkillEvidence) => {
    for (const key of new Set(skills.map(skillKey))) {
      result.set(key, [...(result.get(key) ?? []), evidence]);
    }
  };
  if (sectionVisible(data, 'experience'))
    for (const job of data.experience)
      for (const role of job.roles) {
        for (const highlight of role.highlights)
          add(highlight.skills, {
            title: job.company,
            context: role.title,
            excerpt: highlight.text,
            href: sitePath(`#${highlight.id}`),
          });
      }
  for (const work of data.work) {
    if (!work.visible || !sectionVisible(data, work.placement)) continue;
    add(work.technologies, {
      title: work.title,
      context: `${work.type} · ${work.year}`,
      excerpt: work.summary,
      href: workHref(work) ?? sitePath(`#${work.id}`),
    });
  }
  if (sectionVisible(data, 'certifications'))
    for (const credential of data.certifications) {
      if (credential.credentialUrl)
        add(credential.skills, {
          title: credential.name,
          context: credential.issuer,
          excerpt: credential.issued ? 'Issued ' + displayDate(credential.issued) : '',
          href: credential.credentialUrl,
        });
    }
  return result;
}
