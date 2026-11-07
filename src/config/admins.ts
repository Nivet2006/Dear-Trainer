/**
 * List of authorized trainer and administrator email addresses.
 * Only users logged in through these emails can view and access the Trainer Dashboard.
 * 
 * To authorize new trainers, simply add their email addresses to this list.
 */
export const AUTHORIZED_TRAINER_EMAILS: string[] = [
  "onepercentclub.admin@gmail.com",
  // Add additional trainer/faculty emails below:
  // "trainer@gcem.edu.in",
  // "placement.officer@gcem.edu.in",
];

/**
 * Checks whether a given email address belongs to an authorized trainer.
 */
export function isAuthorizedTrainer(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return AUTHORIZED_TRAINER_EMAILS.some((adminEmail) => adminEmail.trim().toLowerCase() === normalized);
}

