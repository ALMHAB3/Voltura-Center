export type AccessRole = "owner" | "admin";
export function configuredOwner(value: string | undefined): string | null {
  const emails = (value ?? "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  // Never accidentally make a comma-separated team list into several owners.
  return emails.length === 1 ? emails[0]! : null;
}

export function verifiedEmail(email: string | null | undefined, confirmedAt: string | null | undefined): string | null {
  return email && confirmedAt ? email.trim().toLowerCase() : null;
}
