declare namespace Cloudflare {
  interface Env {
    DB: D1Database
    BUCKET: R2Bucket
    HERDORA_ADMIN_ID?: string
    INFERDEX_API_KEY?: string
    INFERDEX_MODEL?: string
    DEEPSEEK_API_KEY?: string
    DEEPSEEK_MODEL?: string
    ONE_PROVIDER?: string
    OPENAI_API_KEY?: string
    STRIPE_SECRET_KEY?: string
    STRIPE_WEBHOOK_SECRET?: string
    HERDORA_STRIPE_MODE?: string
    STUN_URL?: string
    TURN_URL?: string
    TURN_USERNAME?: string
    TURN_CREDENTIAL?: string
  }
}
