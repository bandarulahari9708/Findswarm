const BLOCKED_DUMMY_DOMAINS = new Set([
  'example.com',
  'example.org',
  'test.com',
  'fake.com',
  'invalid.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
]);

/** Validates email syntax and rejects placeholder/disposable domains. */
export function validateEmailAddress(rawEmail: string): string | null {
  const email = rawEmail.trim().toLowerCase();
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!emailRegex.test(email)) {
    return 'Please enter a valid email address (e.g. name@gmail.com).';
  }
  const domain = email.split('@')[1];
  if (BLOCKED_DUMMY_DOMAINS.has(domain)) {
    return `Dummy or disposable email domain (${domain}) is not allowed. Please use your valid email address.`;
  }
  return null;
}

/** Enforces minimum password complexity (8+ chars, upper, lower, and digit). */
export function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}
