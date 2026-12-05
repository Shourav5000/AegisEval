import asyncio
import time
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
    prompt: str
    context: str
    baseline_model: str
    candidate_model: str
    baseline_answer: str
    candidate_answer: str
    candidate_latency_ms: float
    faithfulness_score: float
    grounded: bool
    judge_reason: str
    decision: str
    human_approval: str | None


async def shadow_eval_node(state: EvalState) -> dict:
    baseline = ChatAnthropic(model=state["baseline_model"], temperature=0)
    candidate = ChatAnthropic(model=state["candidate_model"], temperature=0)

    base_msg = await baseline.ainvoke(
        f"Context: {state['context']}\nQuestion: {state['prompt']}"
    )

    t0 = time.perf_counter()
    cand_msg = await candidate.ainvoke(
        f"Answer using ONLY the context below.\nContext: {state['context']}\nQuestion: {state['prompt']}"
    )
    latency_ms = (time.perf_counter() - t0) * 1000

    return {
        "baseline_answer": str(base_msg.content),
        "candidate_answer": str(cand_msg.content),
        "candidate_latency_ms": round(latency_ms, 1),
    }


async def judge_node(state: EvalState) -> dict:
    # Use a fast model with structured output to audit grounding against context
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

    return {
        "faithfulness_score": round(verdict.faithfulness_score, 2),
        "grounded": verdict.grounded,
        "judge_reason": verdict.reason,
    }


def gate_node(state: EvalState) -> dict:
    # 1. Hard block if ungrounded or faithfulness drops below 0.75
    if not state["grounded"] or state["faithfulness_score"] < 0.75:
        return {
            "decision": "AUTO_BLOCK",
            "human_approval": "BLOCKED_BY_POLICY",
        }

    # 2. Pause for human approval if score is borderline (< 0.9) or latency > 2500 ms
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
        return {
            "decision": "REVIEWED",
            "human_approval": str(approval),
        }

    return {
        "decision": "AUTO_PASS",
        "human_approval": "NOT_NEEDED",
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


async def main():
    app = build_app()
    config = {"configurable": {"thread_id": "aegis-lesson-2"}}

    # Test case: intentionally put a detail in context and see how judge + gate react
    state = await app.ainvoke(
        {
            "prompt": "What is the return window, and can I return items without a receipt?",
            "context": "Items can be returned within 30 days with a receipt. Final sale items cannot be returned.",
            "baseline_model": "claude-haiku-4-5",
            "candidate_model": "claude-sonnet-4-6",
            "baseline_answer": "",
            "candidate_answer": "",
            "candidate_latency_ms": 0.0,
            "faithfulness_score": 0.0,
            "grounded": False,
            "judge_reason": "",
            "decision": "",
            "human_approval": None,
        },
        config=config,
    )

    if "__interrupt__" in state:
        print("Paused at HITL gate:", state["__interrupt__"])
        state = await app.ainvoke(Command(resume="APPROVED_BY_LEAD"), config=config)

    print("Decision:", state["decision"], "| Approval:", state["human_approval"])
    print(f"Faithfulness: {state['faithfulness_score']} | Grounded: {state['grounded']}")
    print("Judge Reason:", state["judge_reason"])
    print("Candidate Answer:", state["candidate_answer"])


if __name__ == "__main__":
    asyncio.run(main())