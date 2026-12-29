-- Add General / None (default) and essential community-wide spaces to public.communities.
-- Additive and idempotent: keeps existing community IDs and slugs intact.

update public.communities
set sort_order = sort_order + 1
where slug in (
  'ai-ml', 'web-dev', 'app-dev', 'cybersecurity', 'data-science',
  'competitive-programming', 'robotics-iot', 'open-source',
  'electronics-hardware', 'entrepreneurship'
)
  and sort_order between 1 and 10;

insert into public.communities (slug, name, description, sort_order, is_active)
values
  (
    'general',
    'General / None',
    'Open discussions, quick thoughts, and posts that do not fit a single topic.',
    0,
    true
  ),
  (
    'introductions',
    'Introductions',
    'Say hello, share what you are learning or building, and meet the community.',
    1,
    true
  ),
  (
    'ui-ux-design',
    'UI/UX & Design',
    'Product design, Figma, portfolios, accessibility, and storytelling.',
    12,
    true
  ),
  (
    'cloud-devops',
    'Cloud & DevOps',
    'Linux, Docker, CI/CD, deployments, and infrastructure.',
    13,
    true
  ),
  (
    'hackathons-teams',
    'Hackathons & Teams',
    'Find teammates, pitch ideas, prep demos, and collaborate on sprints.',
    14,
    true
  ),
  (
    'careers-help',
    'Careers & Help',
    'Resumes, internships, interviews, roadmaps, and getting unstuck.',
    15,
    true
  ),
  (
    'resources-opportunities',
    'Resources & Opportunities',
    'Useful free guides, tools, fellowships, and open calls.',
    16,
    true
  ),
  (
    'feedback-suggestions',
    'Feedback & Suggestions',
    'Bug reports, feature ideas, and ways to improve The Next Wave.',
    17,
    true
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = true;
