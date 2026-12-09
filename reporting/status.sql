-- SQLite equivalent of a read-only procedure with typed, bound input parameters.
-- @as_of is a snapshot clock for this current-state export, not a time-travel query.
SELECT id, title, program_area, request_kind, stage, priority, submitted_at_utc, target_at_utc,
       release_reference, released_at_utc, total_tests, passed_tests, latest_uat,
       CASE
           WHEN released_at_utc IS NOT NULL AND released_at_utc <= target_at_utc THEN 'Met'
           WHEN released_at_utc IS NOT NULL THEN 'Missed'
           WHEN @as_of > target_at_utc THEN 'Overdue'
           ELSE 'Open'
       END AS sla_status
FROM request_status
WHERE (@program_area IS NULL OR program_area = @program_area)
  AND submitted_at_utc >= @submitted_since AND submitted_at_utc <= @as_of
ORDER BY priority, submitted_at_utc, id;
