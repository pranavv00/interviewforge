import type { BehavioralQuestion } from "./types";

export const BEHAVIORAL_QUESTIONS: BehavioralQuestion[] = [
  // ownership (4)
  {
    id: "own-unassigned-problem",
    question: "Tell me about a time you noticed a recurring production or team problem that nobody had assigned to you and took it upon yourself to fix it.",
    competency: "ownership",
    probing: "Probes whether you act like an owner beyond ticket boundaries, quantify the systemic cost, and prevent recurrence rather than applying a one-off patch.",
  },
  {
    id: "own-dropped-ball-recovery",
    question: "Describe a situation where a handoff between teams broke down and a commitment was at risk of slipping. What did you do?",
    competency: "ownership",
    probing: "Tests whether you step in to close gaps without finger-pointing and establish clearer interfaces or accountability afterward.",
  },
  {
    id: "own-production-incident",
    question: "Walk me through the highest-severity production incident you owned end-to-end, from detection through postmortem follow-ups.",
    competency: "ownership",
    probing: "Evaluates composure under pressure, triage discipline, stakeholder communication, and whether your postmortem actions actually hardened the system.",
  },
  {
    id: "own-tech-debt-paydown",
    question: "Tell me about a piece of legacy code or operational toil you inherited and decided to systematically clean up.",
    competency: "ownership",
    probing: "Checks if you tie refactoring to concrete reliability or velocity gains rather than rewriting code purely for aesthetic preference.",
  },

  // conflict (4)
  {
    id: "conf-architecture-disagreement",
    question: "Tell me about a strong technical disagreement you had with a senior peer or staff engineer over an architecture decision. How did you resolve it?",
    competency: "conflict",
    probing: "Measures whether you debate with data, prototypes, and trade-offs instead of ego, and maintain trust afterward.",
  },
  {
    id: "conf-code-review-friction",
    question: "Describe a time a code review became tense or stalled because you and another engineer had different standards for quality or scope.",
    competency: "conflict",
    probing: "Probes your emotional intelligence, ability to separate blocking correctness issues from style preferences, and willingness to move heated threads to a live discussion.",
  },
  {
    id: "conf-cross-team-priority",
    question: "Tell me about a conflict with a partner team (such as product, security, or platform) over timelines or requirements.",
    competency: "conflict",
    probing: "Tests whether you uncover the underlying constraint behind the other team's stance and negotiate an option that preserves both goals.",
  },
  {
    id: "conf-teammate-underdelivering",
    question: "Have you ever worked closely with a teammate who was missing commitments or bypassing team agreements? How did you handle it?",
    competency: "conflict",
    probing: "Assesses direct, respectful peer feedback skills before escalating unnecessarily or silently redoing their work.",
  },

  // failure (4)
  {
    id: "fail-bad-technical-bet",
    question: "Tell me about a technical decision or design you championed that turned out to be wrong in production.",
    competency: "failure",
    probing: "Looks for candid self-awareness, fast recognition of the mistake without defensiveness, and concrete changes to how you evaluate future designs.",
  },
  {
    id: "fail-missed-deadline",
    question: "Describe a project where you significantly underestimated the effort and missed an important milestone.",
    competency: "failure",
    probing: "Examines when you spotted the slip, how early you communicated revised expectations, and what estimation blind spot you corrected.",
  },
  {
    id: "fail-shipped-regression",
    question: "Walk me through a bug or outage your change introduced to users. What happened and what changed in your workflow afterward?",
    competency: "failure",
    probing: "Evaluates blameless accountability and whether you fixed the test gap, rollout gate, or observability blind spot that allowed the bug through.",
  },
  {
    id: "fail-unnecessary-complexity",
    question: "Tell me about a time you over-engineered a solution and later had to simplify or unwind it.",
    competency: "failure",
    probing: "Tests engineering maturity: recognizing premature abstraction or operational overhead early and having the humility to tear it down.",
  },

  // leadership (4)
  {
    id: "lead-aligned-skeptics",
    question: "Describe a time you drove adoption of a new engineering practice, tool, or migration across engineers who were initially skeptical.",
    competency: "leadership",
    probing: "Probes influence without formal authority: listening to objections, proving value on a small pilot, and lowering friction for adopters.",
  },
  {
    id: "lead-unclear-crisis",
    question: "Tell me about a time you stepped up to coordinate a group response when there was no clear leader in the room.",
    competency: "leadership",
    probing: "Evaluates how you assign clear roles, synthesize conflicting signals, and keep communication structured when stakes are high.",
  },
  {
    id: "lead-multi-quarter-project",
    question: "Tell me about the most complex multi-person technical project you led from proposal to launch.",
    competency: "leadership",
    probing: "Tests milestone decomposition, risk de-risking, unblocking teammates, and balancing architectural coherence with delivery pace.",
  },
  {
    id: "lead-raised-the-bar",
    question: "Give an example of a standard or mechanism you introduced that meaningfully improved your team's engineering quality or speed.",
    competency: "leadership",
    probing: "Checks whether you create durable leverage (runbooks, CI checks, evals, design templates) rather than relying on heroics.",
  },

  // ambiguity (3)
  {
    id: "amb-vague-product-ask",
    question: "Tell me about a project where the initial problem statement was vague or kept shifting mid-flight. How did you create structure?",
    competency: "ambiguity",
    probing: "Tests how you frame hypotheses, define measurable success criteria early, and isolate reversible two-way-door decisions.",
  },
  {
    id: "amb-unfamiliar-domain",
    question: "Describe a time you had to build or debug something in a domain or codebase completely unfamiliar to you under time pressure.",
    competency: "ambiguity",
    probing: "Probes systematic investigation habits—reading telemetry, writing minimal reproducers, and asking targeted questions to domain experts.",
  },
  {
    id: "amb-conflicting-stakeholders",
    question: "Tell me about a time different stakeholders gave you contradictory requirements for the same system.",
    competency: "ambiguity",
    probing: "Assesses your ability to surface hidden trade-offs, get decision-makers aligned on one priority order, and document the agreed scope.",
  },

  // impact (3)
  {
    id: "imp-highest-leverage-win",
    question: "What is the single highest-impact engineering change you made in the last two years, and how did you measure its outcome?",
    competency: "impact",
    probing: "Checks whether you connect technical execution to real business, reliability, latency, or developer-productivity metrics.",
  },
  {
    id: "imp-performance-cost-win",
    question: "Tell me about a bottleneck or cost problem you diagnosed and solved with a surprisingly simple or targeted change.",
    competency: "impact",
    probing: "Tests profiling-first discipline and engineering judgment—choosing the small, high-leverage fix over a sprawling rewrite.",
  },
  {
    id: "imp-prevented-future-pain",
    question: "Describe a proactive investment or architectural change that prevented a major scaling or reliability problem before users felt it.",
    competency: "impact",
    probing: "Evaluates forward-looking judgment: spotting trajectory trends in metrics and making the business case for preventive work.",
  },

  // collaboration (3)
  {
    id: "col-cross-functional-launch",
    question: "Tell me about a launch that depended heavily on non-engineering partners (design, data, legal, or support). How did you keep everyone aligned?",
    competency: "collaboration",
    probing: "Probes whether you translate technical constraints into clear user or schedule trade-offs and spot integration blockers early.",
  },
  {
    id: "col-remote-async-coordination",
    question: "Describe how you successfully collaborated across time zones or distributed teams on a tightly coupled deliverable.",
    competency: "collaboration",
    probing: "Tests written communication clarity, explicit API/interface contracts, and reducing synchronous round-trips.",
  },
  {
    id: "col-absorbed-unpopular-work",
    question: "Tell me about a time you shared or took on unglamorous glue work so the wider team could ship on schedule.",
    competency: "collaboration",
    probing: "Measures team-first mindset versus credit-chasing, while still ensuring glue work stays visible and sustainable.",
  },

  // customer-focus (3)
  {
    id: "cust-changed-roadmap-from-feedback",
    question: "Tell me about a time direct user behavior or customer feedback convinced you to change what you were building.",
    competency: "customer-focus",
    probing: "Probes whether you start from real user pain and observe actual usage rather than falling in love with your own technical plan.",
  },
  {
    id: "cust-unblocked-key-customer",
    question: "Describe a time you went beyond standard support to diagnose and solve a tricky problem for an internal or external customer.",
    competency: "customer-focus",
    probing: "Checks empathy, urgency on user-facing pain, and whether you generalized the fix so future users benefit too.",
  },
  {
    id: "cust-pushed-back-for-ux",
    question: "Give an example of when you pushed back on a technically convenient shortcut because it would hurt the user experience.",
    competency: "customer-focus",
    probing: "Evaluates judgment in balancing engineering speed against real usability, latency, or trust impact for end users.",
  },

  // learning (3)
  {
    id: "lrn-harsh-feedback",
    question: "Tell me about the toughest piece of critical feedback you received from a peer or manager. How did you respond?",
    competency: "learning",
    probing: "Tests ego resilience, concrete behavioral follow-through, and genuine growth rather than cosmetic agreement.",
  },
  {
    id: "lrn-new-technology-ramp",
    question: "Describe how you ramped up on a fundamentally new paradigm or technology (for example, distributed consensus or LLM evals) and applied it safely.",
    competency: "learning",
    probing: "Checks structured learning habits: separating hype from fundamentals, testing failure modes in a sandbox, and sharing learnings.",
  },
  {
    id: "lrn-changed-strong-opinion",
    question: "Tell me about an engineering belief you held strongly for years that evidence forced you to revise.",
    competency: "learning",
    probing: "Probes intellectual honesty and adaptability—whether you update mental models as scale, tooling, or context shifts.",
  },

  // prioritization (3)
  {
    id: "pri-cut-scope-to-ship",
    question: "Tell me about a time you had to cut scope aggressively to hit a non-negotiable launch window. How did you decide what stayed?",
    competency: "prioritization",
    probing: "Tests ruthless focus on core user value, protecting correctness/security invariants while deferring polish cleanly.",
  },
  {
    id: "pri-competing-urgent-asks",
    question: "Describe a week when multiple urgent requests (an outage follow-up, a feature deadline, and a partner blocker) collided. How did you triage?",
    competency: "prioritization",
    probing: "Evaluates transparent trade-off communication with stakeholders and systematic impact-vs-urgency decision-making.",
  },
  {
    id: "pri-said-no-to-feature",
    question: "Tell me about a feature or optimization request you pushed back on or killed because the cost outweighed the value.",
    competency: "prioritization",
    probing: "Checks whether you evaluate ongoing maintenance burden and opportunity cost, not just initial build effort.",
  },

  // disagree-and-commit (3)
  {
    id: "dac-backed-team-decision",
    question: "Tell me about a time the team chose a direction you disagreed with. How did you handle execution afterward?",
    competency: "disagree-and-commit",
    probing: "Tests whether you voice risks clearly before the decision, then commit wholeheartedly to making the chosen path succeed without passive resistance.",
  },
  {
    id: "dac-escalated-with-guardrails",
    question: "Describe a decision you disagreed with where you committed anyway, while putting metrics or rollback plans in place to watch your concern.",
    competency: "disagree-and-commit",
    probing: "Probes mature execution: supporting the call constructively while instrumenting objective signals to catch risks early.",
  },
  {
    id: "dac-knew-when-not-to-die-on-hill",
    question: "Tell me about a disagreement where you intentionally conceded early because the decision wasn't worth slowing the team down.",
    competency: "disagree-and-commit",
    probing: "Evaluates calibration between reversible low-stakes choices and irreversible architectural bets.",
  },

  // mentoring (3)
  {
    id: "mnt-grew-junior-engineer",
    question: "Tell me about a junior or onboarding engineer you mentored who grew noticeably under your guidance. What specifically did you do?",
    competency: "mentoring",
    probing: "Tests whether you teach how to debug and reason through trade-offs instead of simply dictating answers or taking over their keyboard.",
  },
  {
    id: "mnt-let-them-struggle-safely",
    question: "Describe a time you held back from fixing a teammate's approach yourself so they could learn through ownership.",
    competency: "mentoring",
    probing: "Probes patience, psychological safety, and knowing how to bound risk while letting someone else drive.",
  },
  {
    id: "mnt-onboarding-scale",
    question: "How have you improved onboarding or knowledge sharing so new engineers become productive faster without constant hand-holding?",
    competency: "mentoring",
    probing: "Looks for scalable mentorship artifacts—architecture docs, starter tasks, pairing checklists—that raise the whole team's floor.",
  },
];
