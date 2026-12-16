const TOUR_PENDING_PREFIX = "placard.intro-tour-pending.v1.";
const TOUR_COMPLETE_PREFIX = "placard.intro-tour-complete.v1.";

function pendingKey(userId: string): string {
  return `${TOUR_PENDING_PREFIX}${userId}`;
}

function completeKey(userId: string): string {
  return `${TOUR_COMPLETE_PREFIX}${userId}`;
}

export function markIntroTourPending(userId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(pendingKey(userId), "true");
    window.localStorage.removeItem(completeKey(userId));
  } catch (error) {
    console.warn("Could not save the intro tour state.", error);
  }
}

export function readIntroTourPending(userId: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return (
      window.localStorage.getItem(pendingKey(userId)) === "true" &&
      window.localStorage.getItem(completeKey(userId)) !== "true"
    );
  } catch (error) {
    console.warn("Could not read the intro tour state.", error);
    return false;
  }
}

export function finishIntroTour(userId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(completeKey(userId), "true");
    window.localStorage.removeItem(pendingKey(userId));
  } catch (error) {
    console.warn("Could not save the intro tour state.", error);
  }
}
