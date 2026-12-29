export type WarmupQuestion = {
  id: string
  topic: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export const WARMUP_QUESTIONS: WarmupQuestion[] = [
  {
    id: 'w1',
    topic: 'Complexity',
    prompt: 'What is the worst-case time complexity of binary search on a sorted array of n elements?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    correctIndex: 1,
    explanation: 'Each comparison halves the remaining search space, taking at most ⌈log₂(n)⌉ steps.',
  },
  {
    id: 'w2',
    topic: 'Probability',
    prompt: 'In a room of 23 people, roughly what is the chance at least two share a birthday?',
    options: ['About 12%', 'About 25%', 'About 51%', 'About 78%'],
    correctIndex: 2,
    explanation: 'The classic birthday paradox: 1 − (365/365 × 364/365 × … × 343/365) ≈ 50.7%.',
  },
  {
    id: 'w3',
    topic: 'Web & HTTP',
    prompt: 'Which HTTP status code means the request succeeded and a new resource was created?',
    options: ['200 OK', '201 Created', '204 No Content', '304 Not Modified'],
    correctIndex: 1,
    explanation: '201 Created confirms that the request resulted in one or more new resources.',
  },
  {
    id: 'w4',
    topic: 'DSA',
    prompt: 'Which data structure is best suited for Breadth-First Search (BFS) on a graph?',
    options: ['Stack (LIFO)', 'Queue (FIFO)', 'Min-Heap', 'Trie'],
    correctIndex: 1,
    explanation: 'A FIFO queue explores all vertices at distance d before moving to distance d + 1.',
  },
  {
    id: 'w5',
    topic: 'Git',
    prompt: 'Which command reverses a commit safely on a shared branch by creating a new inverse commit?',
    options: ['git reset --hard', 'git push --force', 'git revert', 'git clean -fd'],
    correctIndex: 2,
    explanation: 'git revert preserves shared history while undoing the changes introduced by a commit.',
  },
  {
    id: 'w6',
    topic: 'Databases',
    prompt: 'In PostgreSQL, which index type is commonly used for full-text search (tsvector) and array containment?',
    options: ['Hash', 'GIN', 'BRIN', 'B-Tree'],
    correctIndex: 1,
    explanation: 'GIN (Generalized Inverted Index) maps composite elements like lexemes to rows.',
  },
  {
    id: 'w7',
    topic: 'Security',
    prompt: 'Why should untrusted SVG file uploads be blocked or sanitized in public image buckets?',
    options: [
      'SVGs cannot scale properly',
      'SVGs can embed executable JavaScript (XSS)',
      'SVGs break HTTPS certificates',
      'SVGs always exceed 5 MB',
    ],
    correctIndex: 1,
    explanation: 'SVG is an XML format that supports <script> and event handlers, enabling stored XSS if served inline.',
  },
  {
    id: 'w8',
    topic: 'Systems',
    prompt: 'How many distinct values can be represented by a single unsigned 8-bit byte?',
    options: ['128', '255', '256', '512'],
    correctIndex: 2,
    explanation: 'An 8-bit byte has 2⁸ = 256 possible patterns (values 0 through 255).',
  },
  {
    id: 'w9',
    topic: 'Algorithms',
    prompt: 'What is the value of the 8th Fibonacci number (starting F₀ = 0, F₁ = 1)?',
    options: ['13', '21', '34', '55'],
    correctIndex: 1,
    explanation: 'Sequence: 0, 1, 1, 2, 3, 5, 8, 13, 21 — so F₈ = 21.',
  },
  {
    id: 'w10',
    topic: 'Networking',
    prompt: 'Which protocol translates human-readable domain names like pclub.in into IP addresses?',
    options: ['DHCP', 'ARP', 'DNS', 'SMTP'],
    correctIndex: 2,
    explanation: 'DNS (Domain Name System) resolves domain names to IP records.',
  },
]

export function getDailyWarmupIndex(date = new Date()): number {
  const daysSinceEpoch = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000,
  )
  return Math.abs(daysSinceEpoch) % WARMUP_QUESTIONS.length
}

export function getTodayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}
