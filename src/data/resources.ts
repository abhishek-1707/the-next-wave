export type LearningResource = {
  title: string
  topic: string
  level: 'Beginner' | 'Intermediate' | 'All levels'
  description: string
  url: string
  featured?: boolean
}

export const LEARNING_RESOURCES: LearningResource[] = [
  {
    title: 'Striver’s A2Z DSA Sheet',
    topic: 'Competitive Programming',
    level: 'All levels',
    description: 'Topic-by-topic data structures and algorithms roadmap with curated problems and explanations.',
    url: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet',
    featured: true,
  },
  {
    title: 'MDN Web Docs — Learn Web Development',
    topic: 'Web Dev',
    level: 'Beginner',
    description: 'Foundational guides for HTML, CSS, JavaScript, accessibility, and modern web standards.',
    url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
  },
  {
    title: 'Full Stack Open',
    topic: 'Web Dev',
    level: 'Intermediate',
    description: 'Deep, free university course covering React, Node.js, TypeScript, GraphQL, and databases.',
    url: 'https://fullstackopen.com/en/',
  },
  {
    title: 'GitHub Skills',
    topic: 'Open Source',
    level: 'Beginner',
    description: 'Hands-on interactive courses to learn Git, pull requests, Markdown, and open-source collaboration.',
    url: 'https://skills.github.com/',
  },
  {
    title: 'fast.ai — Practical Deep Learning',
    topic: 'AI & ML',
    level: 'Intermediate',
    description: 'Code-first approach to building and deploying real machine learning models.',
    url: 'https://course.fast.ai/',
  },
  {
    title: 'roadmap.sh — Role & Skill Roadmaps',
    topic: 'All topics',
    level: 'All levels',
    description: 'Community-maintained visual learning paths for frontend, backend, AI, security, DevOps, and more.',
    url: 'https://roadmap.sh/',
  },
]

export const STARTER_EVENTS = [
  {
    title: 'Devpost Global Hackathons',
    type: 'Hackathons',
    format: 'Online & In-person',
    description: 'Browse open student and developer hackathons worldwide. Form a Next Wave team and list your build here when you ship.',
    url: 'https://devpost.com/hackathons',
    cta: 'Browse Devpost',
  },
  {
    title: 'MLH Hackathon Season',
    type: 'Hackathons',
    format: 'Online & In-person',
    description: 'Major League Hacking’s official calendar of beginner-friendly weekend hackathons and workshops.',
    url: 'https://mlh.io/seasons/2026/events',
    cta: 'View MLH schedule',
  },
  {
    title: 'Next Wave Project-Building & Review Sessions',
    type: 'Community Session',
    format: 'Community-led',
    description: 'Regular sessions where teams share progress, debug blockers together, and get constructive feedback on prototypes.',
    url: '/collaborate',
    cta: 'Ask leads for schedule',
    internal: true,
  },
]
