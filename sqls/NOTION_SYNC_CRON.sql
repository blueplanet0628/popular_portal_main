-- =====================================================
-- NOTION SYNC CRON JOB SETUP
-- =====================================================
-- This script sets up a cron job to automatically sync
-- Notion databases with Supabase every 5 minutes
-- =====================================================

-- Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP requests (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Drop existing cron job if it exists
SELECT cron.unschedule('notion-sync-job') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'notion-sync-job'
);

-- Create cron job to sync every 5 minutes
-- Schedule format: '*/5 * * * *' means every 5 minutes
-- Format: minute hour day month day_of_week
SELECT cron.schedule(
  'notion-sync-job',                    -- Job name
  '*/5 * * * *',                        -- Every 5 minutes
  $$
  SELECT
    net.http_post(
      url:='https://vkyolhvtwyfqzlrmcjew.supabase.co/functions/v1/notion-sync',
      headers:=jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZreW9saHZ0d3lmcXpscm1jamV3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1MjE1MTksImV4cCI6MjA3NTA5NzUxOX0.cV8Zi_95sx5FGqQ2hIQDg3yUz7pEsSVtg0aExtbyJE0'
      ),
      body:='{}'::jsonb
    ) as request_id;
  $$
);

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- View all cron jobs
SELECT 
  jobid,
  jobname,
  schedule,
  active,
  database
FROM cron.job;

-- View recent cron job runs
SELECT 
  jobid,
  runid,
  job_pid,
  database,
  username,
  command,
  status,
  return_message,
  start_time,
  end_time
FROM cron.job_run_details
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'notion-sync-job')
ORDER BY start_time DESC
LIMIT 10;

-- =====================================================
-- MANAGEMENT COMMANDS
-- =====================================================

-- To disable the cron job (without deleting it):
-- UPDATE cron.job SET active = false WHERE jobname = 'notion-sync-job';

-- To enable the cron job:
-- UPDATE cron.job SET active = true WHERE jobname = 'notion-sync-job';

-- To delete the cron job:
-- SELECT cron.unschedule('notion-sync-job');

-- To change the schedule (example: every 15 minutes):
-- SELECT cron.schedule(
--   'notion-sync-job',
--   '*/15 * * * *',
--   $$ ... same command as above ... $$
-- );

-- =====================================================
-- COMMON CRON SCHEDULES
-- =====================================================
-- */5 * * * *    - Every 5 minutes
-- */15 * * * *   - Every 15 minutes
-- */30 * * * *   - Every 30 minutes
-- 0 * * * *      - Every hour (at minute 0)
-- 0 */6 * * *    - Every 6 hours
-- 0 0 * * *      - Every day at midnight
-- 0 9 * * 1      - Every Monday at 9:00 AM
-- =====================================================