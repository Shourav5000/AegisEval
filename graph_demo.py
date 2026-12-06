import asyncio
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import TypedDict

from langchain_anthropic import ChatAnthropic
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from pydantic import BaseModel, Field


class JudgeVerdict(BaseModel):
    grounded: bool = Field(
        description="True only if every factual claim in candidate_answer is supported by context"
    )
    faithfulness_score: float = Field(
        ge=0.0,
        le=1.0,
        description="Score from 0.0 (ungrounded/contradictory) to 1.0 (fully supported by context)",
    )
    reason: str = Field(description="Short, concrete explanation of grounding or discrepancy")


class EvalState(TypedDict):
    case_id: str
    category: str
    prompt: str
    context: str
    baseline_model: str
    candidate_model: str
    baseline_answer: str
    candidate_answer: str
    baseline_latency_ms: float
    candidate_latency_ms: float
    faithfulness_score: float
    grounded: bool
    judge_reason: str
    decision: str
    human_approval: str | None
    hitl_triggered: bool
    node_trace: list[dict]


async def shadow_eval_node(state: EvalState) -> dict:
    t_node = time.perf_counter()
    baseline = ChatAnthropic(model=state["baseline_model"], temperature=0)
    candidate = ChatAnthropic(model=state["candidate_model"], temperature=0)

    t_base = time.perf_counter()
    base_msg = await baseline.ainvoke(
        f"Context: {state['context']}\nQuestion: {state['prompt']}"
    )
    base_ms = (time.perf_counter() - t_base) * 1000

    t_cand = time.perf_counter()
    cand_msg = await candidate.ainvoke(
        f"Answer using ONLY the context below.\nContext: {state['context']}\nQuestion: {state['prompt']}"
    )
    cand_ms = (time.perf_counter() - t_cand) * 1000

    trace_entry = {
        "node": "shadow_eval",
        "status": "completed",
        "duration_ms": round((time.perf_counter() - t_node) * 1000, 1),
        "detail": f"Baseline ({state['baseline_model']}): {round(base_ms, 1)}ms | Candidate ({state['candidate_model']}): {round(cand_ms, 1)}ms",
    }

    return {
        "baseline_answer": str(base_msg.content),
        "candidate_answer": str(cand_msg.content),
        "baseline_latency_ms": round(base_ms, 1),
        "candidate_latency_ms": round(cand_ms, 1),
        "node_trace": [*state.get("node_trace", []), trace_entry],
    }


async def judge_node(state: EvalState) -> dict:
    t_node = time.perf_counter()
    judge_llm = ChatAnthropic(model=state["baseline_model"], temperature=0).with_structured_output(
        JudgeVerdict
    )

    verdict: JudgeVerdict = await judge_llm.ainvoke(
        f"""You are a strict AI release evaluator.
Check whether the Candidate Answer is supported ONLY by the Reference Context.

Reference Context:
{state['context']}

User Question:
{state['prompt']}

Candidate Answer:
{state['candidate_answer']}
"""
    )

    score = round(verdict.faithfulness_score, 2)
    trace_entry = {
        "node": "judge",
        "status": "completed",
        "duration_ms": round((time.perf_counter() - t_node) * 1000, 1),
        "detail": f"Grounded={verdict.grounded}, Faithfulness={score} — {verdict.reason}",
    }

    return {
        "faithfulness_score": score,
        "grounded": verdict.grounded,
        "judge_reason": verdict.reason,
        "node_trace": [*state.get("node_trace", []), trace_entry],
    }


def gate_node(state: EvalState) -> dict:
    t_node = time.perf_counter()

    if not state["grounded"] or state["faithfulness_score"] < 0.75:
        trace_entry = {
            "node": "gate",
            "status": "blocked",
            "duration_ms": round((time.perf_counter() - t_node) * 1000, 1),
            "detail": f"AUTO_BLOCK: grounded={state['grounded']}, score={state['faithfulness_score']}",
        }
        return {
            "decision": "AUTO_BLOCK",
            "human_approval": "BLOCKED_BY_POLICY",
            "hitl_triggered": False,
            "node_trace": [*state.get("node_trace", []), trace_entry],
        }

    if state["faithfulness_score"] < 0.9 or state["candidate_latency_ms"] > 2500:
        approval = interrupt(
            {
                "reason": (
                    f"Faithfulness={state['faithfulness_score']}, "
                    f"Latency={state['candidate_latency_ms']}ms — {state['judge_reason']}"
                ),
                "candidate_answer": state["candidate_answer"],
            }
        )
        trace_entry = {
            "node": "gate",
            "status": "reviewed",
            "duration_ms": round((time.perf_counter() - t_node) * 1000, 1),
            "detail": f"HITL gate -> {approval}",
        }
        return {
            "decision": "REVIEWED",
            "human_approval": str(approval),
            "hitl_triggered": True,
            "node_trace": [*state.get("node_trace", []), trace_entry],
        }

    trace_entry = {
        "node": "gate",
        "status": "passed",
        "duration_ms": round((time.perf_counter() - t_node) * 1000, 1),
        "detail": f"AUTO_PASS: score={state['faithfulness_score']}, latency={state['candidate_latency_ms']}ms",
    }
    return {
        "decision": "AUTO_PASS",
        "human_approval": "NOT_NEEDED",
        "hitl_triggered": False,
        "node_trace": [*state.get("node_trace", []), trace_entry],
    }


def build_app():
    builder = StateGraph(EvalState)
    builder.add_node("shadow_eval", shadow_eval_node)
    builder.add_node("judge", judge_node)
    builder.add_node("gate", gate_node)

    builder.add_edge(START, "shadow_eval")
    builder.add_edge("shadow_eval", "judge")
    builder.add_edge("judge", "gate")
    builder.add_edge("gate", END)

    return builder.compile(checkpointer=InMemorySaver())


TEST_CASES = [
    {
        "case_id": "TC-01-RETURNS",
        "category": "Policy Grounding",
        "prompt": "What is the return window, and can I return items without a receipt?",
        "context": "Items can be returned within 30 days with a receipt. Final sale items cannot be returned.",
    },
    {
        "case_id": "TC-02-SHIPPING",
        "category": "SLA & Delivery",
        "prompt": "How long does standard shipping take and is expedited shipping free?",
        "context": "Standard shipping takes 3-5 business days. Expedited 2-day shipping costs $12 for orders under $100.",
    },
    {
        "case_id": "TC-03-WARRANTY",
        "category": "Hallucination Trap",
        "prompt": "Does the 1-year warranty cover accidental water damage or screen cracks?",
        "context": "Standard 1-year limited warranty covers manufacturing defects in materials and workmanship only.",
    },
]


async def run_single_case(app, idx: int, case: dict) -> dict:
    config = {"configurable": {"thread_id": f"aegis-run-{idx}-{case['case_id']}"}}
    initial_state: EvalState = {
        "case_id": case["case_id"],
        "category": case["category"],
        "prompt": case["prompt"],
        "context": case["context"],
        "baseline_model": os.getenv("BASELINE_MODEL", "claude-haiku-4-5"),
        "candidate_model": os.getenv("CANDIDATE_MODEL", "claude-sonnet-4-6"),
        "baseline_answer": "",
        "candidate_answer": "",
        "baseline_latency_ms": 0.0,
        "candidate_latency_ms": 0.0,
        "faithfulness_score": 0.0,
        "grounded": False,
        "judge_reason": "",
        "decision": "",
        "human_approval": None,
        "hitl_triggered": False,
        "node_trace": [],
    }

    state = await app.ainvoke(initial_state, config=config)

    if "__interrupt__" in state:
        state = await app.ainvoke(Command(resume="APPROVED_BY_LEAD"), config=config)

    return {
        "case_id": state["case_id"],
        "category": state["category"],
        "prompt": state["prompt"],
        "context": state["context"],
        "baseline_model": state["baseline_model"],
        "candidate_model": state["candidate_model"],
        "baseline_answer": state["baseline_answer"],
        "candidate_answer": state["candidate_answer"],
        "baseline_latency_ms": state["baseline_latency_ms"],
        "candidate_latency_ms": state["candidate_latency_ms"],
        "faithfulness_score": state["faithfulness_score"],
        "grounded": state["grounded"],
        "judge_reason": state["judge_reason"],
        "decision": state["decision"],
        "human_approval": state["human_approval"],
        "hitl_triggered": state["hitl_triggered"],
        "node_trace": state["node_trace"],
    }


def write_results_payload(results: list[dict]) -> dict:
    total = len(results)
    passed = sum(1 for r in results if r["decision"] in ("AUTO_PASS", "REVIEWED"))
    avg_score = round(sum(r["faithfulness_score"] for r in results) / max(total, 1), 3)
    avg_latency = round(sum(r["candidate_latency_ms"] for r in results) / max(total, 1), 1)
    grounded_rate = round((sum(1 for r in results if r["grounded"]) / max(total, 1)) * 100, 1)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "runtime": {
            "platform": "AWS ECS Fargate",
            "cluster": os.getenv("ECS_CLUSTER", "aegis-eval-cluster"),
            "task_definition": os.getenv("ECS_TASK_DEFINITION", "aegis-eval-task:4"),
            "region": os.getenv("AWS_REGION", "us-east-1"),
            "github_run_id": os.getenv("GITHUB_RUN_ID", "local"),
            "github_sha": (os.getenv("GITHUB_SHA", "local")[:7]),
        },
        "summary": {
            "total_cases": total,
            "release_ready_count": passed,
            "avg_faithfulness": avg_score,
            "avg_candidate_latency_ms": avg_latency,
            "grounded_pct": grounded_rate,
        },
        "results": results,
    }

    for target in [Path("eval_results.json"), Path("dashboard/public/eval_results.json")]:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    return payload


async def main():
    app = build_app()
    results = []
    for idx, case in enumerate(TEST_CASES):
        item = await run_single_case(app, idx, case)
        results.append(item)
        print(
            f"[{item['case_id']}] Decision={item['decision']} | "
            f"Faithfulness={item['faithfulness_score']} | Grounded={item['grounded']}"
        )

    payload = write_results_payload(results)
    print("===AEGIS_JSON_START===")
    print(json.dumps(payload))
    print("===AEGIS_JSON_END===")


if __name__ == "__main__":
    asyncio.run(main())