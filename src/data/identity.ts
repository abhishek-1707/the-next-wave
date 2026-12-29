export const COMMUNITY = {
  name: 'The Next Wave',
  shortName: 'NEXT WAVE',
  tagline: 'Learn. Build. Connect. Grow.',
  motto: 'We believe in action, innovation, and collaboration.',
  rallyCry: 'Together, let’s code, create, and conquer!',
  intro:
    'A creative engineering community for people who like to make things and understand how they work. Code, circuits, design, and storytelling all have a place here.',
  audience:
    'Anyone curious enough to try — whether you are writing your first line of code, sketching your first interface, or already shipping projects.',
  vision:
    'To encourage real engineering skills and talent, and to establish real engineering work that exists beyond paper.',
  mission:
    'We help engineers and entrepreneurs understand real problems and turn fresh ideas into working solutions.',
}

export const CORE_BELIEFS = [
  {
    number: '01',
    title: 'Making beats only talking',
    text: 'A rough prototype teaches more than a perfect plan.',
  },
  {
    number: '02',
    title: 'Learning is shared',
    text: 'Ask freely and teach what you know.',
  },
  {
    number: '03',
    title: 'Every skill counts',
    text: 'Builders, designers, and communicators make each other better.',
  },
  {
    number: '04',
    title: 'Failure is useful',
    text: 'Failure moves us forward when we look at it honestly and try again.',
  },
]

export const GOALS = [
  { title: 'Build real skills', text: 'Every member learns through hands-on work, not theory alone.' },
  { title: 'Ship real work', text: 'Teams take projects past paper to a prototype people can try.' },
  { title: 'Take on real challenges', text: 'We pick problems that matter and study them before building.' },
  { title: 'Grow talent', text: 'Members find their strengths, share what they know, and help others improve.' },
  { title: 'Encourage enterprise', text: 'Promising projects get support to grow into products or ventures.' },
]

export const MEMBER_JOURNEY = [
  { step: '1', title: 'Join', text: 'Meet the community and share what you want to learn or build.' },
  { step: '2', title: 'Learn the basics', text: 'Complete core learning through workshops and peer groups.' },
  { step: '3', title: 'Choose a focus', text: 'Pick a specialization that fits your interests and strengths.' },
  { step: '4', title: 'Build in a team', text: 'Take a role on a real project and see it through.' },
  { step: '5', title: 'Show and improve', text: 'Present your work, take feedback, and try it with real users.' },
  { step: '6', title: 'Give back', text: 'Help newer members through their first steps.' },
]

export const MEMBER_OFFERINGS = [
  { title: 'Guided learning', text: 'Clear paths from basics to specialization with checkpoints.' },
  { title: 'Workshops', text: 'Hands-on sessions on tools and skills you can use right away.' },
  { title: 'Project-building sessions', text: 'Set time for teams to build, test, and fix together.' },
  { title: 'Industry mentor support', text: 'Guidance from working professionals on blockers and careers.' },
  { title: 'Interview & presentation prep', text: 'Mock interviews, resume reviews, and demo practice.' },
  { title: 'Shared resources', text: 'Learning material, tools, and opportunities open to everyone.' },
  { title: 'Peer support', text: 'Small groups where members learn together and get unstuck.' },
  { title: 'Real projects', text: 'A team, a defined role, and a problem worth solving.' },
  { title: 'Hackathon support', text: 'Help with team formation, preparation, and technical blockers.' },
  { title: 'Open feedback', text: 'Constructive project reviews on what works and what to improve.' },
  { title: 'Proof of work', text: 'A lasting record of what you built, learned, and contributed.' },
  { title: 'A real network', text: 'Engineers, designers, and founders to learn from and build with.' },
]

export const WORKING_RULES = [
  { number: '01', title: 'Understand the problem before building', text: 'Spend time framing what actually needs solving before jumping into code or slides.' },
  { number: '02', title: 'Say early when you are stuck', text: 'Silence slows teams down. Raising blockers early lets peers and mentors help.' },
  { number: '03', title: 'Keep notes so others can continue', text: 'Document decisions, setup steps, and progress so teammates can pick up smoothly.' },
  { number: '04', title: 'Give feedback on the work, not the person', text: 'Critique ideas and prototypes kindly and specifically so everyone improves.' },
]

export const COMMUNITY_ROLES = [
  { role: 'Community Lead', description: 'Sets direction and keeps everyone aligned.', tone: 'amber' as const },
  { role: 'Learning Lead', description: 'Plans training, workshops, and the learning path.', tone: 'cyan' as const },
  { role: 'Projects & Tech Lead', description: 'Guides project teams and looks after tools.', tone: 'green' as const },
  { role: 'Design Lead', description: 'Guides product design and the community’s visual identity.', tone: 'cyan' as const },
  { role: 'Events Lead', description: 'Runs hackathons and community events.', tone: 'terracotta' as const },
  { role: 'Outreach & Media Lead', description: 'Shares our work and brings in members and partners.', tone: 'green' as const },
  { role: 'Operations Lead', description: 'Handles schedules, resources, and member support.', tone: 'cyan' as const },
  { role: 'Industry Mentors', description: 'Advise teams and support career growth.', tone: 'amber' as const },
  { role: 'Members & Project Teams', description: 'Learn, build, and help each other grow.', tone: 'amber' as const },
]

export const CONTACT_LEADS = [
  {
    name: 'Utkarsh Shakya',
    role: 'Community Management Lead',
    focus: 'For more information about the community, partnerships, and general inquiries.',
  },
  {
    name: 'Abhishek Pratap Singh',
    role: 'Growth and Community Lead',
    focus: 'For joining The Next Wave, growth initiatives, and collaboration opportunities.',
  },
]

export const COLLABORATION_WAYS = [
  { number: '01', title: 'Run a workshop or training session', text: 'Co-lead a hands-on session to teach practical tools and concepts.' },
  { number: '02', title: 'Co-host a hackathon or event', text: 'Bring communities and colleges together to build under real deadlines.' },
  { number: '03', title: 'Bring a real problem statement', text: 'Give our multidisciplinary teams a genuine challenge to prototype and solve.' },
  { number: '04', title: 'Mentor members or share resources', text: 'Advise student builders, review projects, and share curated guides.' },
  { number: '05', title: 'Build a project jointly', text: 'Partner with our teams on open-source software, hardware, or ventures.' },
]

/**
 * Fill in real, verified URLs/email here before wide public launch.
 * Empty fields are hidden automatically across Footer, Collaborate, and Legal pages.
 */
export const COMMUNITY_LINKS = {
  email: 'next.waveteam00@gmail.com',
  discord: '',
  whatsapp: '',
  github: '',
  linkedin: '',
}

export function getActiveCommunityChannels(): { label: string; href: string }[] {
  const entries: { label: string; value: string; isEmail?: boolean }[] = [
    { label: 'Discord', value: COMMUNITY_LINKS.discord },
    { label: 'WhatsApp', value: COMMUNITY_LINKS.whatsapp },
    { label: 'GitHub', value: COMMUNITY_LINKS.github },
    { label: 'LinkedIn', value: COMMUNITY_LINKS.linkedin },
    { label: 'Email', value: COMMUNITY_LINKS.email, isEmail: true },
  ]
  return entries
    .map((entry) => {
      const trimmed = entry.value.trim()
      if (!trimmed) return null
      if (entry.isEmail) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
          ? { label: entry.label, href: `mailto:${trimmed}` }
          : null
      }
      try {
        const parsed = new URL(trimmed)
        return parsed.protocol === 'https:' || parsed.protocol === 'http:'
          ? { label: entry.label, href: trimmed }
          : null
      } catch {
        return null
      }
    })
    .filter((item): item is { label: string; href: string } => item !== null)
}
