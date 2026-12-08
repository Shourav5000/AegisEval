from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from graph import EVAL_GRAPH, EvalState

app = FastAPI(title="AegisEval API", version="1.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class EvaluateRequest(BaseModel):
    case_id: str | None = None
    category: str = "Live Shadow Eval"
    prompt: str = Field(..., min_length=1)
    context: str = Field(
        default="Standard policy context: verify claims strictly against provided reference facts."
    )
    baseline_model: str = "claude-haiku-4-5"
    candidate_model: str = "claude-sonnet-4-6"
    block_threshold: float = 0.75
    review_threshold: float = 0.90
    latency_limit_ms: float = 2500.0


class DecisionUpdateRequest(BaseModel):
    decision: Literal["AUTO_PASS", "AUTO_BLOCK", "REVIEWED"]
    human_approval: str


RUN_STORE: list[dict] = []


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "aegiseval-api",
        "author": "Shourav Mandal",
        "llm_keys_configured": bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("OPENAI_API_KEY")),
    }


@app.post("/api/evaluate")
def evaluate_case(req: EvaluateRequest) -> dict:
    case_id = req.case_id or f"LIVE-{int(datetime.now(timezone.utc).timestamp()) % 10000}"
    initial_state: EvalState = {
        "case_id": case_id,
        "category": req.category,
        "prompt": req.prompt,
        "context": req.context,
        "baseline_model": req.baseline_model,
        "candidate_model": req.candidate_model,
        "block_threshold": req.block_threshold,
        "review_threshold": req.review_threshold,
        "latency_limit_ms": req.latency_limit_ms,
        "baseline_answer": "",
        "candidate_answer": "",
        "baseline_latency_ms": 0.0,
        "candidate_latency_ms": 0.0,
        "grounded": True,
        "faithfulness_score": 0.0,
        "flagged_claim": None,
        "judge_reason": "",
        "decision": "AUTO_PASS",
        "human_approval": "NOT_NEEDED",
        "hitl_triggered": False,
        "node_trace": [],
    }
    out = EVAL_GRAPH.invoke(initial_state)
    tokens = len((req.prompt + req.context + out["candidate_answer"]).split()) * 2
    cost = round(tokens * 0.000004, 4)

    return {
        "case_id": out["case_id"],
        "category": out["category"],
        "plain_story": (
            f"Grounded ({int(out['faithfulness_score'] * 100)}%) via {out['candidate_model']}."
            if out["grounded"]
            else f"Blocked: {out['judge_reason']}"
        ),
        "prompt": out["prompt"],
        "context": out["context"],
        "baseline_model": out["baseline_model"],
        "candidate_model": out["candidate_model"],
        "baseline_answer": out["baseline_answer"],
        "candidate_answer": out["candidate_answer"],
        "baseline_latency_ms": out["baseline_latency_ms"],
        "candidate_latency_ms": out["candidate_latency_ms"],
        "estimated_tokens": tokens,
        "estimated_cost_usd": cost,
        "faithfulness_score": out["faithfulness_score"],
        "grounded": out["grounded"],
        "flagged_claim": out["flagged_claim"],
        "judge_reason": out["judge_reason"],
        "decision": out["decision"],
        "human_approval": out["human_approval"],
        "hitl_triggered": out["hitl_triggered"],
        "node_trace": out["node_trace"],
    }


@app.get("/api/runs")
def list_runs() -> dict:
    return {"runs": RUN_STORE}


@app.post("/api/runs")
def save_run(snapshot: dict) -> dict:
    RUN_STORE.insert(0, snapshot)
    del RUN_STORE[25:]
    return {"saved": True, "count": len(RUN_STORE)}


@app.patch("/api/cases/{case_id}/decision")
def update_case_decision(case_id: str, body: DecisionUpdateRequest) -> dict:
    if not case_id:
        raise HTTPException(status_code=400, detail="Missing case_id")
    return {
        "case_id": case_id,
        "decision": body.decision,
        "human_approval": body.human_approval,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


STATIC_DIR = Path(__file__).parent / "static"

if STATIC_DIR.exists():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        candidate = (STATIC_DIR / full_path).resolve()
        if full_path and candidate.is_file() and STATIC_DIR.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(STATIC_DIR / "index.html")