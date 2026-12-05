/**
 * Site-wide settings. Edit this file to change your name, links, email,
 * Medium username or feature flags — no component changes needed.
 */
export const site = {
  name: 'Bishesh Shahi',
  title: 'Bishesh Shahi · Data Engineer',
  description:
    'Data engineer building lakehouse, streaming and AI-ready data platforms for healthcare, insurance and banking.',
  url: 'https://www.bisheshshahi.com.np',
  email: 'bisheshshahi921@gmail.com',
  location: 'Fort Worth, TX',
  availability: 'Open to remote / hybrid',
  links: {
    github: 'https://github.com/Bishesh-Shahi',
    linkedin: 'https://www.linkedin.com/in/bisheshshahi',
    scholar: 'https://scholar.google.com/citations?user=lRLBzpkAAAAJ',
  },
  /** Your Medium username without the @. Leave empty to turn Medium sync off. */
  medium: { username: '' },
  /** Giscus comments on blog posts (GitHub Discussions). Off by default. */
  comments: {
    enabled: false,
    repo: '',
    repoId: '',
    category: '',
    categoryId: '',
  },
  nav: [
    { label: 'Work', href: '/#work' },
    { label: 'Projects', href: '/#projects' },
    { label: 'Writing', href: '/blog' },
    { label: 'Research', href: '/#research' },
    { label: 'Contact', href: '/#contact' },
  ],
} as const;

export type Site = typeof site;
