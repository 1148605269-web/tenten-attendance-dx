export const STAFF_LOGIN_MAX_FAILURES = 5;
export const STAFF_LOGIN_LOCK_MS = 15 * 60 * 1000;

export type StaffLoginFailureState = {
  failedLoginAttempts: number;
  lockedUntil: string | null;
};

export function isLoginLocked(
  state: StaffLoginFailureState,
  now = new Date()
) {
  if (!state.lockedUntil) return false;
  const lockedUntil = new Date(state.lockedUntil);
  return Number.isFinite(lockedUntil.getTime()) && lockedUntil.getTime() > now.getTime();
}

export function recordLoginFailure(
  state: StaffLoginFailureState,
  now = new Date()
): StaffLoginFailureState {
  const previousLock = state.lockedUntil ? new Date(state.lockedUntil) : null;
  const lockExpired = previousLock !== null && previousLock.getTime() <= now.getTime();
  const failedLoginAttempts = (lockExpired ? 0 : state.failedLoginAttempts) + 1;

  return {
    failedLoginAttempts,
    lockedUntil:
      failedLoginAttempts >= STAFF_LOGIN_MAX_FAILURES
        ? new Date(now.getTime() + STAFF_LOGIN_LOCK_MS).toISOString()
        : null
  };
}

export function clearLoginFailures(
  _state: StaffLoginFailureState
): StaffLoginFailureState {
  void _state;
  return { failedLoginAttempts: 0, lockedUntil: null };
}
