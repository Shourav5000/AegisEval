export type TabId = "live-eval" | "rubric-lab" | "traces";

export interface TelemetryMetrics {
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  timestamp: string;
}

export interface EvaluationRun {
  run_id: string;
  model: string;
  candidate_response: string;
  scores: Record<string, number>;
  telemetry: TelemetryMetrics;
  traceSteps?: string[];
}
