import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  prepressPool?: Pool;
  prepressSchemaReady?: Promise<void>;
};

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("[YOUR-DATABASE-PASSWORD]"));
}

export function getPool(): Pool {
  if (!globalForPg.prepressPool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString || connectionString.includes("[YOUR-DATABASE-PASSWORD]")) {
      throw new Error("DATABASE_URL is not configured with a valid password.");
    }
    const caCert = process.env.DATABASE_CA_CERT?.trim();
    globalForPg.prepressPool = new Pool({
      connectionString,
      ssl: caCert ? { rejectUnauthorized: true, ca: caCert } : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: true,
    });
  }
  return globalForPg.prepressPool;
}

async function runSchemaMigration(): Promise<void> {
  const pool = getPool();

  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT,
      email_verified BOOLEAN NOT NULL DEFAULT false,
      plan_tier TEXT NOT NULL DEFAULT 'free',
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      monthly_runs_used INT NOT NULL DEFAULT 0,
      monthly_cycle_start TIMESTAMPTZ NOT NULL DEFAULT now(),
      green_coins INT NOT NULL DEFAULT 0,
      bonus_runs INT NOT NULL DEFAULT 0,
      timezone TEXT DEFAULT 'UTC',
      banned BOOLEAN NOT NULL DEFAULT false,
      ban_reason TEXT,
      totp_enabled BOOLEAN NOT NULL DEFAULT false,
      totp_secret TEXT,
      totp_pending_secret TEXT,
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS user_identities (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      provider_user_id TEXT NOT NULL,
      provider_email TEXT,
      linked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(provider, provider_user_id),
      UNIQUE(user_id, provider)
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      ip TEXT,
      user_agent TEXT,
      device_label TEXT,
      timezone TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS email_otps (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      payload_json JSONB,
      attempts INT NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      consumed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_email_otps_lookup ON email_otps (email, purpose, created_at DESC);

    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      is_active BOOLEAN NOT NULL DEFAULT true,
      totp_enabled BOOLEAN NOT NULL DEFAULT false,
      totp_secret TEXT,
      totp_pending_secret TEXT,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      admin_id INT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      ip TEXT,
      device_label TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS anonymous_quotas (
      id BIGSERIAL PRIMARY KEY,
      day_key DATE NOT NULL,
      identity_type TEXT NOT NULL,
      identity_value TEXT NOT NULL,
      runs_used INT NOT NULL DEFAULT 0,
      bonus_runs INT NOT NULL DEFAULT 0,
      green_coins INT NOT NULL DEFAULT 0,
      last_ip TEXT,
      last_device_hash TEXT,
      last_user_agent TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(day_key, identity_type, identity_value)
    );
    CREATE INDEX IF NOT EXISTS idx_anonymous_quotas_day ON anonymous_quotas (day_key, identity_type, identity_value);

    CREATE TABLE IF NOT EXISTS anonymous_wallets (
      device_hash TEXT PRIMARY KEY,
      green_coins INT NOT NULL DEFAULT 0,
      bonus_runs INT NOT NULL DEFAULT 0,
      total_runs INT NOT NULL DEFAULT 0,
      last_ip TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS coin_ledger (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      device_hash TEXT,
      delta INT NOT NULL,
      balance_after INT NOT NULL,
      reason TEXT NOT NULL,
      tool_slug TEXT,
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_coin_ledger_device ON coin_ledger (device_hash, created_at DESC);

    CREATE TABLE IF NOT EXISTS activity_log (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      email TEXT,
      visitor_id TEXT,
      device_hash TEXT,
      event_type TEXT NOT NULL,
      tool_slug TEXT,
      file_kind TEXT,
      page_count INT,
      ipv4 TEXT,
      ipv6 TEXT,
      continent TEXT,
      country TEXT,
      country_code TEXT,
      region TEXT,
      city TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      postal TEXT,
      flag_emoji TEXT,
      isp TEXT,
      org TEXT,
      timezone_id TEXT,
      is_vpn BOOLEAN NOT NULL DEFAULT false,
      vpn_service TEXT,
      is_proxy BOOLEAN NOT NULL DEFAULT false,
      is_tor BOOLEAN NOT NULL DEFAULT false,
      is_datacenter BOOLEAN NOT NULL DEFAULT false,
      is_mobile BOOLEAN NOT NULL DEFAULT false,
      user_agent TEXT,
      device_label TEXT,
      path TEXT,
      referrer TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_activity_log_created ON activity_log (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_log_user ON activity_log (user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS visitor_daily (
      id BIGSERIAL PRIMARY KEY,
      day_key DATE NOT NULL,
      visitor_hash TEXT NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      country TEXT,
      country_code TEXT,
      city TEXT,
      flag_emoji TEXT,
      device_type TEXT,
      referrer_host TEXT,
      first_path TEXT,
      page_views INT NOT NULL DEFAULT 1,
      tool_runs INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(day_key, visitor_hash)
    );
    CREATE INDEX IF NOT EXISTS idx_visitor_daily_day ON visitor_daily (day_key DESC);

    CREATE TABLE IF NOT EXISTS support_messages (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      admin_reply TEXT,
      replied_by TEXT,
      replied_at TIMESTAMPTZ,
      ipv4 TEXT,
      ipv6 TEXT,
      country TEXT,
      country_code TEXT,
      city TEXT,
      device_label TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_support_messages_created ON support_messages (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_support_messages_status ON support_messages (status, created_at DESC);

    ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_started_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS active_order_ref TEXT;

    CREATE TABLE IF NOT EXISTS promo_codes (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      description TEXT,
      discount_type TEXT NOT NULL DEFAULT 'percent',
      percent_value NUMERIC(6,2) NOT NULL DEFAULT 0,
      max_discount_inr NUMERIC(10,2),
      max_discount_usd NUMERIC(10,2),
      fixed_amount_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
      fixed_amount_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
      min_order_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
      min_order_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
      applicable_plans TEXT NOT NULL DEFAULT 'all',
      applicable_cycles TEXT NOT NULL DEFAULT 'all',
      usage_limit INT,
      per_user_limit INT DEFAULT 1,
      used_count INT NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes (lower(code));

    CREATE TABLE IF NOT EXISTS payment_orders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_ref TEXT UNIQUE NOT NULL,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      plan_tier TEXT NOT NULL,
      billing_cycle TEXT NOT NULL,
      currency TEXT NOT NULL,
      base_amount NUMERIC(10,2) NOT NULL,
      upgrade_credit NUMERIC(10,2) NOT NULL DEFAULT 0,
      promo_code TEXT,
      promo_discount NUMERIC(10,2) NOT NULL DEFAULT 0,
      coins_used INT NOT NULL DEFAULT 0,
      coins_discount NUMERIC(10,2) NOT NULL DEFAULT 0,
      coins_status TEXT NOT NULL DEFAULT 'none',
      promo_usage_recorded BOOLEAN NOT NULL DEFAULT false,
      final_amount NUMERIC(10,2) NOT NULL,
      tax_amount NUMERIC(10,2),
      settlement_amount NUMERIC(10,2),
      settlement_currency TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      status_reason TEXT,
      error_code TEXT,
      error_message TEXT,
      gateway TEXT NOT NULL DEFAULT 'dodo',
      gateway_env TEXT NOT NULL DEFAULT 'test_mode',
      dodo_session_id TEXT,
      dodo_payment_id TEXT,
      dodo_customer_id TEXT,
      dodo_discount_code TEXT,
      dodo_invoice_id TEXT,
      dodo_invoice_url TEXT,
      checkout_url TEXT,
      payment_method TEXT,
      payment_method_type TEXT,
      payment_provider TEXT,
      card_network TEXT,
      card_last_four TEXT,
      card_type TEXT,
      card_exp_month TEXT,
      card_exp_year TEXT,
      card_holder_name TEXT,
      card_issuing_country TEXT,
      billing_city TEXT,
      billing_state TEXT,
      billing_country TEXT,
      billing_zipcode TEXT,
      plan_activated_at TIMESTAMPTZ,
      plan_expires_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ,
      refund_id TEXT,
      refund_status TEXT,
      refunded_at TIMESTAMPTZ,
      admin_note TEXT,
      raw_payload JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders (status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_dodo_session ON payment_orders (dodo_session_id);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_dodo_payment ON payment_orders (dodo_payment_id);
    ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS upgrade_credit NUMERIC(10,2) NOT NULL DEFAULT 0;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_orders_one_active_pending
      ON payment_orders (user_id)
      WHERE status IN ('pending', 'processing');

    CREATE TABLE IF NOT EXISTS webhook_events (
      webhook_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      payment_id TEXT,
      order_ref TEXT,
      processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT site_settings_singleton CHECK (id = 1)
    );
    INSERT INTO site_settings (id, data)
    VALUES (1, '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;

    DO $$
    DECLARE
      tbl RECORD;
    BEGIN
      FOR tbl IN
        SELECT tablename FROM pg_tables WHERE schemaname = 'public'
      LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.tablename);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl.tablename);
      END LOOP;
      REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    END $$;
  `);
}

export async function ensureSchema(): Promise<void> {
  if (!globalForPg.prepressSchemaReady) {
    globalForPg.prepressSchemaReady = runSchemaMigration().catch((err) => {
      globalForPg.prepressSchemaReady = undefined;
      throw err;
    });
  }
  await globalForPg.prepressSchemaReady;
}
