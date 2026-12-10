import { site } from '../config/site';

/** 'Pages' are full-text matches from Pagefind: blog posts and case studies */
export type CommandGroup = 'Sections' | 'Pages' | 'Actions';

export interface CommandItem {
  id: string;
  label: string;
  group: CommandGroup;
  href?: string;
  run?: () => void | Promise<void>;
  keywords?: string[];
  /** Short secondary text (e.g. a post excerpt) */
  hint?: string;
}

const setTheme = (pref: 'light' | 'dark' | 'system') =>
  window.dispatchEvent(new CustomEvent('theme:set', { detail: pref }));

export function getStaticItems(): CommandItem[] {
  return [
    { id: 'home', label: 'Home', group: 'Sections', href: '/', keywords: ['top', 'start'] },
    { id: 'work', label: 'Work experience', group: 'Sections', href: '/#work', keywords: ['experience', 'jobs', 'git log', 'healthcare-platform', 'insurance-carrier', 'regional bank', 'healthcare analytics'] },
    { id: 'projects', label: 'Projects', group: 'Sections', href: '/#projects', keywords: ['case studies', 'github', 'portfolio'] },
    { id: 'writing', label: 'Writing (blog)', group: 'Sections', href: '/blog', keywords: ['blog', 'posts', 'articles', 'medium'] },
    { id: 'research', label: 'Research', group: 'Sections', href: '/#research', keywords: ['publications', 'papers', 'scholar'] },
    { id: 'toolbox', label: 'Toolbox (skills)', group: 'Sections', href: '/#toolbox', keywords: ['skills', 'stack', 'tools', 'spark', 'databricks', 'snowflake', 'dbt', 'airflow'] },
    { id: 'contact', label: 'Contact', group: 'Sections', href: '/#contact', keywords: ['email', 'hire', 'reach'] },
    { id: 'resume', label: 'Résumé', group: 'Actions', href: '/resume', keywords: ['resume', 'cv'] },
    {
      id: 'copy-email',
      label: 'Copy email address',
      group: 'Actions',
      hint: site.email,
      keywords: ['email', 'mail', 'contact'],
      run: async () => {
        await navigator.clipboard.writeText(site.email);
      },
    },
    { id: 'theme-light', label: 'Theme: light', group: 'Actions', keywords: ['appearance', 'mode'], run: () => { setTheme('light'); } },
    { id: 'theme-dark', label: 'Theme: dark', group: 'Actions', keywords: ['appearance', 'mode', 'night'], run: () => { setTheme('dark'); } },
    { id: 'theme-system', label: 'Theme: match system', group: 'Actions', keywords: ['appearance', 'mode', 'auto'], run: () => { setTheme('system'); } },
    { id: 'github', label: 'GitHub profile', group: 'Actions', href: site.links.github, keywords: ['code', 'repos'] },
    { id: 'linkedin', label: 'LinkedIn profile', group: 'Actions', href: site.links.linkedin },
    { id: 'scholar', label: 'Google Scholar', group: 'Actions', href: site.links.scholar, keywords: ['papers', 'citations'] },
  ];
}

/** Every whitespace-separated term must appear in the label, hint or keywords. */
export function filterItems(items: CommandItem[], query: string): CommandItem[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return items;
  return items.filter((item) => {
    const hay = [item.label, item.hint ?? '', ...(item.keywords ?? [])].join(' ').toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}
