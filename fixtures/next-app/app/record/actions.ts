'use server';

// The Server Action that saves the email of the record: it returns the text the record keeps.
export async function saveEmail(email: string): Promise<string> {
  return email.trim();
}
