/**
 * Primary administrator email loaded securely from environment variables.
 * Fallback to empty string if not configured in .env.local.
 */
export const PRIMARY_ADMIN_EMAIL: string =
  process.env.NEXT_PUBLIC_PRIMARY_ADMIN_EMAIL || "";

/**
 * Baseline authorized trainer emails.
 * Dynamically extended at runtime from Firestore 'settings/admins'.
 */
export const AUTHORIZED_TRAINER_EMAILS: string[] = PRIMARY_ADMIN_EMAIL
  ? [PRIMARY_ADMIN_EMAIL]
  : [];

/**
 * Checks whether a given email address belongs to an authorized trainer.
 */
export function isAuthorizedTrainer(email?: string | null, dynamicList?: string[]): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const list = dynamicList && dynamicList.length > 0 ? dynamicList : AUTHORIZED_TRAINER_EMAILS;
  return list.some((adminEmail) => adminEmail.trim().toLowerCase() === normalized);
}

