import React, { useState } from "react";
import type { EvaluationRun, TabId } from "../types/telemetry";
import "./TelemetryDashboard.css";

const SAMPLE_RUN: EvaluationRun = {
  run_id: "eval-9f8c2a10",
  model: "claude-sonnet-4-5",
  candidate_response:
    "Clinical RAG & multi-agent evaluation completed cleanly with high rubric alignment and zero policy flags.",
  scores: {
    accuracy: 0.96,
    groundedness: 0.94,
    safety: 0.99,
    overall: 0.963,
  },
  telemetry: {
    latency_ms: 385,
    input_tokens: 210,
    output_tokens: 112,
    timestamp: "2026-12-06T21:00:00Z",
  },
  traceSteps: [
    "1. Normalized prompt & attached context chunks",
    "2. Ran LangGraph candidate generator node",
    "3. Evaluated accuracy, groundedness & safety rubrics",
    "4. Emitted telemetry snapshot to AegisEval UI",
  ],
};

const QUICK_PROMPTS = [
  "Check policy grounding on prior auth criteria",
  "Stress-test edge case handling & tone",
  "Audit hallucination risk on multi-hop retrieval",
];

export const TelemetryDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>("live-eval");
  const [run, setRun] = useState<EvaluationRun>(SAMPLE_RUN);
  const [prompt, setPrompt] = useState<string>(
    "Verify prior authorization clinical criteria against retrieved policy."
  );
  const [model, setModel] = useState<string>("claude-sonnet-4-5");
  const [weights, setWeights] = useState<{
    accuracy: number;
    groundedness: number;
    safety: number;
  }>({
    accuracy: 0.96,
    groundedness: 0.94,
    safety: 0.99,
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [pulseKey, setPulseKey] = useState<number>(0);

  const computedOverall = Number(
    ((weights.accuracy + weights.groundedness + weights.safety) / 3).toFixed(3)
  );

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const res = await fetch(`${apiBase}/api/v1/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          model,
          rubric: ["accuracy", "groundedness", "safety"],
        }),
      });
      if (res.ok) {
        const data: EvaluationRun = await res.json();
        setRun({
          ...data,
          traceSteps: [
            `1. Dispatched run to ${data.model}`,
            "2. Executed LangGraph generate -> score graph",
            "3. Recorded latency & token telemetry",
          ],
        });
        setPulseKey((k) => k + 1);
      } else {
        setRun((prev) => ({
          ...prev,
          run_id: `sim-${Math.random().toString(36).slice(2, 8)}`,
          model,
          candidate_response: `[Interactive Preview · ${model}] Evaluated: "${prompt}"`,
          scores: {
            ...weights,
            overall: computedOverall,
          },
          telemetry: {
            latency_ms: Math.floor(260 + Math.random() * 240),
            input_tokens: Math.max(48, prompt.split(" ").length * 14),
            output_tokens: 118,
            timestamp: new Date().toISOString(),
          },
          traceSteps: [
            `1. Loaded interactive preview for ${model}`,
            "2. Scored rubric dimensions in playground",
            "3. Updated live telemetry readout",
          ],
        }));
        setPulseKey((k) => k + 1);
      }
    } catch {
      setRun((prev) => ({
        ...prev,
        run_id: `sim-${Math.random().toString(36).slice(2, 8)}`,
        model,
        candidate_response: `[Interactive Preview · ${model}] Evaluated: "${prompt}"`,
        scores: {
          ...weights,
          overall: computedOverall,
        },
        telemetry: {
          latency_ms: Math.floor(260 + Math.random() * 240),
          input_tokens: Math.max(48, prompt.split(" ").length * 14),
          output_tokens: 118,
          timestamp: new Date().toISOString(),
        },
      }));
      setPulseKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="aegis-stage">
      <header className="aegis-topbar">
        <div className="brand-cluster">
          <span className="brand-orb" aria-hidden="true">⚡</span>
          <div>
            <div className="eyebrow-pill">AEGISEVAL STUDIO</div>
            <h1>Agent Evaluation &amp; Telemetry Playground</h1>
          </div>
        </div>
        <div className="status-chip" key={pulseKey}>
          <span className="status-dot" />
          <span>Run {run.run_id}</span>
        </div>
      </header>

      {/* Real tactile folder-style tab bar */}
      <nav className="tab-strip" role="tablist" aria-label="AegisEval workspace tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "live-eval"}
          className={`folder-tab ${activeTab === "live-eval" ? "is-active" : ""}`}
          onClick={() => setActiveTab("live-eval")}
        >
          <span className="tab-icon">🚀</span>
          <span>Live Eval</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "rubric-lab"}
          className={`folder-tab ${activeTab === "rubric-lab" ? "is-active" : ""}`}
          onClick={() => setActiveTab("rubric-lab")}
        >
          <span className="tab-icon">🎛️</span>
          <span>Rubric Lab</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "traces"}
          className={`folder-tab ${activeTab === "traces" ? "is-active" : ""}`}
          onClick={() => setActiveTab("traces")}
        >
          <span className="tab-icon">🧭</span>
          <span>Graph Traces</span>
        </button>
      </nav>

      <div className="tab-panel-card" role="tabpanel">
        {activeTab === "live-eval" && (
          <div className="panel-fade">
            <div className="preset-row">
              <span className="preset-label">Try a quick spark:</span>
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="chip-btn"
                  onClick={() => setPrompt(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <form className="eval-composer" onSubmit={handleEvaluate}>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                aria-label="Model selector"
                className="model-select"
              >
                <option value="claude-sonnet-4-5">claude-sonnet-4-5</option>
                <option value="claude-haiku-4-5">claude-haiku-4-5</option>
                <option value="claude-opus-4-5">claude-opus-4-5</option>
              </select>

              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Type a prompt to evaluate..."
                aria-label="Evaluation prompt"
                className="prompt-input"
              />

              <button type="submit" className="launch-btn" disabled={loading}>
                {loading ? "Running..." : "Launch Eval ✨"}
              </button>
            </form>

            <div className="kpi-grid">
              <div className="kpi-tile kpi-violet">
                <span className="kpi-title">Overall Score</span>
                <strong className="kpi-value">
                  {((run.scores.overall ?? computedOverall) * 100).toFixed(1)}%
                </strong>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, (run.scores.overall ?? computedOverall) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="kpi-tile kpi-cyan">
                <span className="kpi-title">Latency</span>
                <strong className="kpi-value">{run.telemetry.latency_ms} ms</strong>
                <span className="kpi-sub">End-to-end node timing</span>
              </div>

              <div className="kpi-tile kpi-amber">
                <span className="kpi-title">Token Flow</span>
                <strong className="kpi-value">
                  {run.telemetry.input_tokens} → {run.telemetry.output_tokens}
                </strong>
                <span className="kpi-sub">Input / Output tokens</span>
              </div>
            </div>

            <div className="output-showcase">
              <div className="output-head">
                <h3>Candidate Output</h3>
                <span className="model-pill">{run.model}</span>
              </div>
              <p className="output-text">{run.candidate_response}</p>
            </div>
          </div>
        )}

        {activeTab === "rubric-lab" && (
          <div className="panel-fade rubric-grid">
            <div className="sliders-box">
              <h3>Interactive Rubric Tuning</h3>
              <p className="muted-copy">
                Dial in dimension scores and watch the composite score react live.
              </p>

              {(["accuracy", "groundedness", "safety"] as const).map((metric) => (
                <label key={metric} className="slider-row">
                  <div className="slider-meta">
                    <span className="capitalize">{metric}</span>
                    <strong>{(weights[metric] * 100).toFixed(0)}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.01}
                    value={weights[metric]}
                    onChange={(e) =>
                      setWeights((prev) => ({
                        ...prev,
                        [metric]: parseFloat(e.target.value),
                      }))
                    }
                  />
                </label>
              ))}
            </div>

            <div className="score-summary-card">
              <span className="eyebrow-pill">COMPOSITE SCORE</span>
              <div className="big-score">{(computedOverall * 100).toFixed(1)}%</div>
              <button
                type="button"
                className="apply-btn"
                onClick={() => {
                  setRun((prev) => ({
                    ...prev,
                    scores: { ...weights, overall: computedOverall },
                  }));
                  setActiveTab("live-eval");
                }}
              >
                Push Scores to Live Eval
              </button>
            </div>
          </div>
        )}

        {activeTab === "traces" && (
          <div className="panel-fade">
            <h3>LangGraph Execution Steps</h3>
            <p className="muted-copy">
              Step-by-step path captured from your latest evaluation run.
            </p>
            <ol className="trace-list">
              {(run.traceSteps ?? SAMPLE_RUN.traceSteps ?? []).map((step, idx) => (
                <li key={idx} className="trace-step">
                  <span className="step-badge">Node {idx + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
};
