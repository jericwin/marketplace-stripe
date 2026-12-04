const KEY = "marketplace:email";

/** The visitor's email from their last listing or message, so they don't retype it. */
export function rememberedEmail(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberEmail(email: string) {
  try {
    localStorage.setItem(KEY, email.trim().toLowerCase());
  } catch {
    // Private mode or storage disabled: nothing to remember.
  }
}
