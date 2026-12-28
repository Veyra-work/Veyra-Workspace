-- ==============================================================================
-- VEYRA Workspace — Structural Seed ONLY
-- ==============================================================================
-- IMPORTANT: Zero fabricated VEYRA member identities, emails, passwords, tasks,
-- or KPI statistics are seeded here. Workspace Owner is provisioned securely via
-- scripts/bootstrap-owner.ts and configures real team structure inside Settings.
-- ==============================================================================

INSERT INTO workspace_settings (
  id,
  workspace_name,
  timezone,
  week_start_day,
  weekly_update_due_day,
  weekly_update_due_hour,
  weekly_update_due_minute,
  allow_edit_after_submit,
  invite_expiry_hours,
  email_reminders_enabled
)
VALUES (
  1,
  'VEYRA Workspace',
  'Asia/Kolkata',
  1,
  5,
  18,
  0,
  true,
  72,
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO teams (slug, name, description, motif_key, sort_order)
VALUES
  (
    'tech-product',
    'Tech & Product',
    'Responsible for technology, development, engineering, product design and technical delivery.',
    'tech',
    1
  ),
  (
    'business-development',
    'Business Development',
    'Responsible for partnerships, growth opportunities, stakeholder relationships and business strategy.',
    'bizdev',
    2
  ),
  (
    'marketing',
    'Marketing',
    'Responsible for branding, content, social media, campaigns and communications.',
    'marketing',
    3
  )
ON CONFLICT (slug) DO NOTHING;
