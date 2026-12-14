-- New-dealer funnel: where do dealers stop before (and after) their first deal?
-- Read-only. Run against the production database (rsldb).
-- Covers dealers who signed up in the last 90 days; change the interval below.
--
-- "Last seen" comes from refresh_tokens.created_at: each user keeps one row,
-- replaced on every login or token refresh. users.last_login_at is never
-- written by the backend, so it can't be used.

WITH new_dealers AS (
  SELECT u.id, u.created_at, rt.created_at AS last_seen_at
  FROM users u
  LEFT JOIN refresh_tokens rt ON rt.user_id = u.id
  WHERE u.role = 'dealer'
    AND u.created_at >= NOW() - INTERVAL '90 days'
),
setup AS (
  SELECT dp.user_id
  FROM dealer_profiles dp
  WHERE dp.sports IS NOT NULL AND cardinality(dp.sports) > 0
),
tx AS (
  SELECT t.user_id,
         MIN(t.created_at)                                   AS first_tx_at,
         COUNT(*)                                            AS tx_count,
         COUNT(DISTINCT DATE(t.created_at))                  AS tx_days,
         COUNT(*) FILTER (WHERE t.type::text = 'buy')        AS buys,
         COUNT(*) FILTER (WHERE t.type::text = 'sell')       AS sells
  FROM transactions t
  GROUP BY t.user_id
),
logs AS (
  SELECT DISTINCT user_id FROM daily_logs
)
SELECT
  COUNT(*)                                                             AS "1_signed_up",
  COUNT(s.user_id)                                                     AS "2_finished_setup",
  COUNT(*) FILTER (WHERE d.last_seen_at > d.created_at + INTERVAL '1 day') AS "3_came_back_after_day_1",
  COUNT(l.user_id)                                                     AS "4_started_a_show",
  COUNT(tx.user_id)                                                    AS "5_logged_first_deal",
  COUNT(*) FILTER (WHERE tx.buys > 0 AND tx.sells > 0)                 AS "6_both_bought_and_sold",
  COUNT(*) FILTER (WHERE tx.tx_days >= 2)                              AS "7_deals_on_2plus_days",
  ROUND(EXTRACT(EPOCH FROM PERCENTILE_CONT(0.5) WITHIN GROUP (
    ORDER BY tx.first_tx_at - d.created_at)) / 3600.0, 1)             AS median_hours_to_first_deal
FROM new_dealers d
LEFT JOIN setup s ON s.user_id = d.id
LEFT JOIN logs  l ON l.user_id = d.id
LEFT JOIN tx      ON tx.user_id = d.id;

-- Signed up but never logged a deal: when did they last open the app?
-- (Lots of "same day as signup" = they gave up in the first session.)
SELECT
  COUNT(*) FILTER (WHERE rt.created_at IS NULL
                      OR rt.created_at < u.created_at + INTERVAL '1 hour')  AS left_within_first_hour,
  COUNT(*) FILTER (WHERE rt.created_at >= u.created_at + INTERVAL '1 hour'
                     AND rt.created_at <  u.created_at + INTERVAL '1 day')  AS left_on_day_1,
  COUNT(*) FILTER (WHERE rt.created_at >= u.created_at + INTERVAL '1 day')  AS came_back_but_never_logged
FROM users u
LEFT JOIN refresh_tokens rt ON rt.user_id = u.id
WHERE u.role = 'dealer'
  AND u.created_at >= NOW() - INTERVAL '90 days'
  AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.user_id = u.id);

-- Once the app sends events (app_events table, migration 0026):
-- the last screen each new dealer saw before going quiet, for dealers who
-- never logged a deal. The top rows are where people give up.
WITH stuck AS (
  SELECT u.id
  FROM users u
  WHERE u.role = 'dealer'
    AND u.created_at >= NOW() - INTERVAL '90 days'
    AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.user_id = u.id)
),
last_screen AS (
  SELECT DISTINCT ON (e.user_id) e.user_id, e.screen
  FROM app_events e
  JOIN stuck s ON s.id = e.user_id
  WHERE e.name = 'screen'
  ORDER BY e.user_id, e.occurred_at DESC
)
SELECT screen AS last_screen_before_leaving, COUNT(*) AS dealers
FROM last_screen
GROUP BY screen
ORDER BY dealers DESC;
