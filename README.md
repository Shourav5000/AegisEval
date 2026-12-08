# AegisEval — Shadow Symmetry & LLM Release Governance

**Live App:** [https://aegis-eval.cloud.run](https://aegis-eval.cloud.run)

AegisEval is a full-stack LLM evaluation, grounding verification, and release-governance platform built with **LangGraph**, **FastAPI**, **React (Vite)**, and **Google Cloud Run**. It runs shadow evaluations across baseline and candidate models, scores faithfulness against source context via structured LLM-as-a-Judge verdicts (with a deterministic heuristic fallback), and routes outputs through automated policy gates (`AUTO_PASS`, `REVIEWED` / HITL, or `AUTO_BLOCK`).

---

## Pipeline Architecture

AegisEval orchestrates a three-node **LangGraph** state graph (`EVAL_GRAPH`) exposed through FastAPI and paired with a Mission Control React UI:

1. **`01 SHADOW` (`shadow_eval_node`) — Parallel Shadow Execution**
   * Executes baseline and candidate models concurrently on identical prompts and reference contexts using `ThreadPoolExecutor`, recording wall-clock latency deltas and model responses.
2. **`02 JUDGE` (`judge_node`) — Structured Grounding Check**
   * Evaluates candidate claims against the provided context using Pydantic-enforced `JudgeVerdict` output (`grounded`, `faithfulness_score`, `flagged_claim`, `reason`), falling back to a token-overlap heuristic when live LLM credentials are unavailable or fail.
3. **`03 GATE` (`gate_node`) — Policy Router & HITL Governance**
   * Routes evaluations automatically based on policy thresholds:
     * **`AUTO_BLOCK`**: Ungrounded output or faithfulness below `block_threshold`.
     * **`REVIEWED` (HITL)**: Faithfulness below `review_threshold` or candidate latency above `latency_limit_ms`.
     * **`AUTO_PASS`**: Grounded output within latency and faithfulness thresholds cleared for delivery (`04 SHIP`).

---

## Tech Stack

* **Orchestration & LLMs:** LangGraph (`StateGraph`), LangChain (`ChatAnthropic`, `ChatOpenAI`), Pydantic v2
* **Backend:** Python 3.12, FastAPI, Uvicorn
* **Frontend:** React, TypeScript, Vite
* **Cloud & Security:** Google Cloud Run (`us-east1`), GCP Secret Manager, Docker

---

## Repository Layout

```text
AegisEval/
├── main.py          # FastAPI routes (/health, /api/evaluate, /api/runs, HITL updates) & static SPA serving
├── graph.py         # LangGraph evaluation graph (shadow_eval -> judge -> gate) & JudgeVerdict schema
├── Dockerfile       # Container image combining Python 3.12 backend and pre-built dashboard/dist
├── requirements.txt # Python dependencies
└── dashboard/       # React + Vite frontend source and build output (dist/)
```

---

## Local Development

### Backend
```bash
python -m venv .venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd dashboard
npm install
npm run dev
```

---

## Deployment

Build `dashboard/dist` and deploy to **Google Cloud Run** (`aegis-eval-gcp`, `us-east1`) with secrets mounted from **GCP Secret Manager**:

```bash
cd dashboard && npm run build && cd ..
gcloud run deploy aegis-eval-api \
  --source . \
  --region us-east1 \
  --no-invoker-iam-check \
  --set-secrets="ANTHROPIC_API_KEY=anthropic-api-key:latest" \
  --project aegis-eval-gcp
```

**Author:** [Shourav Mandal](https://github.com/Shourav5000)
