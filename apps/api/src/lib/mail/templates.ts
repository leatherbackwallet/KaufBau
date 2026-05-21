/** Plain HTML + text templates for transactional emails. */

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function buildVerifyEmail(verifyUrl: string, locale = "de"): EmailTemplate {
  const subject = locale === "de" ? "E-Mail-Adresse bestätigen" : "Verify your email address";
  const heading = locale === "de" ? "E-Mail-Adresse bestätigen" : "Confirm your email";
  const body =
    locale === "de"
      ? `Klicke auf den folgenden Link, um deine E-Mail-Adresse zu bestätigen (gültig 24 Stunden):`
      : "Click the link below to verify your email address (valid 24 hours):";

  return {
    subject,
    html: `<p>${heading}</p><p>${body}</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
    text: `${heading}\n\n${body}\n\n${verifyUrl}`,
  };
}

export function buildPasswordReset(resetUrl: string, locale = "de"): EmailTemplate {
  const subject = locale === "de" ? "Passwort zurücksetzen" : "Reset your password";
  const heading = locale === "de" ? "Passwort zurücksetzen" : "Reset your password";
  const body =
    locale === "de"
      ? `Klicke auf den folgenden Link, um dein Passwort zurückzusetzen (gültig 15 Minuten):`
      : "Click the link below to reset your password (valid 15 minutes):";

  return {
    subject,
    html: `<p>${heading}</p><p>${body}</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
    text: `${heading}\n\n${body}\n\n${resetUrl}`,
  };
}
