const REQUIRED = ["MONGODB_URI", "JWT_SECRET"];

export function assertEnv() {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length) {
    console.error(`Missing ${missing.join(", ")}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

function origins() {
  const raw = process.env.MALL_WEB_URL || "http://localhost:3000";
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  webOrigins: origins(),
  revalidateUrl: process.env.REVALIDATE_URL || "",
  revalidateSecret: process.env.REVALIDATE_SECRET || "",
  postex: {
    // From the PostEx merchant portal. Empty = the integration is switched off.
    token: (process.env.POSTEX_API_TOKEN || "").trim(),
    baseUrl: (process.env.POSTEX_API_URL || "https://api.postex.pk/services/integration/api/order").replace(/\/+$/, ""),
  },
  mail: {
    // Brevo API key (Settings → SMTP & API → API keys). Empty = no codes are emailed.
    apiKey: (process.env.BREVO_API_KEY || "").trim(),
    apiUrl: process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email",
    from: (process.env.EMAIL_FROM || "contact@mastimall.pk").trim(),
    fromName: "Masti Mall",
    /** Brevo's free plan sends 300 emails a day. */
    dailyLimit: Number(process.env.EMAIL_DAILY_LIMIT) || 300,
    testLog: process.env.EMAIL_TEST === "log",
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID || "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
    bucket: process.env.R2_BUCKET || "",
    publicUrl: process.env.R2_PUBLIC_URL || "",
  },
};
