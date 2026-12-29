# Phase 5 — Community Activation & Soft Launch Plan (First 20–50 Members)

**Target Cohort:** 20–50 real students, beginners, independent learners, and builders  
**Core Principle:** Depth of participation beats raw sign-up count. Every new member should complete **one meaningful action** within their first 7 days.

---

## 1. Invitation & Wave Rollout Strategy

Instead of dumping a link publicly on day one, invite in **3 controlled waves**:

| Wave | Size | Who | Goal |
|---|---|---|---|
| **Wave 0 (Core)** | 3–5 | Utkarsh, Abhishek, and 2–3 founding builders | Publish real profiles, 3–5 projects, 1 welcome thread, 1 live event |
| **Wave 1 (Founding Cohort)** | 10–15 | Trusted college peers, hackathon teammates, active learners | Validate sign-up emails, mobile UX, profile publishing, and first discussion replies |
| **Wave 2 (Soft Launch)** | 20–30 | Warm referrals from Wave 1, Discord/WhatsApp groups, campus clubs | Run first real community sprint/event and collect structured feedback |

---

## 2. First-7-Days Member Onboarding Checklist

Send every new member a short welcome message guiding them through these 5 simple steps:

1. **Create & confirm account** (`/signup` → check spam folder if email delayed).
2. **Publish your profile** (`/profile/edit`) — name, role, bio, 3–5 skills, and real GitHub/LinkedIn link (avatar optional).
3. **Join 1–2 topic communities** (`/community`) — e.g., Web Dev, AI & ML, Competitive Programming, Open Source.
4. **Say hi & share one goal** — reply to the pinned *"Introduce Yourself"* thread in `/community` (what you're learning or want to build).
5. **Take one real build step:**
   - Either share **1 existing project** (even a small prototype!) with fair team credit, **OR**
   - RSVP to the kickoff event on `/events`, **OR**
   - Save 1 roadmap resource on `/learn` (e.g., Striver’s A2Z DSA Sheet).

### Welcome Message Template (Adapt Before Sending)
> Welcome to **The Next Wave** — *Learn. Build. Connect. Grow.*
> We're a small, active engineering community focused on real projects and peer learning (not just scrolling).
>
> **Your 5-minute start:**
> 1. Sign up & confirm your email at `<PRODUCTION_URL>/signup`
> 2. Publish your profile at `/profile/edit`
> 3. Reply to the pinned intro post on `/community` — share what you're learning or building!
> 4. RSVP to our kickoff sprint on `/events`
>
> Stuck or spotted a bug? Reply here or message Utkarsh / Abhishek directly.

### Community Guidelines Reinforcement
- Link `/guidelines` directly in the welcome post and event kickoff.
- Remind members gently of the 4 working rules: *frame the problem first, raise blockers early, keep notes, critique work (not people)*.

---

## 3. Initial Real Community Event / Build Sprint

Run **one real, beginner-friendly event** during Wave 2 using existing platform features (no new features needed!):

### Concept: *"Next Wave Weekend Build Sprint #1"* (48–72 hours or 2-hour live kickoff + async weekend build)
- **Where it runs:**
  - **Event listing & RSVPs:** Publish on `/events` via `/admin` → *Events & Resources* (`Going` / `Interested` + `.ics` calendar export).
  - **Team formation thread:** Create a post in `/community` (*"Sprint #1 — Drop your skill & find a team!"*) and link its UUID into `events.discussion_post_id` so `/events` links straight to it.
  - **Project showcase:** Every team adds their project on `/profile/edit#projects` (status `building` → `completed`, real team credits, optional timeline updates on `/projects/:id`).
  - **Follow-up:** Share a short recap post in `/community` celebrating shipped prototypes and linking every team's `/projects/:id`.
- **Suggested Beginner-Friendly Prompts:**
  - *Build one tiny tool that solves an everyday student/developer annoyance.*
  - *Ship a clean, accessible landing page or mini-app using a skill you're learning this month.*
  - *Fix one real open-source issue or write a beginner-friendly guide and demo it.*

---

## 4. Feedback Collection & Prioritization Framework

### How to Collect Feedback (Lightweight, Zero Extra Infra)
- Create a dedicated pinned thread in `/community`: *"Feedback, Bugs & Ideas (Soft Launch)"*.
- Optionally pair with a short 5-question anonymous form (Google Form / Notion Form) shared after Sprint #1 covering:
  1. Sign-up & email confirmation friction (1–5)
  2. Clarity of homepage & navigation (1–5)
  3. Mobile experience at phone width (1–5)
  4. Most useful feature so far + 1 thing that confused you or broke
  5. What would make you come back next week?

### Prioritization Matrix (Do NOT Build Every Request!)
| Priority | Criteria | Action |
|---|---|---|
| **P0 — Fix Immediately** | Blocks login, loses user data, security/privacy leak, broken page | Fix & ship ASAP |
| **P1 — Next Sprint** | Repeated friction hit by ≥3 real members in a core flow (profile, community, events, projects) | Add to next iteration |
| **P2 — Backlog** | Nice-to-have improvement requested by 1–2 members | Track in GitHub Issues; re-evaluate after 30 days |
| **Won't Build Yet** | Scope creep (chat, video calls, full LMS, payments, AI chatbot, microservices) | Politely defer until real scale justifies it |

---

## 5. Weekly Community Rhythm (Keeping It Alive Without Burnout)
- **Monday:** Short pinned prompt or 1 curated opportunity/resource spotlight (`/opportunities` or `/learn`).
- **Wednesday:** *"What are you building / stuck on?"* check-in reply thread in `/community`.
- **Weekend:** Async demo share or bi-weekly live build/feedback session (`/events`).
- **Daily (5 min by leads):** Check `/admin` → *Reports* and *Verification Queue* + welcome every new intro post within 24 hours.
