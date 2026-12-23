-- SQLite 3.25 or later. Fictional data. No tables or files are modified.
-- One row per observation. Snapshot dates are ISO calendar dates.
-- observation_id is a unique integer that breaks ties on the same day.
-- A newer observation supersedes the older one, even if a field is missing.
WITH observations(observation_id, platform, ad_id, creative, captured, first_seen, last_seen, recorded_days) AS (
  VALUES
    (1,'A','01','blue', '2026-12-01','2026-12-01',NULL,        1),
    (2,'A','01','blue', '2026-12-12','2026-12-01','2026-12-03',3),
    (3,'A','02','blue', '2026-12-12','2026-12-07','2026-12-07',1),
    (4,'A','03','green','2026-12-12','2026-12-05','2026-12-09',5),
    (5,'B','01','blue', '2026-12-12','2026-12-01','2026-12-11',11),
    (6,'B','02','red',  '2026-12-12','2026-12-01',NULL,        6),
    (7,'B','03','white','2026-12-12','2026-12-04','2026-12-02',2),
    (8,'B','04','gold', '2026-12-12','2026-12-01','2026-12-03',2)
), ranked AS (
  SELECT *, row_number() OVER (
    PARTITION BY platform, ad_id ORDER BY captured DESC, observation_id DESC
  ) AS recency
  FROM observations
), latest AS (
  SELECT *, CAST(julianday(last_seen) - julianday(first_seen) AS INTEGER) + 1 AS span
  FROM ranked WHERE recency = 1
), classified AS (
  SELECT *, CASE
    WHEN recorded_days IS NULL OR recorded_days <= 0 THEN 'no_length'
    WHEN last_seen IS NULL OR last_seen = '' THEN 'missing_end'
    WHEN date(first_seen,'+0 days') IS NOT first_seen OR first_seen IS NULL
      OR date(last_seen,'+0 days') IS NOT last_seen
      OR date(captured,'+0 days') IS NOT captured OR captured IS NULL
      OR last_seen > captured OR span IS NULL OR span < 1
      OR recorded_days <> span THEN 'conflict'
    ELSE 'included' END AS reason
  FROM latest
), ordered AS (
  SELECT span, row_number() OVER (ORDER BY span) AS position, count(*) OVER () AS n
  FROM classified WHERE reason = 'included'
)
SELECT (SELECT count(*) FROM observations) AS observations,
       count(*) AS distinct_ids,
       count(CASE WHEN reason = 'no_length' THEN 1 END) AS no_length,
       count(CASE WHEN reason = 'missing_end' THEN 1 END) AS missing_end,
       count(CASE WHEN reason = 'conflict' THEN 1 END) AS conflicts,
       count(CASE WHEN reason = 'included' THEN 1 END) AS included,
       round(100.0 * count(CASE WHEN reason = 'included' THEN 1 END) /
             nullif(count(*),0), 2) AS coverage_pct,
       (SELECT avg(span) FROM ordered WHERE position IN ((n+1)/2, (n+2)/2)) AS median_days
FROM classified;
