import dns from "dns/promises";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "pokemail.net",
  "spam4.me",
  "10minutemail.com",
  "10minutemail.net",
  "minutemail.com",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "tmpmail.org",
  "tmpmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "cool.fr.nf",
  "jetable.org",
  "trashmail.com",
  "trashmail.net",
  "trashmail.me",
  "throwawaymail.com",
  "getnada.com",
  "nada.email",
  "mohmal.com",
  "fakeinbox.com",
  "dispostable.com",
  "maildrop.cc",
  "mintemail.com",
  "burnermail.io",
  "emailondeck.com",
  "mailnesia.com",
  "mailcatch.com",
  "mytemp.email",
  "tempinbox.com",
  "tempr.email",
  "discard.email",
  "harakirimail.com",
  "inboxbear.com",
  "moakt.com",
  "spamgourmet.com",
  "getairmail.com",
  "dropmail.me",
  "crazymailing.com",
  "example.com",
  "example.org",
  "example.net",
  "test.com",
]);

const TRUSTED_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.in",
  "yahoo.co.uk",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "zoho.com",
  "zohomail.in",
  "aol.com",
  "gmx.com",
  "fastmail.com",
  "tryprepress.xyz",
]);

const EMAIL_RE = /^[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/;

export async function validateLegitimateEmail(
  rawEmail: string
): Promise<{ ok: boolean; email: string; error?: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { ok: false, email, error: "Please enter a valid email address." };
  }

  const domain = email.split("@")[1];
  if (!domain || domain.includes("..")) {
    return { ok: false, email, error: "Please enter a valid email domain." };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      ok: false,
      email,
      error: "Temporary or disposable email addresses are not accepted. Please use a permanent email.",
    };
  }

  if (TRUSTED_DOMAINS.has(domain)) {
    return { ok: true, email };
  }

  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) {
      return {
        ok: false,
        email,
        error: "This email domain does not have active mail servers. Please check for typos.",
      };
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "NOTFOUND") {
      return {
        ok: false,
        email,
        error: "We could not find mail servers for this email domain. Please check for typos.",
      };
    }
  }

  return { ok: true, email };
}
