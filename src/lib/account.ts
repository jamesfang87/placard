const LOGIN_EMAIL_DOMAIN = "login.placard.app";
const USERNAME_PATTERN = /^[a-z0-9_.]{3,24}$/;

export function normalizeUsernameInput(value: string): string {
  return value.trim().toLowerCase().replace(/^@+/, "");
}

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value);
}

// Supabase Auth identifies password accounts by an email-shaped login string.
// Placard never asks for or stores a real email; each unique username maps to a
// private, non-deliverable identifier used only inside Supabase Auth.
export function usernameToLoginEmail(username: string): string {
  return `${username}@${LOGIN_EMAIL_DOMAIN}`;
}
