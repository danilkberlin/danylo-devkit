/** Endings of words that name a secret, also without a separator: `PGPASSWORD`. */
const SECRET_WORD =
  /(?:PASSWORD|PASSWD|PASSPHRASE|PASSCODE|SECRET|TOKEN|CREDENTIAL|APIKEY|PRIVATEKEY)S?$/;

/** Secrets only as a whole word: `KEY`, but not `MONKEY`. */
const SHORT_SECRET_WORD = /^(?:PASS|PWD|PW|CREDS?|KEYS?|SALT|PEPPER)$/;

/** Kinds of keys that everyone may see, or that are not for encryption. */
const OPEN_KEY = /^(?:PUBLIC|PUBLISHABLE|PUB|SITE|CACHE|SORT|PRIMARY|FOREIGN|PARTITION)$/;

/** Last words of settings that are only about a secret: `TOKEN_TTL`, `PASSWORD_MIN_LENGTH`. */
const SETTING_WORD =
  /^(?:TTL|LENGTH|SIZE|COUNT|LIMIT|MIN|MAX|DAYS|HOURS|MINUTES|SECONDS|MS|AGE|EXPIRY|EXPIRES|EXPIRATION|LIFETIME|TIMEOUT|INTERVAL|ROTATION|ENABLED|DISABLED|REQUIRED|URL|URI|ENDPOINT|HOST|PATH|FILE|DIR|NAME|TYPE|FORMAT|PREFIX|HEADER|ISSUER|AUDIENCE|ALG|ALGORITHM|ROUNDS|PROVIDER)$/;

const SECRET_VALUES: readonly RegExp[] = [
  // A password in a URL, such as the one of a database.
  /^[a-z][a-z\d+.-]*:\/\/[^\s/?#:]*:[^\s/?#]+@/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  // JSON Web Token
  /^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/,
  // AWS, GitHub, GitLab, Slack, Stripe, Google, npm, and OpenAI or Anthropic
  /^(?:AKIA|ASIA)[A-Z\d]{16}$/,
  /^(?:gh[oprsu]_|github_pat_|glpat-|xox[abeoprs]-|[rs]k_(?:live|test)_|whsec_|AIza|npm_|sk-)[\w-]{16,}$/,
  /^https:\/\/hooks\.slack\.com\/services\/./,
  /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/./,
];

/** The words of `DB_PASSWORD`, `db.password` and `dbPassword`, in capitals. */
function wordsOf(name: string): string[] {
  return name
    .replace(/([a-z\d])([A-Z])/g, "$1_$2")
    .toUpperCase()
    .split(/[^A-Z\d]+/)
    .filter(Boolean);
}

function namesSecret(name: string): boolean {
  const words = wordsOf(name);
  if (SETTING_WORD.test(words.at(-1) ?? "")) return false;
  return words.some((word, index) => {
    if (SECRET_WORD.test(word)) return true;
    if (!SHORT_SECRET_WORD.test(word)) return false;
    // The shell keeps the current folder in PWD.
    if (word === "PWD") return words.length > 1;
    return !(word.startsWith("KEY") && OPEN_KEY.test(words[index - 1] ?? ""));
  });
}

/**
 * Guesses whether a variable is a secret, by its name and by values that are easy to recognize.
 * It can be wrong both ways, so it must not decide alone whether a value is shown.
 */
export function looksSecret(name: string, value: string): boolean {
  return namesSecret(name) || SECRET_VALUES.some((pattern) => pattern.test(value));
}
