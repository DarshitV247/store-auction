// The Provenix AI conversation, kept in this browser so closing the chat or reloading the page
// doesn't lose it. One per person (and one for a guest); logging out forgets them, so the next
// person to sign in here, or the same one after logging out, starts afresh.

const PREFIX = "provenix-ai-chat:";
/** Enough to pick the conversation back up; older turns aren't sent to the model anyway. */
const KEEP = 60;

const keyFor = (owner: string | null) => `${PREFIX}${owner ?? "guest"}`;

export function readChat<T>(owner: string | null): T[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(owner)) ?? "null");
    return Array.isArray(saved) && saved.length ? (saved as T[]) : null;
  } catch {
    return null;
  }
}

export function saveChat(owner: string | null, messages: unknown[]): void {
  try {
    localStorage.setItem(keyFor(owner), JSON.stringify(messages.slice(-KEEP)));
  } catch {
    // Private windows and blocked storage: the chat just isn't kept across reloads.
  }
}

/** Forget every kept conversation; `keepGuest` leaves the signed-out visitor's own one. */
export function forgetChats({ keepGuest = false } = {}): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX) && !(keepGuest && key === keyFor(null))) localStorage.removeItem(key);
    }
  } catch {
    // Nothing kept, nothing to forget.
  }
}
