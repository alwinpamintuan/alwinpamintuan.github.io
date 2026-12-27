import { displayDate, sectionVisible, type ExportProfile, type Resume } from './content.ts';
import { sitePath } from './urls.ts';

export function defaultProfile(data: Resume): ExportProfile {
  return data.exports.profiles.find((profile) => profile.id === data.exports.default)!;
}

export function documentBasename(data: Resume, profileId = data.exports.default): string {
  return data.profile.documentName + (profileId === data.exports.default ? '' : '-' + profileId);
}

export function downloadPath(data: Resume, format: 'pdf' | 'docx'): string {
  return sitePath(`downloads/${documentBasename(data)}.${format}`);
}

interface ResumeParagraph {
  text: string;
  bullet?: boolean;
  strong?: boolean;
  href?: string;
  skill?: { label: string; tools: string };
  credentialDetail?: boolean;
}

interface ResumeEmployer {
  name: string;
  roles: { title: string; dates: string; paragraphs: ResumeParagraph[] }[];
}

export function resumeDocumentIdentity(profile: Resume['profile']) {
  return {
    title: profile.document?.title ?? profile.title,
    summary: profile.document?.summary ?? profile.summary,
    links: profile.links.filter((link) => link.includeInDocuments !== false),
  };
}

/** A conventional document model shared by the print view and Word exporter. */
export function resumeBlocks(
  data: Resume,
  profile: ExportProfile,
): { heading: string; paragraphs: ResumeParagraph[]; employers?: ResumeEmployer[] }[] {
  const blocks: ReturnType<typeof resumeBlocks> = [];
  if (sectionVisible(data, 'experience') && data.experience.length) {
    const employers: ResumeEmployer[] = data.experience.map((job) => ({
      name: job.company,
      roles: job.roles.map((role) => ({
        title: role.title,
        dates: `${displayDate(role.start)} - ${displayDate(role.end)}`,
        paragraphs: [
          ...(role.scope ? [{ text: role.scope }] : []),
          ...profile.highlightIds.flatMap((ref) =>
            role.highlights
              .filter((item) => item.id === ref)
              .map((item) => ({ text: item.text, bullet: true })),
          ),
        ],
      })),
    }));
    blocks.push({
      heading: 'Professional Experience',
      employers,
      paragraphs: employers.flatMap((employer) => [
        { text: employer.name, strong: true },
        ...employer.roles.flatMap((role) => [
          { text: `${role.title} | ${role.dates}`, strong: true },
          ...role.paragraphs,
        ]),
      ]),
    });
  }
  const works = profile.workIds.flatMap((ref) => data.work.filter((item) => item.id === ref));
  if (sectionVisible(data, 'selected') && works.length)
    blocks.push({
      heading: 'Selected Work',
      paragraphs: works.flatMap((work) => [
        { text: work.title, strong: true },
        { text: work.summary },
        ...(work.technologies.length ? [{ text: `Technologies: ${work.technologies.join(', ')}` }] : []),
      ]),
    });
  if (sectionVisible(data, 'expertise') && data.expertise.length)
    blocks.push({
      heading: 'Technical Skills',
      paragraphs: data.expertise.map((item) => {
        const tools = item.tools.join(', ');
        return { text: `${item.area}: ${tools}`, skill: { label: item.area, tools } };
      }),
    });
  const certifications = data.certifications.filter((item) => item.includeInDocuments !== false);
  if (sectionVisible(data, 'certifications') && certifications.length)
    blocks.push({
      heading: 'Certifications',
      paragraphs: certifications.flatMap((item) => {
        const detail = [
          !item.name.startsWith(`${item.issuer} `) && item.issuer,
          item.issued && `Issued ${displayDate(item.issued)}`,
          item.expires && `Expires ${displayDate(item.expires)}`,
        ]
          .filter(Boolean)
          .join(' - ');
        return [
          { text: item.name, strong: true, ...(item.credentialUrl ? { href: item.credentialUrl } : {}) },
          ...(detail ? [{ text: detail, credentialDetail: true }] : []),
        ];
      }),
    });
  if (sectionVisible(data, 'education') && data.education.length)
    blocks.push({
      heading: 'Education',
      paragraphs: data.education.flatMap((item) => [
        { text: item.qualification, strong: true },
        { text: `${item.institution}, ${item.year}${item.honors ? ` (${item.honors})` : ''}` },
        ...item.highlights.map((highlight) => ({ text: highlight, bullet: true })),
      ]),
    });
  return blocks;
}
