import { displayDate, sectionVisible, workHref, type Resume } from './content.ts';
import { sitePath } from './urls.ts';

export const skillKey = (value: string) => value.trim().toLocaleLowerCase('en');

interface SkillEvidence {
  title: string;
  context: string;
  excerpt: string;
  href: string;
}

interface SkillPanel {
  id: string;
  name: string;
  items: SkillEvidence[];
}

// A skill can appear in several groups. All its triggers point to the same panel.
export function skillPanels(data: Resume): Map<string, SkillPanel> {
  const evidence = collectEvidence(data);
  const panels = new Map<string, SkillPanel>();
  for (const { tools } of data.expertise) {
    for (const name of tools) {
      const key = skillKey(name);
      const items = evidence.get(key);
      if (!items || panels.has(key)) continue;
      panels.set(key, { id: `skill-proof-${panels.size}`, name, items });
    }
  }
  return panels;
}

// Only explicit tags connect a skill to a public section.
function collectEvidence(data: Resume) {
  const result = new Map<string, SkillEvidence[]>();
  const add = (skills: string[], evidence: SkillEvidence) => {
    for (const key of new Set(skills.map(skillKey))) {
      const items = result.get(key);
      if (items) items.push(evidence);
      else result.set(key, [evidence]);
    }
  };
  if (sectionVisible(data, 'experience')) {
    for (const job of data.experience) {
      for (const role of job.roles) {
        for (const highlight of role.highlights) {
          add(highlight.skills, {
            title: job.company,
            context: role.title,
            excerpt: highlight.text,
            href: sitePath(`#${highlight.id}`),
          });
        }
      }
    }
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

  if (sectionVisible(data, 'certifications')) {
    for (const credential of data.certifications) {
      if (!credential.credentialUrl) continue;
      add(credential.skills, {
        title: credential.name,
        context: credential.issuer,
        excerpt: credential.issued ? 'Issued ' + displayDate(credential.issued) : '',
        href: credential.credentialUrl,
      });
    }
  }
  return result;
}
