import type {
  StaffAttendanceAnomalyCode,
  StaffPunchAction,
  StaffPunchEvent,
  StaffPunchState,
  StaffPunchValidation
} from "@/types/staff-attendance";

const ALLOWED_ACTIONS: Record<StaffPunchState, StaffPunchAction[]> = {
  not_started: ["clock_in"],
  working: ["break_start", "clock_out"],
  on_break: ["break_end", "clock_out"],
  finished: []
};

function nextStateForAction(
  currentState: StaffPunchState,
  action: StaffPunchAction
): { nextState: StaffPunchState; anomaly?: StaffAttendanceAnomalyCode } | null {
  if (currentState === "not_started" && action === "clock_in") {
    return { nextState: "working" };
  }
  if (currentState === "working" && action === "break_start") {
    return { nextState: "on_break" };
  }
  if (currentState === "working" && action === "clock_out") {
    return { nextState: "finished" };
  }
  if (currentState === "on_break" && action === "break_end") {
    return { nextState: "working" };
  }
  if (currentState === "on_break" && action === "clock_out") {
    return { nextState: "finished", anomaly: "missing_break_end" };
  }
  return null;
}

function orderedEvents(events: StaffPunchEvent[]) {
  return [...events].sort(
    (left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt)
  );
}

export function derivePunchState(events: StaffPunchEvent[]): StaffPunchState {
  let state: StaffPunchState = "not_started";

  for (const event of orderedEvents(events)) {
    const transition = nextStateForAction(state, event.type);
    if (!transition) {
      throw new Error(`Invalid punch sequence: ${state} -> ${event.type}`);
    }
    state = transition.nextState;
  }

  return state;
}

export function getAllowedPunchActions(events: StaffPunchEvent[]) {
  return [...ALLOWED_ACTIONS[derivePunchState(events)]];
}

export function validateNextPunch(
  events: StaffPunchEvent[],
  action: StaffPunchAction
): StaffPunchValidation {
  const currentState = derivePunchState(events);
  const transition = nextStateForAction(currentState, action);

  if (!transition) {
    return { allowed: false, currentState };
  }

  return {
    allowed: true,
    currentState,
    nextState: transition.nextState,
    ...(transition.anomaly ? { anomaly: transition.anomaly } : {})
  };
}
