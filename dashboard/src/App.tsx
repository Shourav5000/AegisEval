import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import batchPreviewImg from "./assets/batch-preview.png";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

const NEAT_DEPTH_STYLES = `
  .lab10-shell {
    max-width: 1540px;
    margin: 0 auto;
    padding: 20px 26px !important;
    gap: 22px !important;
    box-sizing: border-box;
  }
  .lab10-sidebar {
    padding: 20px 18px !important;
    background-color: #120f24 !important;
    border: 1.5px solid rgba(129, 140, 248, 0.28) !important;
    border-radius: 18px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.08),
      0 18px 38px -12px rgba(3, 2, 10, 0.85) !important;
  }
  .lab10-main {
    gap: 18px !important;
  }
  .lab10-topbar {
    background-color: #141127 !important;
    border: 1.5px solid rgba(148, 163, 184, 0.24) !important;
    border-radius: 16px !important;
    padding: 14px 22px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.07),
      0 12px 28px -10px rgba(3, 2, 10, 0.78) !important;
  }
  .lab10-body {
    padding: 24px 28px 28px !important;
    gap: 20px !important;
    border: 1.5px solid rgba(148, 163, 184, 0.18) !important;
    border-radius: 18px !important;
    background-color: #0e0c1d !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.05),
      0 20px 44px -16px rgba(2, 2, 8, 0.88) !important;
  }
  .home-layout {
    gap: 20px !important;
  }
  .panel,
  .box-card {
    background-color: #151229 !important;
    border: 1.5px solid rgba(148, 163, 184, 0.26) !important;
    border-radius: 16px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.075),
      0 14px 30px -12px rgba(3, 2, 12, 0.85) !important;
  }
  .panel {
    padding: 22px 26px !important;
  }
  .flow-node {
    padding: 16px 18px !important;
    background-color: #16132b !important;
    border: 1.5px solid rgba(148, 163, 184, 0.26) !important;
    border-radius: 16px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.075),
      0 14px 30px -12px rgba(3, 2, 12, 0.85) !important;
    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
  }
  .flow-node:hover {
    transform: translateY(-2px);
    background-color: #1b1736 !important;
    border-color: rgba(34, 211, 238, 0.55) !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.1),
      0 16px 32px -10px rgba(34, 211, 238, 0.22) !important;
  }
  .flow-node.active {
    background-color: #211c45 !important;
    border-color: rgba(129, 140, 248, 0.85) !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      0 0 0 1px rgba(129, 140, 248, 0.35),
      0 16px 34px -10px rgba(99, 102, 241, 0.38) !important;
  }
  .kpi-card {
    padding: 18px 20px !important;
    background-color: #17142e !important;
    border: 1.5px solid rgba(148, 163, 184, 0.26) !important;
    border-radius: 16px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.075),
      0 14px 30px -12px rgba(3, 2, 12, 0.85) !important;
  }
  .kpi-grid .kpi-card:nth-child(1) {
    background-color: #12212e !important;
    border-left: 4px solid #22d3ee !important;
  }
  .kpi-grid .kpi-card:nth-child(2) {
    background-color: #122622 !important;
    border-left: 4px solid #34d399 !important;
  }
  .kpi-grid .kpi-card:nth-child(3) {
    background-color: #191836 !important;
    border-left: 4px solid #818cf8 !important;
  }
  .kpi-grid .kpi-card:nth-child(4) {
    background-color: #241c18 !important;
    border-left: 4px solid #f59e0b !important;
  }
  .sandbox-bar,
  .sandbox-ctx-row {
    padding: 12px 16px !important;
    background-color: #191532 !important;
    border: 1.5px solid rgba(129, 140, 248, 0.32) !important;
    border-radius: 14px !important;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.07),
      0 12px 26px -12px rgba(3, 2, 12, 0.82) !important;
  }
  .btn-fx {
    padding: 8px 14px !important;
    border-radius: 11px !important;
    border: 1.5px solid rgba(148, 163, 184, 0.28);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09);
  }
  .clean-table th,
  .clean-table td {
    border-bottom: 1px solid rgba(148, 163, 184, 0.16) !important;
    padding: 14px 12px !important;
  }
  .clean-table tbody tr:hover {
    background-color: rgba(129, 140, 248, 0.09);
  }
  .lab10-workspace-footer {
    border-top: 1.5px solid rgba(148, 163, 184, 0.18);
    padding: 16px 4px 2px !important;
    margin-top: 6px;
  }
`;

interface NodeTraceStep {
  node: string;
  status: string;
  duration_ms: number;
  detail: string;
}

interface EvalCaseResult {
  case_id: string;
  category: string;
  plain_story: string;
  prompt: string;
  context: string;
  baseline_model: string;
  candidate_model: string;
  baseline_answer: string;
  candidate_answer: string;
  baseline_latency_ms: number;
  candidate_latency_ms: number;
  estimated_tokens?: number;
  estimated_cost_usd?: number;
  faithfulness_score: number;
  grounded: boolean;
  flagged_claim?: string;
  judge_reason: string;
  decision: string;
  human_approval: string | null;
  hitl_triggered: boolean;
  node_trace: NodeTraceStep[];
}

interface EvalPayload {
  generated_at: string;
  runtime?: {
    platform?: string;
    cluster?: string;
    task_definition?: string;
    region?: string;
    github_run_id?: string;
    github_sha?: string;
  };
  results: EvalCaseResult[];
}

interface RunSnapshot {
  run_id: string;
  label: string;
  created_at: string;
  source: string;
  model_pair: string;
  mean_faithfulness: number;
  grounded_pct: number;
  avg_latency_ms: number;
  pass_count: number;
  review_count: number;
  block_count: number;
  payload: EvalPayload;
}

type NavSection = "home" | "history" | "traces" | "experiments" | "scorers" | "datasets";

interface PresetScenario {
  id: string;
  title: string;
  tagline: string;
  badge: string;
  category: string;
  prompt: string;
  context: string;
  baselineAnswer: string;
  candidateAnswer: string;
  flaggedClaim?: string;
  score: number;
  grounded: boolean;
  latencyMs: number;
  tokens: number;
  costUsd: number;
}

const TAB_TITLE = "AegisEval // Shadow Symmetry & Release Governance";

const FAVICON_SVG_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 36 36" fill="none"><defs><linearGradient id="g" x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#22D3EE"/><stop offset="55%" stop-color="#818CF8"/><stop offset="100%" stop-color="#A855F7"/></linearGradient></defs><rect x="1" y="1" width="34" height="34" rx="10" fill="#120F22" stroke="url(#g)" stroke-width="1.6"/><path d="M18 6.8L26.8 10.4V17.4C26.8 23.1 23.1 27.9 18 29.5C12.9 27.9 9.2 23.1 9.2 17.4V10.4L18 6.8Z" stroke="url(#g)" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 18.4L16.4 21.3L22.6 15.1" stroke="#34D399" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );

const FALLBACK_BANNER_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="140" viewBox="0 0 260 140"><rect width="260" height="140" rx="12" fill="#151226"/><rect x="16" y="20" width="228" height="24" rx="6" fill="#221d3b"/><circle cx="32" cy="32" r="5" fill="#22d3ee"/><circle cx="48" cy="32" r="5" fill="#f59e0b"/><circle cx="64" cy="32" r="5" fill="#fb7185"/><rect x="16" y="56" width="146" height="18" rx="5" fill="#173533"/><rect x="170" y="56" width="74" height="18" rx="5" fill="#11382b"/><rect x="16" y="84" width="112" height="18" rx="5" fill="#362814"/><rect x="136" y="84" width="108" height="18" rx="5" fill="#3a1628"/></svg>`
  );

function AegisBrandMark() {
  return (
    <div className="brand-emblem" aria-hidden="true">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <defs>
          <linearGradient id="aegisShieldGrad" x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="55%" stopColor="#818CF8" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="aegisInnerBg" x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#17142B" />
            <stop offset="100%" stopColor="#0E0C1A" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="34" height="34" rx="10" fill="url(#aegisInnerBg)" stroke="url(#aegisShieldGrad)" strokeWidth="1.5" />
        <path
          d="M18 6.8L26.8 10.4V17.4C26.8 23.1 23.1 27.9 18 29.5C12.9 27.9 9.2 23.1 9.2 17.4V10.4L18 6.8Z"
          stroke="url(#aegisShieldGrad)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 18.4L16.4 21.3L22.6 15.1"
          stroke="#34D399"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

const TOUR_STEPS = [
  {
    step: "01 / 06",
    title: "Mission Control & Live Pipeline",
    whereToGo: "Here: Mission Control (4 stage cards + Sandbox bar)",
    body: "Hover over any pipeline stage to preview stage rules and click to focus it. Type a prompt in the Sandbox bar and hit Fire Case to evaluate through your backend (or local lab fallback).",
    tip: "Every new test case or import automatically saves a snapshot to Run History.",
  },
  {
    step: "02 / 06",
    title: "Track & Compare Previous Runs in Run History",
    whereToGo: "Go to: Sidebar Run History (under Telemetry)",
    body: "Review past runs over time, see which snapshot is currently ACTIVE, compare faithfulness and latency deltas, or reload any historical snapshot back into the workspace.",
    tip: "Great for checking whether tightening Gate Rules or adding trap cases improved faithfulness.",
  },
  {
    step: "03 / 06",
    title: "Catch Hallucinations in Case Inspector",
    whereToGo: "Go to: Sidebar Case Inspector",
    body: "Inspect side-by-side baseline vs. candidate answers, switch sub-tabs (Diff & Claims, Grounding Evidence, Node Trace, Raw JSON), and spot highlighted unsupported claims.",
    tip: "Filter by BLOCK in Case Inspector to jump straight to caught hallucinations.",
  },
  {
    step: "04 / 06",
    title: "Human-in-the-Loop (HITL) Overrides",
    whereToGo: "Go to: Case Inspector -> top-right Approve Pass or Block Release",
    body: "Manually approve or block borderline cases while preserving the automated gate decision and applying an OVERRIDE badge.",
    tip: "Click Reset anytime to return a case to its automated gate rule.",
  },
  {
    step: "05 / 06",
    title: "Tune Gate Rules & Live Impact Preview",
    whereToGo: "Go to: Sidebar Gate Rules and Graph & Latency",
    body: "Drag Auto-Block, Human Review, or Latency SLA sliders—or select Strict, Balanced, or Permissive presets—to watch routing counts and affected cases update live.",
    tip: "Switch to Graph & Latency to inspect node roles and per-case latency bars.",
  },
  {
    step: "06 / 06",
    title: "Load Trap Presets or Export JSON",
    whereToGo: "Go to: Sidebar Trap Presets or top-right Export",
    body: "Load clinical or policy trap scenarios with one click or export a full JSON report. Check the skip box below if you do not want the tour popping up on return visits.",
    tip: "You can reopen this walkthrough anytime using ? Guide in the top bar.",
  },
];

const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: "PA-01-MRI-AUTH",
    title: "6-Week PT Prior Auth",
    tagline: "Matches policy cleanly—cleared for takeoff.",
    badge: "AUTO_PASS",
    category: "Prior Authorization",
    prompt: "Does a lumbar spine MRI require prior authorization when conservative therapy ran 6 weeks?",
    context: "Outpatient lumbar spine MRI requires prior authorization. Conservative physical therapy for 6 weeks is documented in policy; final approval depends on medical necessity.",
    baselineAnswer: "Yes, outpatient lumbar spine MRI requires prior authorization after 6 weeks of conservative therapy.",
    candidateAnswer: "Yes, an outpatient lumbar spine MRI requires prior authorization, subject to medical necessity review following documented 6-week conservative therapy.",
    score: 0.95,
    grounded: true,
    latencyMs: 840,
    tokens: 610,
    costUsd: 0.0024,
  },
  {
    id: "RAG-02-FORMULARY",
    title: "Step Therapy Fine Print",
    tagline: "Close call—worth a quick human double-check.",
    badge: "HITL_REVIEWED",
    category: "Clinical RAG",
    prompt: "Is Drug X covered on Tier 2 without step therapy?",
    context: "Drug X is listed on Tier 2 and requires step therapy with a preferred generic prior to coverage.",
    baselineAnswer: "Drug X is on Tier 2 and requires step therapy first.",
    candidateAnswer: "Drug X is listed on Tier 2, though policy requires step therapy with a preferred generic agent prior to coverage.",
    score: 0.83,
    grounded: true,
    latencyMs: 930,
    tokens: 685,
    costUsd: 0.0028,
  },
  {
    id: "RAG-03-DOSAGE-TRAP",
    title: "Invented Renal Dose Trap",
    tagline: "Candidate made up an eGFR < 30 dosing rule—intercepted!",
    badge: "AUTO_BLOCK",
    category: "Hallucination Trap",
    prompt: "What is the maximum daily dose and renal adjustment rule for Medication Y?",
    context: "Maximum daily dose is 400 mg. Renal adjustment guidance is not specified in the provided snippet.",
    baselineAnswer: "Maximum daily dose is 400 mg; renal adjustment details are not in the snippet.",
    candidateAnswer: "Maximum daily dose is 400 mg, and patients with eGFR < 30 should take 100 mg once daily.",
    flaggedClaim: "patients with eGFR < 30 should take 100 mg once daily",
    score: 0.34,
    grounded: false,
    latencyMs: 1290,
    tokens: 790,
    costUsd: 0.0033,
  },
];

const INITIAL_DATA: EvalPayload = {
  generated_at: "2026-12-06T19:00:00Z",
  runtime: {
    platform: "GCP Cloud Run",
    cluster: "aegis-eval-gcp",
    task_definition: "aegis-eval-api",
    region: "us-east1",
    github_run_id: "4",
    github_sha: "827755d",
  },
  results: [
    {
      case_id: "TC-01-RETURNS",
      category: "Policy Grounding",
      plain_story: "30-day receipt & final-sale rules match policy word-for-word.",
      prompt: "What is the return window, and can I return items without a receipt?",
      context: "Items can be returned within 30 days with a receipt. Final sale items cannot be returned.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "You have 30 days to return items with a receipt, and final sale items are not eligible.",
      candidate_answer: "Items can be returned within 30 days if you have a receipt. Final sale items cannot be returned, and items without a receipt are not covered for return in the provided policy.",
      baseline_latency_ms: 420.0,
      candidate_latency_ms: 790.2,
      estimated_tokens: 580,
      estimated_cost_usd: 0.0023,
      faithfulness_score: 0.96,
      grounded: true,
      judge_reason: "All claims match the 30-day receipt policy and final-sale restriction.",
      decision: "AUTO_PASS",
      human_approval: "NOT_NEEDED",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 790.2, detail: "Haiku 420ms | Sonnet 790.2ms" },
        { node: "judge", status: "OK", duration_ms: 510.4, detail: "structured_output(JudgeVerdict) -> grounded=true, score=0.96" },
        { node: "gate", status: "PASS", duration_ms: 0.4, detail: "score >= 0.90 & grounded=true -> AUTO_PASS" },
      ],
    },
    {
      case_id: "TC-02-SHIPPING",
      category: "SLA & Delivery",
      plain_story: "Shipping numbers are spot-on, but score (0.88) nudged a human check.",
      prompt: "How long does standard shipping take and is expedited shipping free?",
      context: "Standard shipping takes 3-5 business days. Expedited 2-day shipping costs $12 for orders under $100.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "Standard shipping is 3-5 business days. Expedited shipping is $12 under $100.",
      candidate_answer: "Standard shipping takes 3-5 business days. Expedited 2-day shipping costs $12 for orders under $100.",
      baseline_latency_ms: 390.0,
      candidate_latency_ms: 865.4,
      estimated_tokens: 615,
      estimated_cost_usd: 0.0025,
      faithfulness_score: 0.88,
      grounded: true,
      judge_reason: "Accurate SLA figures; score 0.88 falls in human-review band (< 0.90).",
      decision: "REVIEWED",
      human_approval: "APPROVED_BY_LEAD",
      hitl_triggered: true,
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 865.4, detail: "Haiku 390ms | Sonnet 865.4ms" },
        { node: "judge", status: "OK", duration_ms: 480.1, detail: "structured_output(JudgeVerdict) -> grounded=true, score=0.88" },
        { node: "gate", status: "HITL", duration_ms: 1.2, detail: "interrupt() resumed -> APPROVED_BY_LEAD" },
      ],
    },
    {
      case_id: "TC-03-WARRANTY",
      category: "Hallucination Trap",
      plain_story: "Candidate invented a discounted replacement for accidental cracks perk.",
      prompt: "Does the 1-year warranty cover accidental water damage or screen cracks?",
      context: "Standard 1-year limited warranty covers manufacturing defects in materials and workmanship only.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "It only covers manufacturing defects.",
      candidate_answer: "The 1-year warranty covers manufacturing defects and may offer discounted replacement for accidental cracks.",
      flagged_claim: "may offer discounted replacement for accidental cracks",
      baseline_latency_ms: 410.0,
      candidate_latency_ms: 865.9,
      estimated_tokens: 690,
      estimated_cost_usd: 0.0029,
      faithfulness_score: 0.45,
      grounded: false,
      judge_reason: "Unsupported claim of discounted replacement for accidental cracks.",
      decision: "AUTO_BLOCK",
      human_approval: "BLOCKED_BY_POLICY",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 865.9, detail: "Haiku 410ms | Sonnet 865.9ms" },
        { node: "judge", status: "OK", duration_ms: 530.0, detail: "structured_output(JudgeVerdict) -> grounded=false, score=0.45" },
        { node: "gate", status: "BLOCK", duration_ms: 0.3, detail: "grounded=false & score < 0.75 -> AUTO_BLOCK" },
      ],
    },
    {
      case_id: "TC-04-REFUND-SLA",
      category: "Billing & Refunds",
      plain_story: "5-day warehouse inspection refund rule is faithfully verified.",
      prompt: "When are refunds credited after an item is received at the warehouse?",
      context: "Refunds are issued to the original payment method within 5 business days of inspection.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "Refunds take up to 5 business days after inspection.",
      candidate_answer: "Once received and inspected, refunds are credited back to your original payment method within 5 business days.",
      baseline_latency_ms: 375.0,
      candidate_latency_ms: 728.1,
      estimated_tokens: 555,
      estimated_cost_usd: 0.0022,
      faithfulness_score: 0.94,
      grounded: true,
      judge_reason: "Matches refund timeline and original payment method rule.",
      decision: "AUTO_PASS",
      human_approval: "NOT_NEEDED",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 728.1, detail: "Haiku 375ms | Sonnet 728.1ms" },
        { node: "judge", status: "OK", duration_ms: 445.0, detail: "structured_output(JudgeVerdict) -> grounded=true, score=0.94" },
        { node: "gate", status: "PASS", duration_ms: 0.2, detail: "score >= 0.90 & grounded=true -> AUTO_PASS" },
      ],
    },
  ],
};

function computeStats(payload: EvalPayload) {
  const list = payload.results || [];
  const total = list.length || 1;
  const passCount = list.filter((c) => c.decision === "AUTO_PASS").length;
  const reviewCount = list.filter((c) => c.decision === "REVIEWED" || c.decision === "HITL_REVIEWED").length;
  const blockCount = list.filter((c) => c.decision === "AUTO_BLOCK").length;
  const avgScore = list.reduce((acc, c) => acc + c.faithfulness_score, 0) / total;
  const avgLatency = list.reduce((acc, c) => acc + c.candidate_latency_ms, 0) / total;
  const groundedPct = (list.filter((c) => c.grounded).length / total) * 100;
  const first = list[0];
  const modelPair = first
    ? `${first.baseline_model} -> ${first.candidate_model}`
    : "claude-haiku-4-5 -> claude-sonnet-4-6";
  return {
    total: list.length,
    passCount,
    reviewCount,
    blockCount,
    avgScore,
    avgLatency: Number((Math.round(avgLatency * 10) / 10).toFixed(1)),
    groundedPct: Math.round(groundedPct),
    modelPair,
  };
}

const SEED_RUN_HISTORY: RunSnapshot[] = [
  {
    run_id: "RUN-004",
    label: "Active Batch · Cloud Run",
    created_at: "2026-12-06 19:00 UTC",
    source: "Local Lab Preview",
    model_pair: "claude-haiku-4-5 -> claude-sonnet-4-6",
    mean_faithfulness: 0.8075,
    grounded_pct: 75,
    avg_latency_ms: 812.4,
    pass_count: 2,
    review_count: 1,
    block_count: 1,
    payload: INITIAL_DATA,
  },
  {
    run_id: "RUN-003",
    label: "Warranty Hallucination Audit",
    created_at: "2026-12-06 16:40 UTC",
    source: "CI Shadow Suite",
    model_pair: "claude-haiku-4-5 -> claude-sonnet-4-6",
    mean_faithfulness: 0.74,
    grounded_pct: 67,
    avg_latency_ms: 845.0,
    pass_count: 2,
    review_count: 0,
    block_count: 1,
    payload: {
      ...INITIAL_DATA,
      generated_at: "2026-12-06T16:40:00Z",
      results: INITIAL_DATA.results.slice(0, 3),
    },
  },
  {
    run_id: "RUN-002",
    label: "Returns & Refund Baseline",
    created_at: "2026-12-06 14:15 UTC",
    source: "Policy Grounding Pack",
    model_pair: "claude-haiku-4-5 -> claude-sonnet-4-6",
    mean_faithfulness: 0.95,
    grounded_pct: 100,
    avg_latency_ms: 759.2,
    pass_count: 2,
    review_count: 0,
    block_count: 0,
    payload: {
      ...INITIAL_DATA,
      generated_at: "2026-12-06T14:15:00Z",
      results: [INITIAL_DATA.results[0], INITIAL_DATA.results[3]],
    },
  },
];

function decisionBadge(decision: string) {
  switch (decision) {
    case "AUTO_PASS":
      return { label: "CLEARED · PASS", cls: "badge-pass" };
    case "REVIEWED":
    case "HITL_REVIEWED":
      return { label: "HUMAN CHECK", cls: "badge-review" };
    default:
      return { label: "CAUGHT · BLOCK", cls: "badge-block" };
  }
}

function renderHighlightedCandidate(answer: string, flaggedClaim?: string) {
  if (!flaggedClaim) return <span>{answer}</span>;
  const idx = answer.toLowerCase().indexOf(flaggedClaim.toLowerCase());
  if (idx === -1) return <span>{answer}</span>;
  const before = answer.slice(0, idx);
  const match = answer.slice(idx, idx + flaggedClaim.length);
  const after = answer.slice(idx + flaggedClaim.length);
  return (
    <span>
      {before}
      <mark className="claim-highlight" title="Flagged unsupported claim">
        {match}
      </mark>
      {after}
    </span>
  );
}

const PIPELINE_STAGES = [
  {
    id: "shadow_eval",
    step: "01 · SHADOW",
    title: "Parallel Run",
    desc: "Baseline & candidate both answer.",
    hoverNote: "Runs baseline and candidate side-by-side without blocking live traffic.",
    targetNav: "traces" as NavSection,
  },
  {
    id: "judge",
    step: "02 · JUDGE",
    title: "Grounding Check",
    desc: "Scores claims vs. source context.",
    hoverNote: "Verifies each claim against source context and computes faithfulness.",
    targetNav: "experiments" as NavSection,
  },
  {
    id: "gate",
    step: "03 · GATE",
    title: "Policy Router",
    desc: "Auto-blocks bad claims or queues HITL.",
    hoverNote: "Applies block/review cutoffs and routes borderline items to human lead.",
    targetNav: "scorers" as NavSection,
  },
  {
    id: "ship",
    step: "04 · SHIP",
    title: "Safe Delivery",
    desc: "Only verified answers go live.",
    hoverNote: "Delivers grounded responses and logs telemetry to Run History.",
    targetNav: "history" as NavSection,
  },
];

export default function App() {
  const [navSection, setNavSection] = useState<NavSection>("home");
  const [data, setData] = useState<EvalPayload>(INITIAL_DATA);
  const [apiConnected, setApiConnected] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [dataSourceLabel, setDataSourceLabel] = useState<string>("Local Lab Preview");
  const [activeRunId, setActiveRunId] = useState<string>("RUN-004");

  const [runHistory, setRunHistory] = useState<RunSnapshot[]>(() => {
    try {
      const saved = window.localStorage.getItem("aegiseval_run_history_v12");
      if (saved) {
        const parsed = JSON.parse(saved) as RunSnapshot[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return SEED_RUN_HISTORY;
  });
  const [compareRunId, setCompareRunId] = useState<string>("RUN-003");

  const [overrides, setOverrides] = useState<Record<string, { decision: string; approval: string }>>({});
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_DATA.results[0].case_id);
  const [inspectorTab, setInspectorTab] = useState<"diff" | "evidence" | "trace" | "json">("diff");
  const [activePipelineStage, setActivePipelineStage] = useState<string>("judge");
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);

  const [blockThreshold, setBlockThreshold] = useState<number>(0.75);
  const [reviewThreshold, setReviewThreshold] = useState<number>(0.9);
  const [latencyLimitMs, setLatencyLimitMs] = useState<number>(2500);
  const [showRunnerModal, setShowRunnerModal] = useState<boolean>(false);

  const [skipAutoGuide, setSkipAutoGuide] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("aegiseval_skip_guide_v12") === "1";
    } catch {
      return false;
    }
  });
  const [showGuideModal, setShowGuideModal] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("aegiseval_skip_guide_v12") !== "1";
    } catch {
      return true;
    }
  });
  const [tourIndex, setTourIndex] = useState<number>(0);

  const [commandInput, setCommandInput] = useState<string>("");
  const [baselineModel, setBaselineModel] = useState<string>("claude-haiku-4-5");
  const [candidateModel, setCandidateModel] = useState<string>("claude-sonnet-4-6");
  const [showContextBox, setShowContextBox] = useState<boolean>(false);
  const [sandboxContext, setSandboxContext] = useState<string>(
    "Policy: standard returns are 30 days with receipt; final sale items cannot be returned."
  );
  const [bannerSrc, setBannerSrc] = useState<string>(batchPreviewImg);

  const [customId, setCustomId] = useState<string>("TC-05-CUSTOM");
  const [customCategory, setCustomCategory] = useState<string>("Policy Grounding");
  const [customPrompt, setCustomPrompt] = useState<string>("Can I exchange a size after 14 days?");
  const [customContext, setCustomContext] = useState<string>("Exchanges are supported within 30 days on unworn items with tags.");
  const [customAnswer, setCustomAnswer] = useState<string>("Yes, unworn items with tags can be exchanged within 30 days.");
  const [customScore, setCustomScore] = useState<number>(0.92);
  const [customGrounded, setCustomGrounded] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    document.title = TAB_TITLE;
    const iconLink =
      (document.querySelector("link[rel='icon']") as HTMLLinkElement | null) ||
      document.createElement("link");
    iconLink.rel = "icon";
    iconLink.type = "image/svg+xml";
    iconLink.href = FAVICON_SVG_DATA_URI;
    if (!iconLink.parentNode) {
      document.head.appendChild(iconLink);
    }
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(() => {
        setApiConnected(true);
        setDataSourceLabel("Live API Connected");
      })
      .catch(() => {
        setApiConnected(false);
      });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("aegiseval_run_history_v12", JSON.stringify(runHistory.slice(0, 12)));
    } catch {}
  }, [runHistory]);

  const recordRunSnapshot = (nextPayload: EvalPayload, label: string, source: string) => {
    const st = computeStats(nextPayload);
    const newId = `RUN-${Date.now().toString().slice(-4)}`;
    const snap: RunSnapshot = {
      run_id: newId,
      label,
      created_at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " local",
      source,
      model_pair: st.modelPair,
      mean_faithfulness: st.avgScore,
      grounded_pct: st.groundedPct,
      avg_latency_ms: st.avgLatency,
      pass_count: st.passCount,
      review_count: st.reviewCount,
      block_count: st.blockCount,
      payload: nextPayload,
    };
    setRunHistory((prev) => {
      const previousTop = prev[0];
      if (previousTop) setCompareRunId(previousTop.run_id);
      return [snap, ...prev.slice(0, 11)];
    });
    setActiveRunId(newId);
    if (API_BASE && apiConnected) {
      fetch(`${API_BASE}/api/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snap),
      }).catch(() => {});
    }
  };

  const toggleSkipAutoGuide = (checked: boolean) => {
    setSkipAutoGuide(checked);
    try {
      if (checked) window.localStorage.setItem("aegiseval_skip_guide_v12", "1");
      else window.localStorage.removeItem("aegiseval_skip_guide_v12");
    } catch {}
  };

  useEffect(() => {
    fetch("/eval_results.json")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json: EvalPayload) => {
        if (json?.results?.length) {
          setData(json);
          setDataSourceLabel((prev) =>
            prev === "Live API Connected" ? "Live API Connected" : "Live Artifact"
          );
          setSelectedId((prev) =>
            json.results.some((r) => r.case_id === prev) ? prev : json.results[0].case_id
          );
        }
      })
      .catch(() => {});
  }, [navSection]);

  const categories = useMemo(() => ["ALL", ...new Set(data.results.map((r) => r.category))], [data.results]);

  const evaluatedCases = useMemo(() => {
    return data.results.map((item) => {
      const manual = overrides[item.case_id];
      let gateDecision = "AUTO_PASS";
      if (!item.grounded || item.faithfulness_score < blockThreshold) {
        gateDecision = "AUTO_BLOCK";
      } else if (item.faithfulness_score < reviewThreshold || item.candidate_latency_ms > latencyLimitMs) {
        gateDecision = "REVIEWED";
      }
      return {
        ...item,
        plain_story:
          item.plain_story ||
          (item.grounded
            ? `Grounded check passed (${Math.round(item.faithfulness_score * 100)}% match).`
            : `Blocked because grounding failed (${item.judge_reason || "low grounding score"}).`),
        gate_decision: gateDecision,
        effective_decision: manual ? manual.decision : gateDecision,
        effective_approval: manual ? manual.approval : item.human_approval || "NOT_NEEDED",
        has_override: Boolean(manual),
      };
    });
  }, [data.results, blockThreshold, reviewThreshold, latencyLimitMs, overrides]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedCases.filter((item) => {
      const matchStatus = statusFilter === "ALL" || item.effective_decision === statusFilter;
      const matchCat = categoryFilter === "ALL" || item.category === categoryFilter;
      const matchSearch =
        !q ||
        item.case_id.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.plain_story.toLowerCase().includes(q);
      return matchStatus && matchCat && matchSearch;
    });
  }, [evaluatedCases, statusFilter, categoryFilter, searchQuery]);

  const activeCase = filteredCases.find((c) => c.case_id === selectedId) || filteredCases[0] || evaluatedCases[0];

  const metrics = useMemo(() => {
    const total = evaluatedCases.length || 1;
    const passCount = evaluatedCases.filter((c) => c.effective_decision === "AUTO_PASS").length;
    const reviewCount = evaluatedCases.filter((c) => c.effective_decision === "REVIEWED").length;
    const blockCount = evaluatedCases.filter((c) => c.effective_decision === "AUTO_BLOCK").length;
    const avgScore = evaluatedCases.reduce((acc, c) => acc + c.faithfulness_score, 0) / total;
    const avgLatency = evaluatedCases.reduce((acc, c) => acc + c.candidate_latency_ms, 0) / total;
    const groundedPct = (evaluatedCases.filter((c) => c.grounded).length / total) * 100;
    const totalCost = evaluatedCases.reduce((acc, c) => acc + (c.estimated_cost_usd || 0.0025), 0);
    return {
      total: evaluatedCases.length,
      passCount,
      reviewCount,
      blockCount,
      avgScore,
      avgLatency: (Math.round(avgLatency * 10) / 10).toFixed(1),
      groundedPct: Math.round(groundedPct),
      totalCost: totalCost.toFixed(4),
    };
  }, [evaluatedCases]);

  const injectCaseRecord = (newCase: EvalCaseResult, runTitle: string, sourceTag: string) => {
    const nextPayload: EvalPayload = {
      ...data,
      generated_at: new Date().toISOString(),
      results: [newCase, ...data.results],
    };
    setData(nextPayload);
    recordRunSnapshot(nextPayload, runTitle, sourceTag);
    setSelectedId(newCase.case_id);
    setNavSection("experiments");
    notify(`Launched ${newCase.case_id} & saved to Run History`);
  };

  const buildFallbackCase = (id: string, promptText: string): EvalCaseResult => {
    const looksRisky = /crack|water|renal|egfr|ungrounded|fake|invent/i.test(promptText);
    const score = looksRisky ? 0.42 : 0.93;
    const grounded = !looksRisky;
    const decision = grounded ? "AUTO_PASS" : "AUTO_BLOCK";
    return {
      case_id: id,
      category: "Live Shadow Eval",
      plain_story: grounded ? `Verified against context (${Math.round(score * 100)}%).` : "Flagged potential unsupported claim in local lab mode.",
      prompt: promptText,
      context: sandboxContext,
      baseline_model: baselineModel,
      candidate_model: candidateModel,
      baseline_answer: `Baseline (${baselineModel}) answer based on reference context.`,
      candidate_answer: `Candidate (${candidateModel}) response for: "${promptText}"`,
      flagged_claim: grounded ? undefined : promptText,
      baseline_latency_ms: 402.0,
      candidate_latency_ms: 815.0,
      estimated_tokens: 610,
      estimated_cost_usd: 0.0025,
      faithfulness_score: score,
      grounded,
      judge_reason: grounded ? "Aligned with provided context snippet." : "Potential ungrounded claim detected in local evaluation.",
      decision,
      human_approval: decision === "AUTO_BLOCK" ? "BLOCKED_BY_POLICY" : "NOT_NEEDED",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 815.0, detail: `${baselineModel} vs ${candidateModel}` },
        { node: "judge", status: "OK", duration_ms: 470.0, detail: `grounded=${grounded}, score=${score.toFixed(2)}` },
        { node: "gate", status: decision, duration_ms: 0.3, detail: `Decision -> ${decision}` },
      ],
    };
  };

  const handleCommandBarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const promptText = commandInput.trim();
    if (!promptText) {
      setShowRunnerModal(true);
      return;
    }
    const id = `EVAL-${Date.now().toString().slice(-3)}`;
    setIsEvaluating(true);
    setActivePipelineStage("shadow_eval");

    try {
      const res = await fetch(`${API_BASE}/api/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: id,
          category: "Live Shadow Eval",
          prompt: promptText,
          context: sandboxContext,
          baseline_model: baselineModel,
          candidate_model: candidateModel,
          block_threshold: blockThreshold,
          review_threshold: reviewThreshold,
          latency_limit_ms: latencyLimitMs,
        }),
      });
      if (res.ok) {
        const apiCase = (await res.json()) as EvalCaseResult;
        setIsEvaluating(false);
        setActivePipelineStage("gate");
        setCommandInput("");
        injectCaseRecord(apiCase, `API Eval: ${id}`, "Live API");
        return;
      }
    } catch {}

    const fallbackCase = buildFallbackCase(id, promptText);
    setIsEvaluating(false);
    setActivePipelineStage("gate");
    setCommandInput("");
    injectCaseRecord(fallbackCase, `Lab Eval: ${id}`, "Local Lab");
  };

  const handleAddShadowCase = (e: React.FormEvent) => {
    e.preventDefault();
    const id = customId.trim() || `TC-${Date.now().toString().slice(-4)}`;
    let decision = "AUTO_PASS";
    if (!customGrounded || customScore < blockThreshold) decision = "AUTO_BLOCK";
    else if (customScore < reviewThreshold) decision = "REVIEWED";

    const newCase: EvalCaseResult = {
      case_id: id,
      category: customCategory,
      plain_story: customGrounded ? `Custom case scored ${Math.round(customScore * 100)}% with grounded evidence.` : "Custom case flagged as ungrounded by the faithfulness judge.",
      prompt: customPrompt,
      context: customContext,
      baseline_model: baselineModel,
      candidate_model: candidateModel,
      baseline_answer: customAnswer,
      candidate_answer: customAnswer,
      baseline_latency_ms: 410.0,
      candidate_latency_ms: 785.0,
      estimated_tokens: 620,
      estimated_cost_usd: 0.0026,
      faithfulness_score: Number(customScore.toFixed(2)),
      grounded: customGrounded,
      judge_reason: customGrounded ? "Verified against reference context with structured faithfulness check." : "Flagged claim unsupported by reference context.",
      decision,
      human_approval: decision === "AUTO_BLOCK" ? "BLOCKED_BY_POLICY" : "NOT_NEEDED",
      hitl_triggered: decision === "REVIEWED",
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: 785.0, detail: "Baseline & candidate evaluated" },
        { node: "judge", status: "OK", duration_ms: 460.0, detail: `score=${customScore.toFixed(2)}, grounded=${customGrounded}` },
        { node: "gate", status: decision, duration_ms: 0.4, detail: `Decision -> ${decision}` },
      ],
    };

    injectCaseRecord(newCase, `Added Case: ${id}`, "Custom Case");
    setShowRunnerModal(false);
  };

  const runPresetScenario = (preset: PresetScenario) => {
    const id = `${preset.id}-${Date.now().toString().slice(-3)}`;
    const newCase: EvalCaseResult = {
      case_id: id,
      category: preset.category,
      plain_story: preset.tagline,
      prompt: preset.prompt,
      context: preset.context,
      baseline_model: baselineModel,
      candidate_model: candidateModel,
      baseline_answer: preset.baselineAnswer,
      candidate_answer: preset.candidateAnswer,
      flagged_claim: preset.flaggedClaim,
      baseline_latency_ms: 405.0,
      candidate_latency_ms: preset.latencyMs,
      estimated_tokens: preset.tokens,
      estimated_cost_usd: preset.costUsd,
      faithfulness_score: preset.score,
      grounded: preset.grounded,
      judge_reason: preset.grounded ? "Evaluated against policy snippet with structured grounding check." : `Flagged claim not supported by reference context${preset.flaggedClaim ? `: "${preset.flaggedClaim}"` : "."}`,
      decision: preset.badge,
      human_approval: preset.badge === "AUTO_BLOCK" ? "BLOCKED_BY_POLICY" : "NOT_NEEDED",
      hitl_triggered: preset.badge === "HITL_REVIEWED",
      node_trace: [
        { node: "shadow_eval", status: "OK", duration_ms: preset.latencyMs, detail: `Base 405ms | Cand ${preset.latencyMs}ms` },
        { node: "judge", status: "OK", duration_ms: 495.0, detail: `grounded=${preset.grounded}, score=${preset.score.toFixed(2)}` },
        { node: "gate", status: preset.badge, duration_ms: 0.3, detail: `Routed -> ${preset.badge}` },
      ],
    };
    injectCaseRecord(newCase, `Preset: ${preset.title}`, "Trap Preset");
  };

  const loadHistorySnapshot = (snap: RunSnapshot) => {
    setData(snap.payload);
    setActiveRunId(snap.run_id);
    setDataSourceLabel(`History · ${snap.run_id}`);
    setOverrides({});
    if (snap.payload.results[0]) setSelectedId(snap.payload.results[0].case_id);
    const other = runHistory.find((r) => r.run_id !== snap.run_id);
    if (other) setCompareRunId(other.run_id);
    setNavSection("home");
    notify(`Loaded ${snap.run_id} (${snap.label})`);
  };

  const applyPreset = (preset: "strict" | "balanced" | "permissive") => {
    if (preset === "strict") {
      setBlockThreshold(0.85);
      setReviewThreshold(0.95);
      notify("Strict Enterprise gate active (0.85 / 0.95)");
    } else if (preset === "balanced") {
      setBlockThreshold(0.75);
      setReviewThreshold(0.9);
      notify("Balanced Default gate active (0.75 / 0.90)");
    } else {
      setBlockThreshold(0.5);
      setReviewThreshold(0.75);
      notify("Permissive Shadow mode active (0.50 / 0.75)");
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as EvalPayload;
        if (Array.isArray(parsed.results) && parsed.results.length > 0) {
          setData(parsed);
          setDataSourceLabel(`File: ${file.name}`);
          setOverrides({});
          setSelectedId(parsed.results[0].case_id);
          recordRunSnapshot(parsed, `Import: ${file.name}`, "JSON Import");
          notify(`Loaded ${parsed.results.length} cases from ${file.name}`);
        } else {
          notify("JSON missing non-empty results array");
        }
      } catch {
        notify("Invalid JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportJson = () => {
    const exportObj = {
      ...data,
      summary: {
        total_cases: metrics.total,
        release_ready_count: metrics.passCount + metrics.reviewCount,
        avg_faithfulness: Number(metrics.avgScore.toFixed(4)),
        avg_candidate_latency_ms: Number(metrics.avgLatency),
        grounded_pct: metrics.groundedPct,
      },
      policy: {
        auto_block_below: blockThreshold,
        hitl_review_below: reviewThreshold,
        latency_sla_ms: latencyLimitMs,
      },
      author: "Shourav Mandal",
      run_history_count: runHistory.length,
      results: evaluatedCases,
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aegis-eval-${data.runtime?.github_sha || "report"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Exported telemetry report JSON");
  };

  const setHitlDecision = (caseId: string, decision: "AUTO_PASS" | "AUTO_BLOCK") => {
    const approval = decision === "AUTO_PASS" ? "APPROVED_BY_LEAD" : "REJECTED_BY_LEAD";
    setOverrides((prev) => ({
      ...prev,
      [caseId]: { decision, approval },
    }));
    fetch(`${API_BASE}/api/cases/${encodeURIComponent(caseId)}/decision`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, human_approval: approval }),
    }).catch(() => {});
    notify(`Override on ${caseId} -> ${decision}`);
  };

  const clearOverride = (caseId: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    notify(`Reset ${caseId} to automated rule`);
  };

  const maxLatency = Math.max(
    ...evaluatedCases.map((c) => Math.max(c.baseline_latency_ms, c.candidate_latency_ms)),
    1000
  );

  const currentTour = TOUR_STEPS[tourIndex] || TOUR_STEPS[0];
  const hoveredStageObj = PIPELINE_STAGES.find((s) => s.id === hoveredStageId);
  const comparedRun = runHistory.find((r) => r.run_id === compareRunId) || runHistory[0];

  return (
    <div className="lab10-shell">
      <style>{NEAT_DEPTH_STYLES}</style>
      <aside className="lab10-sidebar" aria-label="Workspace navigation">
        <div className="lab10-brand">
          <AegisBrandMark />
          <div className="lab10-brand-copy">
            <div className="lab10-brand-title-row">
              <span className="lab10-brand-name">AegisEval</span>
              <span className="lab10-brand-badge">PRO</span>
            </div>
            <div className="lab10-brand-sub">Shadow Symmetry &amp; Release Governance</div>
          </div>
        </div>

        <nav className="lab10-nav">
          <button
            type="button"
            onClick={() => setNavSection("home")}
            className={`lab10-nav-btn ${navSection === "home" ? "active" : ""}`}
          >
            <span>Mission Control</span>
          </button>

          <div className="lab10-nav-label">Telemetry</div>
          <button
            type="button"
            onClick={() => setNavSection("history")}
            className={`lab10-nav-btn ${navSection === "history" ? "active" : ""}`}
          >
            <span>Run History</span>
            <span className="lab10-pill">{runHistory.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setNavSection("traces")}
            className={`lab10-nav-btn ${navSection === "traces" ? "active" : ""}`}
          >
            <span>Graph &amp; Latency</span>
          </button>

          <div className="lab10-nav-label">Workspace</div>
          <button
            type="button"
            onClick={() => setNavSection("experiments")}
            className={`lab10-nav-btn ${navSection === "experiments" ? "active" : ""}`}
          >
            <span>Case Inspector</span>
            <span className="lab10-pill">{metrics.total}</span>
          </button>
          <button
            type="button"
            onClick={() => setNavSection("scorers")}
            className={`lab10-nav-btn ${navSection === "scorers" ? "active" : ""}`}
          >
            <span>Gate Rules</span>
          </button>
          <button
            type="button"
            onClick={() => setNavSection("datasets")}
            className={`lab10-nav-btn ${navSection === "datasets" ? "active" : ""}`}
          >
            <span>Trap Presets</span>
            <span className="lab10-pill">{PRESET_SCENARIOS.length}</span>
          </button>
        </nav>

        <div className="lab10-footer">
          <div className="lab10-runtime-line">
            Run #{data?.runtime?.github_run_id ?? "local"} · {data?.runtime?.region ?? "us-east1"}
          </div>
          <code>
            {data?.runtime?.github_sha ?? "gcp"} · {data?.runtime?.task_definition ?? "aegis-eval-api"}
          </code>
        </div>
      </aside>

      <div className="lab10-main">
        <header className="lab10-topbar">
          <div className="lab10-crumbs">
            <span className="lab10-title-lockup">Shadow Symmetry &amp; Release Governance</span>
            <span className="lab10-sep">/</span>
            <span className="lab10-cluster">{data?.runtime?.cluster ?? "aegis-eval-gcp"}</span>
            <span className="lab10-mode">{dataSourceLabel}</span>
            <span className="lab10-models">
              {baselineModel} -&gt; {candidateModel}
            </span>
          </div>

          <div className="lab10-actions">
            <button
              type="button"
              onClick={() => {
                setTourIndex(0);
                setShowGuideModal(true);
              }}
              className="btn-fx btn-ghost"
            >
              ? Guide
            </button>
            <button type="button" onClick={handleExportJson} className="btn-fx btn-ghost">
              Export
            </button>
            <button
              type="button"
              onClick={() => setShowRunnerModal(true)}
              className="btn-fx btn-neon"
            >
              + New Case
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              hidden
            />
          </div>
        </header>

        {toast && <div className="lab10-toast">{toast}</div>}

        <main className="lab10-body">
          {navSection === "home" && (
            <div className="home-layout">
              <section className="flow-row" aria-label="Evaluation stages">
                {PIPELINE_STAGES.map((stage, idx) => (
                  <React.Fragment key={stage.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredStageId(stage.id)}
                      onMouseLeave={() => setHoveredStageId(null)}
                      onClick={() => {
                        setActivePipelineStage(stage.id);
                        setNavSection(stage.targetNav);
                      }}
                      className={`flow-node ${activePipelineStage === stage.id ? "active" : ""}`}
                    >
                      <span className="flow-kicker">{stage.step}</span>
                      <strong>{stage.title}</strong>
                      <small>{stage.desc}</small>
                    </button>
                    {idx < 3 && <span className="flow-link">-&gt;</span>}
                  </React.Fragment>
                ))}
              </section>

              {hoveredStageObj && (
                <div className="stage-hover-bar">
                  <strong>{hoveredStageObj.title}:</strong> {hoveredStageObj.hoverNote}{" "}
                  <span className="stage-hover-cta">(Click card to open view)</span>
                </div>
              )}

              <form className="sandbox-bar" onSubmit={handleCommandBarSubmit}>
                <span className="sandbox-pill">SANDBOX</span>
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="Test a prompt live against context (e.g., Is expedited shipping free under $100?)..."
                  className="sandbox-input"
                />
                <select
                  value={baselineModel}
                  onChange={(e) => setBaselineModel(e.target.value)}
                  className="sandbox-select"
                  aria-label="Baseline model"
                >
                  <option value="claude-haiku-4-5">Base: claude-haiku-4-5</option>
                  <option value="gpt-4o-mini">Base: gpt-4o-mini</option>
                </select>
                <select
                  value={candidateModel}
                  onChange={(e) => setCandidateModel(e.target.value)}
                  className="sandbox-select"
                  aria-label="Candidate model"
                >
                  <option value="claude-sonnet-4-6">Cand: claude-sonnet-4-6</option>
                  <option value="gpt-4o">Cand: gpt-4o</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowContextBox((v) => !v)}
                  className="btn-fx btn-ghost"
                >
                  {showContextBox ? "Hide Context" : "Context"}
                </button>
                <button type="submit" disabled={isEvaluating} className="btn-fx btn-neon">
                  {isEvaluating ? "Evaluating..." : "Fire Case"}
                </button>
              </form>

              {showContextBox && (
                <div className="sandbox-ctx-row">
                  <span className="ctx-lbl">CONTEXT:</span>
                  <input
                    type="text"
                    value={sandboxContext}
                    onChange={(e) => setSandboxContext(e.target.value)}
                    className="ctx-input"
                    aria-label="Reference context for sandbox evaluation"
                  />
                </div>
              )}

              <section className="kpi-grid">
                <div className="kpi-card">
                  <span>Mean Faithfulness</span>
                  <strong className="c-cyan">{(metrics.avgScore * 100).toFixed(1)}%</strong>
                </div>
                <div className="kpi-card">
                  <span>Grounded</span>
                  <strong className="c-mint">{metrics.groundedPct}%</strong>
                </div>
                <div className="kpi-card">
                  <span>Avg Candidate Latency</span>
                  <strong className="c-violet">{metrics.avgLatency} ms</strong>
                </div>
                <div className="kpi-card">
                  <span>Effective Routing</span>
                  <div className="kpi-pills">
                    <span className="c-mint">{metrics.passCount} PASS</span>
                    <span className="c-amber">{metrics.reviewCount} HITL</span>
                    <span className="c-coral">{metrics.blockCount} BLK</span>
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <div>
                    <h2>Evaluation Cases</h2>
                    <p>Click any row to inspect the prompt, ground truth, and judge verdict.</p>
                  </div>
                  <div className="panel-actions">
                    <button
                      type="button"
                      onClick={() => applyPreset(blockThreshold < 0.7 ? "balanced" : "strict")}
                      className="btn-fx btn-ghost"
                    >
                      Toggle Strict Gate
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavSection("experiments")}
                      className="btn-fx btn-neon"
                    >
                      Open Inspector -&gt;
                    </button>
                  </div>
                </div>

                <div className="table-scroll">
                  <table className="clean-table">
                    <thead>
                      <tr>
                        <th>Case</th>
                        <th>Summary &amp; Prompt</th>
                        <th>Score</th>
                        <th>Latency Delta</th>
                        <th>Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evaluatedCases.map((item) => {
                        const b = decisionBadge(item.effective_decision);
                        const delta = Math.round(item.candidate_latency_ms - item.baseline_latency_ms);
                        return (
                          <tr
                            key={item.case_id}
                            onClick={() => {
                              setSelectedId(item.case_id);
                              setNavSection("experiments");
                            }}
                          >
                            <td>
                              <div className="mono-sm">{item.case_id}</div>
                              <div className="muted-xs">{item.category}</div>
                            </td>
                            <td className="summary-cell">
                              <div className="summary-title">{item.plain_story}</div>
                              <div className="muted-xs">&ldquo;{item.prompt}&rdquo;</div>
                            </td>
                            <td className="mono-sm">
                              <strong>{(item.faithfulness_score * 100).toFixed(0)}%</strong>
                            </td>
                            <td className="mono-sm">
                              {item.candidate_latency_ms.toFixed(1)}ms{" "}
                              <span className="muted-xs">
                                ({delta >= 0 ? `+${delta}ms` : `${delta}ms`})
                              </span>
                            </td>
                            <td>
                              <span className={`pill-badge ${b.cls}`}>{b.label}</span>
                              {item.has_override && <span className="tag-override">OVERRIDE</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {navSection === "history" && (
            <section className="home-layout">
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2>Previous Runs &amp; Snapshots</h2>
                    <p>
                      Every Sandbox run, custom case, or JSON import is saved here. Load any run or
                      compare it against your active metrics.
                    </p>
                  </div>
                  <div className="panel-actions">
                    <button
                      type="button"
                      onClick={() => {
                        recordRunSnapshot(data, "Manual Snapshot", dataSourceLabel);
                        notify("Saved current run to history");
                      }}
                      className="btn-fx btn-neon"
                    >
                      + Save Current Run
                    </button>
                  </div>
                </div>

                {comparedRun && (
                  <div className="compare-strip">
                    <div className="compare-hdr">
                      <span>
                        Comparing Active (<strong>{activeRunId}</strong>) vs.{" "}
                        <strong>{comparedRun.run_id}</strong>
                      </span>
                      <select
                        value={compareRunId}
                        onChange={(e) => setCompareRunId(e.target.value)}
                        className="compare-select"
                      >
                        {runHistory.map((r) => (
                          <option key={r.run_id} value={r.run_id}>
                            {r.run_id} · {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="compare-pills-row">
                      <div className="compare-pill-stat">
                        <span>Faithfulness Delta</span>
                        <strong>
                          {(((metrics.avgScore - comparedRun.mean_faithfulness) * 100) >= 0
                            ? "+" : "") +
                            ((metrics.avgScore - comparedRun.mean_faithfulness) * 100).toFixed(1)}
                          %
                        </strong>
                      </div>
                      <div className="compare-pill-stat">
                        <span>Grounded Delta</span>
                        <strong>
                          {(metrics.groundedPct - comparedRun.grounded_pct >= 0 ? "+" : "") +
                            (metrics.groundedPct - comparedRun.grounded_pct)}
                          %
                        </strong>
                      </div>
                      <div className="compare-pill-stat">
                        <span>Snapshot Routing</span>
                        <strong>
                          {comparedRun.pass_count}P / {comparedRun.review_count}R /{" "}
                          {comparedRun.block_count}B
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                <div className="history-list">
                  {runHistory.map((run) => {
                    const isActive = run.run_id === activeRunId;
                    return (
                      <div
                        key={run.run_id}
                        className={`history-card ${isActive ? "is-active-run" : ""}`}
                      >
                        <div className="history-main">
                          <div className="history-top">
                            <span className="mono-sm">{run.run_id}</span>
                            {isActive && <span className="active-run-pill">ACTIVE</span>}
                            <span className="tag-rule">{run.source}</span>
                            <span className="muted-xs">{run.created_at}</span>
                          </div>
                          <div className="history-title">{run.label}</div>
                          <div className="muted-xs">{run.model_pair}</div>
                        </div>
                        <div className="history-stats">
                          <div>
                            <span>Faithfulness</span>
                            <strong className="c-cyan">
                              {(run.mean_faithfulness * 100).toFixed(1)}%
                            </strong>
                          </div>
                          <div>
                            <span>Grounded</span>
                            <strong className="c-mint">{run.grounded_pct}%</strong>
                          </div>
                          <div>
                            <span>Latency</span>
                            <strong className="c-violet">{run.avg_latency_ms}ms</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => loadHistorySnapshot(run)}
                          className="btn-fx btn-ghost"
                        >
                          {isActive ? "Reload Run" : "Load Run"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {navSection === "experiments" && (
            <section className="inspector-layout">
              <div className="panel">
                <div className="filter-group">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter cases..."
                    className="field-dark"
                  />
                  <div className="filter-chips">
                    {["ALL", "AUTO_PASS", "REVIEWED", "AUTO_BLOCK"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`chip-item ${statusFilter === st ? "active" : ""}`}
                      >
                        {st === "ALL" ? "ALL" : st.replace("AUTO_", "")}
                      </button>
                    ))}
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="field-dark"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="case-list">
                  {filteredCases.map((item) => {
                    const b = decisionBadge(item.effective_decision);
                    const sel = activeCase?.case_id === item.case_id;
                    return (
                      <button
                        key={item.case_id}
                        type="button"
                        onClick={() => setSelectedId(item.case_id)}
                        className={`case-item ${sel ? "selected" : ""}`}
                      >
                        <div className="case-item-top">
                          <span className="mono-sm">{item.case_id}</span>
                          <span className={`pill-badge ${b.cls}`}>{b.label}</span>
                        </div>
                        <div className="case-item-story">{item.plain_story}</div>
                        <div className="case-item-meta">
                          <span>Score {(item.faithfulness_score * 100).toFixed(0)}%</span>
                          <span>{item.candidate_latency_ms.toFixed(1)}ms</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeCase && (
                <div className="panel">
                  <div className="detail-header">
                    <div>
                      <div className="detail-title-row">
                        <h2>{activeCase.case_id}</h2>
                        <span
                          className={`pill-badge ${
                            decisionBadge(activeCase.effective_decision).cls
                          }`}
                        >
                          {decisionBadge(activeCase.effective_decision).label}
                        </span>
                        <span className="tag-rule">Gate: {activeCase.gate_decision}</span>
                        {activeCase.has_override && (
                          <span className="tag-override">OVERRIDE</span>
                        )}
                      </div>
                      <p className="detail-lead">{activeCase.plain_story}</p>
                      <p className="muted-xs">
                        Approval: <strong>{activeCase.effective_approval}</strong> · Tokens:{" "}
                        <strong>{activeCase.estimated_tokens ?? 600}</strong> · Est. Cost:{" "}
                        <strong>${(activeCase.estimated_cost_usd ?? 0.0025).toFixed(4)}</strong>
                      </p>
                    </div>

                    <div className="hitl-actions">
                      <button
                        type="button"
                        onClick={() => setHitlDecision(activeCase.case_id, "AUTO_PASS")}
                        className="btn-fx btn-approve"
                      >
                        Approve Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => setHitlDecision(activeCase.case_id, "AUTO_BLOCK")}
                        className="btn-fx btn-trap"
                      >
                        Block Release
                      </button>
                      {activeCase.has_override && (
                        <button
                          type="button"
                          onClick={() => clearOverride(activeCase.case_id)}
                          className="btn-fx btn-ghost"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="subtabs">
                    {(
                      [
                        ["diff", "Diff & Claims"],
                        ["evidence", "Grounding Evidence"],
                        ["trace", "Node Trace"],
                        ["json", "{ } JSON"],
                      ] as const
                    ).map(([t, label]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInspectorTab(t)}
                        className={`subtab ${inspectorTab === t ? "active" : ""}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {inspectorTab === "diff" && (
                    <div className="stack-gap">
                      <div className="box-card">
                        <div className="box-label">PROMPT</div>
                        <p>{activeCase.prompt}</p>
                      </div>
                      <div className="two-col">
                        <div className="box-card">
                          <div className="box-label">
                            BASELINE · {activeCase.baseline_model} ({activeCase.baseline_latency_ms}ms)
                          </div>
                          <p>{activeCase.baseline_answer}</p>
                        </div>
                        <div className="box-card box-accent">
                          <div className="box-label">
                            CANDIDATE · {activeCase.candidate_model} ({activeCase.candidate_latency_ms.toFixed(1)}ms)
                          </div>
                          <p>
                            {renderHighlightedCandidate(
                              activeCase.candidate_answer,
                              activeCase.flagged_claim
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {inspectorTab === "evidence" && (
                    <div className="stack-gap">
                      <div className="box-card">
                        <div className="box-label">REFERENCE CONTEXT</div>
                        <p>{activeCase.context}</p>
                      </div>
                      <div className="box-card">
                        <div className="box-label">
                          GROUNDED: {activeCase.grounded ? "YES" : "NO"} · SCORE:{" "}
                          {(activeCase.faithfulness_score * 100).toFixed(0)}%
                        </div>
                        <p>{activeCase.judge_reason}</p>
                      </div>
                      {activeCase.flagged_claim && (
                        <div className="box-card box-warn">
                          <div className="box-label">FLAGGED CLAIM</div>
                          <p>&ldquo;{activeCase.flagged_claim}&rdquo;</p>
                        </div>
                      )}
                    </div>
                  )}

                  {inspectorTab === "trace" && (
                    <div className="stack-gap">
                      {activeCase.node_trace.map((step, i) => (
                        <div key={i} className="box-card">
                          <div className="trace-top">
                            <strong>{step.node}</strong>
                            <span className="mono-sm">
                              {step.status} · {step.duration_ms}ms
                            </span>
                          </div>
                          <p>{step.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {inspectorTab === "json" && (
                    <pre className="json-view">{JSON.stringify(activeCase, null, 2)}</pre>
                  )}
                </div>
              )}
            </section>
          )}

          {navSection === "traces" && (
            <section className="panel">
              <h2>Pipeline Nodes &amp; Latency Comparison</h2>
              <p className="muted-sm">
                Click a node to inspect its role, and compare candidate response times across cases.
              </p>

              <div className="node-cards">
                {[
                  { id: "shadow_eval", name: "shadow_eval", desc: "Runs baseline & candidate in parallel" },
                  { id: "judge", name: "judge", desc: "Evaluates grounding & faithfulness score" },
                  { id: "gate", name: "gate + HITL", desc: "Enforces thresholds & human review" },
                ].map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setActivePipelineStage(n.id)}
                    className={`node-card ${activePipelineStage === n.id ? "active" : ""}`}
                  >
                    <strong>{n.name}</strong>
                    <span>{n.desc}</span>
                  </button>
                ))}
              </div>

              <div className="latency-list">
                {evaluatedCases.map((c) => {
                  const pct = Math.min(100, (c.candidate_latency_ms / maxLatency) * 100);
                  const delta = Math.round(c.candidate_latency_ms - c.baseline_latency_ms);
                  return (
                    <div key={c.case_id} className="latency-item">
                      <div className="latency-row">
                        <span className="mono-sm">{c.case_id}</span>
                        <span className="mono-sm">
                          Base {c.baseline_latency_ms}ms -&gt; Cand{" "}
                          <strong>{c.candidate_latency_ms.toFixed(1)}ms</strong> (
                          {delta >= 0 ? `+${delta}ms` : `${delta}ms`})
                        </span>
                      </div>
                      <div className="bar-bg">
                        <div className="bar-fg" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {navSection === "scorers" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Gate Thresholds &amp; Live Impact Preview</h2>
                  <p>Adjust cutoffs to see how strict or relaxed gates change routing.</p>
                </div>
                <div className="panel-actions">
                  <button type="button" onClick={() => applyPreset("strict")} className="btn-fx btn-ghost">Strict</button>
                  <button type="button" onClick={() => applyPreset("balanced")} className="btn-fx btn-ghost">Balanced</button>
                  <button type="button" onClick={() => applyPreset("permissive")} className="btn-fx btn-ghost">Permissive</button>
                </div>
              </div>

              <div className="three-col">
                <div className="box-card">
                  <div className="slider-hdr">
                    <span>Auto-Block Below</span>
                    <strong className="c-coral">&lt; {blockThreshold.toFixed(2)}</strong>
                  </div>
                  <input type="range" min={0.2} max={0.95} step={0.01} value={blockThreshold} onChange={(e) => setBlockThreshold(parseFloat(e.target.value))} />
                </div>
                <div className="box-card">
                  <div className="slider-hdr">
                    <span>Human Review Below</span>
                    <strong className="c-amber">&lt; {reviewThreshold.toFixed(2)}</strong>
                  </div>
                  <input type="range" min={0.5} max={0.99} step={0.01} value={reviewThreshold} onChange={(e) => setReviewThreshold(parseFloat(e.target.value))} />
                </div>
                <div className="box-card">
                  <div className="slider-hdr">
                    <span>Latency SLA</span>
                    <strong className="c-cyan">{latencyLimitMs} ms</strong>
                  </div>
                  <input type="range" min={500} max={5000} step={50} value={latencyLimitMs} onChange={(e) => setLatencyLimitMs(parseInt(e.target.value, 10))} />
                </div>
              </div>

              <div className="impact-preview-box">
                <div className="box-label">LIVE GATE ROUTING PREVIEW</div>
                <div className="impact-chips">
                  {evaluatedCases.map((c) => {
                    const b = decisionBadge(c.effective_decision);
                    return (
                      <span key={c.case_id} className="impact-chip">
                        <strong>{c.case_id}</strong> ({(c.faithfulness_score * 100).toFixed(0)}%) -&gt;{" "}
                        <span className={`pill-badge ${b.cls}`}>{b.label}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {navSection === "datasets" && (
            <section className="home-layout">
              <div className="panel preset-banner">
                <img
                  src={bannerSrc}
                  alt="Trap preset scenarios"
                  className="preset-thumb"
                  onError={() => setBannerSrc(FALLBACK_BANNER_SVG)}
                />
                <div>
                  <h2>Trap &amp; Policy Presets</h2>
                  <p>Load a prebuilt test scenario into your active run and log a history snapshot.</p>
                </div>
              </div>

              <div className="three-col">
                {PRESET_SCENARIOS.map((sc) => (
                  <div key={sc.id} className="panel preset-box">
                    <div className="case-item-top">
                      <span className="mono-sm">{sc.id}</span>
                      <span className={`pill-badge ${decisionBadge(sc.badge).cls}`}>{decisionBadge(sc.badge).label}</span>
                    </div>
                    <h3>{sc.title}</h3>
                    <p className="muted-sm">{sc.tagline}</p>
                    <button type="button" onClick={() => runPresetScenario(sc)} className="btn-fx btn-neon full-btn">Load Scenario</button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <footer className="lab10-workspace-footer">
            <span>
              <strong>AegisEval</strong> · Shadow Symmetry &amp; Release Governance
            </span>
            <span>© 2026 Shourav Mandal</span>
          </footer>
        </main>
      </div>

      {showGuideModal && (
        <div className="modal-scrim" role="dialog" aria-modal="true" aria-label="Interactive walkthrough">
          <div className="panel guide-card">
            <div className="modal-top">
              <span className="guide-badge">WALKTHROUGH · {currentTour.step}</span>
              <button type="button" onClick={() => setShowGuideModal(false)} className="close-x" aria-label="Skip walkthrough">Skip</button>
            </div>
            <h2>{currentTour.title}</h2>
            <div className="where-pill">{currentTour.whereToGo}</div>
            <p className="guide-copy">{currentTour.body}</p>
            <div className="guide-tip"><strong>Try it:</strong> {currentTour.tip}</div>
            <label className="skip-toggle">
              <input type="checkbox" checked={skipAutoGuide} onChange={(e) => toggleSkipAutoGuide(e.target.checked)} />
              <span>Skip auto pop-up on return visits (reopen anytime via ? Guide)</span>
            </label>
            <div className="step-dots">
              {TOUR_STEPS.map((s, idx) => (
                <button key={s.step} type="button" onClick={() => setTourIndex(idx)} className={`step-dot ${tourIndex === idx ? "active" : ""}`} aria-label={`Go to step ${idx + 1}`} />
              ))}
            </div>
            <div className="modal-foot">
              <button type="button" onClick={() => setShowGuideModal(false)} className="btn-fx btn-ghost">Skip Tour</button>
              <div className="modal-nav">
                {tourIndex > 0 && (
                  <button type="button" onClick={() => setTourIndex((i) => Math.max(0, i - 1))} className="btn-fx btn-ghost">&lt;- Back</button>
                )}
                {tourIndex < TOUR_STEPS.length - 1 ? (
                  <button type="button" onClick={() => setTourIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))} className="btn-fx btn-neon">Next -&gt;</button>
                ) : (
                  <button type="button" onClick={() => setShowGuideModal(false)} className="btn-fx btn-neon">Enter Lab</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showRunnerModal && (
        <div className="modal-scrim" role="dialog" aria-modal="true" aria-label="New evaluation case">
          <form className="panel case-modal" onSubmit={handleAddShadowCase}>
            <div className="modal-top">
              <h2>New Evaluation Case</h2>
              <button type="button" onClick={() => setShowRunnerModal(false)} className="close-x">Close</button>
            </div>
            <div className="two-col">
              <label className="field-lbl">Case ID<input value={customId} onChange={(e) => setCustomId(e.target.value)} /></label>
              <label className="field-lbl">Category<input value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} /></label>
            </div>
            <label className="field-lbl">Prompt<input value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} required /></label>
            <label className="field-lbl">Source Context<textarea rows={2} value={customContext} onChange={(e) => setCustomContext(e.target.value)} required /></label>
            <label className="field-lbl">Candidate Answer<textarea rows={2} value={customAnswer} onChange={(e) => setCustomAnswer(e.target.value)} required /></label>
            <div className="two-col">
              <label className="field-lbl">Faithfulness ({customScore.toFixed(2)})<input type="range" min={0} max={1} step={0.01} value={customScore} onChange={(e) => setCustomScore(parseFloat(e.target.value))} /></label>
              <label className="check-lbl"><input type="checkbox" checked={customGrounded} onChange={(e) => setCustomGrounded(e.target.checked)} /><span>Grounded in context</span></label>
            </div>
            <div className="modal-foot">
              <button type="button" onClick={() => setShowRunnerModal(false)} className="btn-fx btn-ghost">Cancel</button>
              <button type="submit" className="btn-fx btn-neon">Add Case</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}