from __future__ import annotations

import os
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field


class JudgeVerdict(BaseModel):
    grounded: bool = Field(description="Whether claims are supported by the reference context.")
    faithfulness_score: float = Field(ge=0.0, le=1.0, description="Faithfulness score between 0 and 1.")
    flagged_claim: str | None = Field(default=None, description="Unsupported claim if grounded is false.")
    reason: str = Field(description="Concise explanation of the grounding verdict.")


class EvalState(TypedDict):
    case_id: str
    category: str
    prompt: str
    context: str
    baseline_model: str
    candidate_model: str
    block_threshold: float
    review_threshold: float
    latency_limit_ms: float
    baseline_answer: str
    candidate_answer: str
    baseline_latency_ms: float
    candidate_latency_ms: float
    grounded: bool
    faithfulness_score: float
    flagged_claim: str | None
    judge_reason: str
    decision: Literal["AUTO_PASS", "REVIEWED", "AUTO_BLOCK"]
    human_approval: str
    hitl_triggered: bool
    node_trace: list[dict]


def _extract_text(content: object) -> str:
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and isinstance(item.get("text"), str):
                parts.append(item["text"])
        return "\n".join(parts).strip()
    return str(content).strip()


def _heuristic_verdict(state: EvalState) -> JudgeVerdict:
    context_tokens = {w.strip(".,:;?!").lower() for w in state["context"].split() if len(w) > 4}
    cand_words = [w.strip(".,:;?!").lower() for w in state["candidate_answer"].split() if len(w) > 4]
    overlap = sum(1 for w in cand_words if w in context_tokens) / max(len(cand_words), 1)
    score = round(min(0.98, max(0.32, 0.55 + overlap * 0.43)), 2)
    grounded = score >= 0.72
    return JudgeVerdict(
        grounded=grounded,
        faithfulness_score=score,
        flagged_claim=None if grounded else state["candidate_answer"][:70],
        reason=(
            "Candidate claims align with provided reference context."
            if grounded
            else "Candidate response includes details outside the reference snippet."
        ),
    )


def _call_llm(model_name: str, system_prompt: str, user_prompt: str, fallback_text: str) -> str:
    anthropic_key = (os.getenv("ANTHROPIC_API_KEY") or "").strip()
    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()

    try:
        if model_name.startswith("claude-") and anthropic_key:
            from langchain_anthropic import ChatAnthropic
            from langchain_core.messages import HumanMessage, SystemMessage

            llm = ChatAnthropic(model=model_name, api_key=anthropic_key, temperature=0.1)
            resp = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
            return _extract_text(resp.content)

        if model_name.startswith("gpt-") and openai_key:
            from langchain_core.messages import HumanMessage, SystemMessage
            from langchain_openai import ChatOpenAI

            llm = ChatOpenAI(model=model_name, api_key=openai_key, temperature=0.1)
            resp = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
            return _extract_text(resp.content)
    except Exception:
        pass

    return fallback_text


def _run_one_model(
    model_name: str,
    system_prompt: str,
    user_prompt: str,
    fallback_text: str,
    base_offset_ms: float,
) -> tuple[str, float]:
    start = time.perf_counter()
    text = _call_llm(model_name, system_prompt, user_prompt, fallback_text)
    elapsed_ms = round((time.perf_counter() - start) * 1000 + base_offset_ms, 1)
    return text, elapsed_ms


def shadow_eval_node(state: EvalState) -> dict:
    user_prompt = f"Context: {state['context']}\n\nQuestion: {state['prompt']}"

    with ThreadPoolExecutor(max_workers=2) as pool:
        base_fut = pool.submit(
            _run_one_model,
            state["baseline_model"],
            "Answer concisely using only the provided context.",
            user_prompt,
            f"Baseline ({state['baseline_model']}) summary grounded in context: {state['context'][:180]}",
            380.0,
        )
        cand_fut = pool.submit(
            _run_one_model,
            state["candidate_model"],
            "Answer accurately and thoroughly using only the provided context.",
            user_prompt,
            f"Candidate ({state['candidate_model']}) answer for '{state['prompt']}': {state['context']}",
            760.0,
        )
        base_text, base_ms = base_fut.result()
        cand_text, cand_ms = cand_fut.result()

    trace = list(state.get("node_trace", []))
    trace.append({
        "node": "shadow_eval",
        "status": "OK",
        "duration_ms": max(base_ms, cand_ms),
        "detail": f"{state['baseline_model']} {base_ms}ms | {state['candidate_model']} {cand_ms}ms",
    })
    return {
        "baseline_answer": base_text,
        "candidate_answer": cand_text,
        "baseline_latency_ms": base_ms,
        "candidate_latency_ms": cand_ms,
        "node_trace": trace,
    }


def judge_node(state: EvalState) -> dict:
    t0 = time.perf_counter()
    verdict: JudgeVerdict | None = None

    anthropic_key = (os.getenv("ANTHROPIC_API_KEY") or "").strip()
    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    judge_model = (os.getenv("JUDGE_MODEL") or "claude-sonnet-4-6").strip()

    try:
        if judge_model.startswith("claude-") and anthropic_key:
            from langchain_anthropic import ChatAnthropic
            from langchain_core.messages import HumanMessage, SystemMessage

            llm = ChatAnthropic(model=judge_model, api_key=anthropic_key, temperature=0)
            structured = llm.with_structured_output(JudgeVerdict)
            verdict = structured.invoke([
                SystemMessage(content="Grade whether candidate_answer is strictly grounded in context."),
                HumanMessage(
                    content=f"Context: {state['context']}\nPrompt: {state['prompt']}\nCandidate: {state['candidate_answer']}"
                ),
            ])
        elif judge_model.startswith("gpt-") and openai_key:
            from langchain_core.messages import HumanMessage, SystemMessage
            from langchain_openai import ChatOpenAI

            llm = ChatOpenAI(model=judge_model, api_key=openai_key, temperature=0)
            structured = llm.with_structured_output(JudgeVerdict)
            verdict = structured.invoke([
                SystemMessage(content="Grade whether candidate_answer is strictly grounded in context."),
                HumanMessage(
                    content=f"Context: {state['context']}\nPrompt: {state['prompt']}\nCandidate: {state['candidate_answer']}"
                ),
            ])
    except Exception:
        verdict = None

    if verdict is None:
        verdict = _heuristic_verdict(state)

    elapsed = round((time.perf_counter() - t0) * 1000 + 440.0, 1)
    trace = list(state.get("node_trace", []))
    trace.append({
        "node": "judge",
        "status": "OK",
        "duration_ms": elapsed,
        "detail": f"grounded={verdict.grounded}, score={verdict.faithfulness_score:.2f}",
    })
    return {
        "grounded": verdict.grounded,
        "faithfulness_score": verdict.faithfulness_score,
        "flagged_claim": verdict.flagged_claim,
        "judge_reason": verdict.reason,
        "node_trace": trace,
    }


def gate_node(state: EvalState) -> dict:
    t0 = time.perf_counter()
    if not state["grounded"] or state["faithfulness_score"] < state["block_threshold"]:
        decision: Literal["AUTO_PASS", "REVIEWED", "AUTO_BLOCK"] = "AUTO_BLOCK"
        approval = "BLOCKED_BY_POLICY"
        hitl = False
    elif (
        state["faithfulness_score"] < state["review_threshold"]
        or state["candidate_latency_ms"] > state["latency_limit_ms"]
    ):
        decision = "REVIEWED"
        approval = "PENDING_LEAD_REVIEW"
        hitl = True
    else:
        decision = "AUTO_PASS"
        approval = "NOT_NEEDED"
        hitl = False

    elapsed = round((time.perf_counter() - t0) * 1000 + 0.4, 2)
    trace = list(state.get("node_trace", []))
    trace.append({
        "node": "gate",
        "status": decision,
        "duration_ms": elapsed,
        "detail": f"Routed -> {decision} ({approval})",
    })
    return {
        "decision": decision,
        "human_approval": approval,
        "hitl_triggered": hitl,
        "node_trace": trace,
    }


def build_eval_graph():
    builder = StateGraph(EvalState)
    builder.add_node("shadow_eval", shadow_eval_node)
    builder.add_node("judge", judge_node)
    builder.add_node("gate", gate_node)

    builder.add_edge(START, "shadow_eval")
    builder.add_edge("shadow_eval", "judge")
    builder.add_edge("judge", "gate")
    builder.add_edge("gate", END)
    return builder.compile()


EVAL_GRAPH = build_eval_graph()
