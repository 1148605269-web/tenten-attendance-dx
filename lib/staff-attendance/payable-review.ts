export function payableQuarterHourSuggestions(actualWorkMinutes: number) {
  const safeMinutes = Math.max(0, Math.trunc(actualWorkMinutes));
  return {
    down: Math.floor(safeMinutes / 15) * 15,
    up: Math.ceil(safeMinutes / 15) * 15
  };
}

export function canReviewPayableWork(input: {
  calculationStatus: "not_started" | "in_progress" | "ready" | "needs_review";
  anomalyCount: number;
  anomalyReviewStatus: "unreviewed" | "reviewed";
}) {
  return (
    input.calculationStatus === "ready" &&
    (input.anomalyCount === 0 || input.anomalyReviewStatus === "reviewed")
  );
}
