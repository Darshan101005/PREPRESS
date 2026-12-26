import { ensureSchema, getPool, isDatabaseConfigured } from "./db";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "../site-settings-types";

let tableEnsured = false;

async function ensureSiteSettingsTable(): Promise<void> {
  if (tableEnsured) return;
  await ensureSchema();
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      id INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT site_settings_singleton CHECK (id = 1)
    );
    INSERT INTO site_settings (id, data)
    VALUES (1, '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;
    ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
  `);
  tableEnsured = true;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isDatabaseConfigured()) {
    return mergeSiteSettings(DEFAULT_SITE_SETTINGS);
  }
  try {
    await ensureSiteSettingsTable();
    const pool = getPool();
    const res = await pool.query(`SELECT data FROM site_settings WHERE id = 1`);
    return mergeSiteSettings(res.rows[0]?.data as Partial<SiteSettings> | undefined);
  } catch {
    return mergeSiteSettings(DEFAULT_SITE_SETTINGS);
  }
}

export async function saveSiteSettings(
  partial: Partial<SiteSettings>
): Promise<SiteSettings> {
  await ensureSiteSettingsTable();
  const current = await getSiteSettings();
  const merged = mergeSiteSettings({
    site: { ...current.site, ...(partial.site || {}) },
    maintenance: { ...current.maintenance, ...(partial.maintenance || {}) },
    pricing: { ...current.pricing, ...(partial.pricing || {}) },
    coins: { ...current.coins, ...(partial.coins || {}) },
    payments: {
      disabledMessage: partial.payments?.disabledMessage ?? current.payments.disabledMessage,
      dodo: { ...current.payments.dodo, ...(partial.payments?.dodo || {}) },
    },
    tools: { ...current.tools, ...(partial.tools || {}) },
    legal: { ...current.legal, ...(partial.legal || {}) },
  });

  const pool = getPool();
  await pool.query(
    `UPDATE site_settings SET data = $1::jsonb, updated_at = now() WHERE id = 1`,
    [JSON.stringify(merged)]
  );
  return merged;
}
