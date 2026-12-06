/**
 * Site-wide settings. Edit this file to change your name, links, email,
 * or feature flags — no component changes needed.
 */
export const site = {
  name: 'Bishesh Shahi',
  title: 'Bishesh Shahi · Data Engineer',
  description:
    'Data engineer building lakehouse, streaming and AI-ready data platforms for healthcare, insurance and banking.',
  /** Résumé summary paragraph (shown on /resume). */
  summary:
    'Data Engineer with 6 years building governed batch, streaming and AI-ready data platforms across healthcare, insurance and banking using Databricks, Snowflake, Spark, dbt and Airflow. Led a Spark migration of 30+ legacy ETL workflows, cutting processing time ~40%; built feature and vector pipelines for ML and LLM applications; designed HIPAA- and AML/KYC-compliant access controls; and mentor engineers on Spark, SQL and data-modeling standards.',
  headline: 'Data engineer building lakehouse, streaming and AI-ready data platforms for healthcare, insurance and banking',
  /** Home page hero: the one-line promise, then the sentence that backs it up. */
  pitch: 'I make data that businesses, and their AI, can trust.',
  pitchDetail:
    'Six years building lakehouse, streaming and AI-ready data platforms for healthcare, insurance and banking, from Fort Worth, Texas.',
  /** Footer clock: shows your local time to visitors. An IANA time zone name. */
  timeZone: 'America/Chicago',
  city: 'Fort Worth, Texas',
  url: 'https://www.bisheshshahi.com.np',
  email: 'bisheshshahi921@gmail.com',
  location: 'Fort Worth, TX',
  availability: 'Open to remote or hybrid roles',
  links: {
    github: 'https://github.com/Bishesh-Shahi',
    linkedin: 'https://www.linkedin.com/in/bisheshshahi',
    scholar: 'https://scholar.google.com/citations?user=lRLBzpkAAAAJ',
  },
  /** Your Medium username without the @. Reserved: Medium import is not built yet (see README, "What's left"). */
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
