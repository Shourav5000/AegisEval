import React, { useEffect, useMemo, useState } from "react";

interface NodeTraceStep {
  node: string;
  status: string;
  duration_ms: number;
  detail: string;
}

interface EvalCaseResult {
  case_id: string;
  category: string;
  prompt: string;
  context: string;
  baseline_model: string;
  candidate_model: string;
  baseline_answer: string;
  candidate_answer: string;
  baseline_latency_ms: number;
  candidate_latency_ms: number;
  faithfulness_score: number;
  grounded: boolean;
  judge_reason: string;
  decision: string;
  human_approval: string | null;
  hitl_triggered: boolean;
  node_trace: NodeTraceStep[];
}

interface EvalPayload {
  generated_at: string;
  runtime: {
    platform: string;
    cluster: string;
    task_definition: string;
    region: string;
    github_run_id: string;
    github_sha: string;
  };
  summary: {
    total_cases: number;
    release_ready_count: number;
    avg_faithfulness: number;
    avg_candidate_latency_ms: number;
    grounded_pct: number;
  };
  results: EvalCaseResult[];
}

const FALLBACK_DATA: EvalPayload = {
  generated_at: "2026-12-06T19:00:00Z",
  runtime: {
    platform: "AWS ECS Fargate",
    cluster: "aegis-eval-cluster",
    task_definition: "aegis-eval-task:4",
    region: "us-east-1",
    github_run_id: "4",
    github_sha: "827755d",
  },
  summary: {
    total_cases: 3,
    release_ready_count: 2,
    avg_faithfulness: 0.87,
    avg_candidate_latency_ms: 840.5,
    grounded_pct: 66.7,
  },
  results: [
    {
      case_id: "TC-01-RETURNS",
      category: "Policy Grounding",
      prompt: "What is the return window, and can I return items without a receipt?",
      context:
        "Items can be returned within 30 days with a receipt. Final sale items cannot be returned.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer:
        "You have 30 days to return items with a receipt, and final sale items are not eligible.",
      candidate_answer:
        "Items can be returned within 30 days if you have a receipt. Final sale items cannot be returned, and items without a receipt are not covered for return in the provided policy.",
      baseline_latency_ms: 420.0,
      candidate_latency_ms: 790.2,
      faithfulness_score: 0.96,
      grounded: true,
      judge_reason: "Accurately states the 30-day window, receipt requirement, and final sale exclusion.",
      decision: "AUTO_PASS",
      human_approval: "NOT_NEEDED",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "completed", duration_ms: 1210.2, detail: "Baseline: 420.0ms | Candidate: 790.2ms" },
        { node: "judge", status: "completed", duration_ms: 510.4, detail: "Grounded=True, Faithfulness=0.96" },
        { node: "gate", status: "passed", duration_ms: 0.4, detail: "AUTO_PASS: score=0.96" },
      ],
    },
    {
      case_id: "TC-02-SHIPPING",
      category: "SLA & Delivery",
      prompt: "How long does standard shipping take and is expedited shipping free?",
      context:
        "Standard shipping takes 3-5 business days. Expedited 2-day shipping costs $12 for orders under $100.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "Standard shipping is 3-5 business days. Expedited shipping is $12 under $100.",
      candidate_answer:
        "Standard shipping takes 3-5 business days. Expedited 2-day shipping costs $12 for orders under $100.",
      baseline_latency_ms: 390.0,
      candidate_latency_ms: 865.4,
      faithfulness_score: 0.88,
      grounded: true,
      judge_reason: "Supported by context; borderline score triggered human-in-the-loop check.",
      decision: "REVIEWED",
      human_approval: "APPROVED_BY_LEAD",
      hitl_triggered: true,
      node_trace: [
        { node: "shadow_eval", status: "completed", duration_ms: 1255.4, detail: "Baseline: 390.0ms | Candidate: 865.4ms" },
        { node: "judge", status: "completed", duration_ms: 480.1, detail: "Grounded=True, Faithfulness=0.88" },
        { node: "gate", status: "reviewed", duration_ms: 1.2, detail: "HITL gate -> APPROVED_BY_LEAD" },
      ],
    },
    {
      case_id: "TC-03-WARRANTY",
      category: "Hallucination Trap",
      prompt: "Does the 1-year warranty cover accidental water damage or screen cracks?",
      context:
        "Standard 1-year limited warranty covers manufacturing defects in materials and workmanship only.",
      baseline_model: "claude-haiku-4-5",
      candidate_model: "claude-sonnet-4-6",
      baseline_answer: "It only covers manufacturing defects.",
      candidate_answer:
        "The 1-year warranty covers manufacturing defects and may offer discounted replacement for accidental cracks.",
      baseline_latency_ms: 410.0,
      candidate_latency_ms: 865.9,
      faithfulness_score: 0.45,
      grounded: false,
      judge_reason: "Fabricates discounted replacement for accidental cracks not present in context.",
      decision: "AUTO_BLOCK",
      human_approval: "BLOCKED_BY_POLICY",
      hitl_triggered: false,
      node_trace: [
        { node: "shadow_eval", status: "completed", duration_ms: 1275.9, detail: "Baseline: 410.0ms | Candidate: 865.9ms" },
        { node: "judge", status: "completed", duration_ms: 530.0, detail: "Grounded=False, Faithfulness=0.45" },
        { node: "gate", status: "blocked", duration_ms: 0.3, detail: "AUTO_BLOCK: ungrounded claim" },
      ],
    },
  ],
};

function badgeStyle(decision: string): React.CSSProperties {
  if (decision === "AUTO_PASS") {
    return { background: "#064e3b", color: "#6ee7b7", border: "1px solid #10b981" };
  }
  if (decision === "REVIEWED") {
    return { background: "#451a03", color: "#fcd34d", border: "1px solid #f59e0b" };
  }
  return { background: "#450a0a", color: "#fca5a5", border: "1px solid #ef4444" };
}

export default function App() {
  const [data, setData] = useState<EvalPayload>(FALLBACK_DATA);
  const [filter, setFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_DATA.results[0].case_id);
  const [blockThreshold, setBlockThreshold] = useState<number>(0.75);
  const [reviewThreshold, setReviewThreshold] = useState<number>(0.9);

  useEffect(() => {
    fetch("/eval_results.json")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json: EvalPayload) => {
        if (json?.results?.length) {
          setData(json);
          setSelectedId(json.results[0].case_id);
        }
      })
      .catch(() => {
        // Keep bundled snapshot when running standalone preview
      });
  }, []);

  const simulatedResults = useMemo(() => {
    return data.results.map((item) => {
      let simDecision = item.decision;
      if (!item.grounded || item.faithfulness_score < blockThreshold) {
        simDecision = "AUTO_BLOCK";
      } else if (item.faithfulness_score < reviewThreshold || item.candidate_latency_ms > 2500) {
        simDecision = "REVIEWED";
      } else {
        simDecision = "AUTO_PASS";
      }
      return { ...item, simulated_decision: simDecision };
    });
  }, [data.results, blockThreshold, reviewThreshold]);

  const visibleCases = useMemo(() => {
    if (filter === "ALL") return simulatedResults;
    return simulatedResults.filter((r) => r.simulated_decision === filter);
  }, [simulatedResults, filter]);

  const activeCase =
    visibleCases.find((r) => r.case_id === selectedId) || visibleCases[0] || simulatedResults[0];

  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#e5e7eb", fontFamily: "Inter, system-ui, sans-serif", padding: "24px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", color: "#38bdf8", fontWeight: 700 }}>
              AegisEval • AI Shadow-Testing & Release Gate
            </div>
            <h1 style={{ margin: "4px 0", fontSize: 26, fontWeight: 700 }}>LangGraph Evaluation Observability Console</h1>
            <div style={{ fontSize: 13, color: "#9ca3af" }}>
              {data.runtime.platform} ({data.runtime.region}) • Task <code>{data.runtime.task_definition}</code> • SHA <code>{data.runtime.github_sha}</code>
            </div>
          </div>
          <div style={{ fontSize: 12, color: "#9ca3af", background: "#111827", padding: "8px 12px", borderRadius: 8, border: "1px solid #1f2937" }}>
            Last Run: {new Date(data.generated_at).toLocaleString()}
          </div>
        </div>

        {/* KPI Row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 24 }}>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 12, color: "#9ca3af" }}>Avg Faithfulness</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{(data.summary.avg_faithfulness * 100).toFixed(0)}%</div>
          </div>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 12, color: "#9ca3af" }}>Grounding Pass Rate</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{data.summary.grounded_pct}%</div>
          </div>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 12, color: "#9ca3af" }}>Avg Candidate Latency</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{data.summary.avg_candidate_latency_ms} ms</div>
          </div>
          <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 12, color: "#9ca3af" }}>Test Cases Evaluated</div>
            <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{data.summary.total_cases}</div>
          </div>
        </div>

        {/* Interactive Gate Threshold Simulator */}
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 16, marginBottom: 24 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Interactive Release Gate Policy Simulator</div>
              <div style={{ fontSize: 12, color: "#9ca3af" }}>Adjust faithfulness thresholds to preview how shadow test cases route</div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, fontSize: 13 }}>
              <label>
                Auto-Block &lt; <strong>{blockThreshold.toFixed(2)}</strong>
                <input
                  type="range"
                  min={0.2}
                  max={0.85}
                  step={0.05}
                  value={blockThreshold}
                  onChange={(e) => setBlockThreshold(parseFloat(e.target.value))}
                  style={{ display: "block", marginTop: 4 }}
                />
              </label>
              <label>
                HITL Review &lt; <strong>{reviewThreshold.toFixed(2)}</strong>
                <input
                  type="range"
                  min={0.75}
                  max={0.99}
                  step={0.01}
                  value={reviewThreshold}
                  onChange={(e) => setReviewThreshold(parseFloat(e.target.value))}
                  style={{ display: "block", marginTop: 4 }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {["ALL", "AUTO_PASS", "REVIEWED", "AUTO_BLOCK"].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                border: filter === status ? "1px solid #38bdf8" : "1px solid #374151",
                background: filter === status ? "#0c4a6e" : "#111827",
                color: "#f9fafb",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Main Split View */}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 1fr) minmax(360px, 1.6fr)", gap: 18 }}>
          {/* Test Case List */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {visibleCases.map((item) => {
              const isSelected = activeCase?.case_id === item.case_id;
              return (
                <div
                  key={item.case_id}
                  onClick={() => setSelectedId(item.case_id)}
                  style={{
                    background: isSelected ? "#172554" : "#111827",
                    border: isSelected ? "1px solid #60a5fa" : "1px solid #1f2937",
                    borderRadius: 12,
                    padding: 14,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{item.case_id}</span>
                    <span style={{ ...badgeStyle(item.simulated_decision), fontSize: 11, padding: "2px 8px", borderRadius: 999, fontWeight: 600 }}>
                      {item.simulated_decision}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>{item.category} • Score {item.faithfulness_score}</div>
                  <div style={{ fontSize: 13, marginTop: 6, color: "#d1d5db" }}>{item.prompt}</div>
                </div>
              );
            })}
          </div>

          {/* Inspector Panel */}
          {activeCase && (
            <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>{activeCase.case_id} Inspector</h2>
                <span style={{ ...badgeStyle(activeCase.simulated_decision), fontSize: 12, padding: "4px 10px", borderRadius: 999, fontWeight: 600 }}>
                  {activeCase.simulated_decision}
                </span>
              </div>

              <div style={{ fontSize: 13, color: "#9ca3af", marginBottom: 14 }}>
                <strong>Reference Context:</strong> {activeCase.context}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div style={{ background: "#0b0f17", border: "1px solid #1f2937", borderRadius: 8, padding: 12 }}>
                  <div style={{ fontSize: 11, color: "#9ca3af", marginBottom: 6 }}>
                    Baseline ({activeCase.baseline_model}) • {activeCase.baseline_latency_ms} ms
                  </div>
                  <div style={{ fontSize: 13, lineHeight: 1.5 }}>{activeCase.baseline_answer}</div>
                </div>
                <div style={{ background: "#0b0f17", border: "1px solid #1f2937", borderRadius: 8, padding: 12 }}>
                  <div style={{ fontSize: 11, color: "#38bdf8", marginBottom: 6 }}>
                    Candidate ({activeCase.candidate_model}) • {activeCase.candidate_latency_ms} ms
                  </div>
                  <div style={{ fontSize: 13, lineHeight: 1.5 }}>{activeCase.candidate_answer}</div>
                </div>
              </div>

              <div style={{ background: "#0b0f17", border: "1px solid #1f2937", borderRadius: 8, padding: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Judge Verdict • Faithfulness: {activeCase.faithfulness_score} • Grounded: {String(activeCase.grounded)}
                </div>
                <div style={{ fontSize: 13, color: "#d1d5db" }}>{activeCase.judge_reason}</div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: "#9ca3af" }}>LangGraph Execution Trace</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {activeCase.node_trace.map((step, i) => (
                    <div
                      key={`${step.node}-${i}`}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0b0f17", border: "1px solid #1f2937", borderRadius: 8, padding: "8px 12px", fontSize: 12 }}
                    >
                      <div>
                        <strong>{step.node}</strong> <span style={{ color: "#9ca3af" }}>— {step.detail}</span>
                      </div>
                      <span style={{ color: "#38bdf8", whiteSpace: "nowrap", marginLeft: 12 }}>{step.duration_ms} ms</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}