PRAGMA foreign_keys = ON;

CREATE TABLE release (
    id INTEGER PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    released_at_utc TEXT NOT NULL,
    release_notes TEXT NOT NULL,
    rollback_plan TEXT NOT NULL
);

CREATE TABLE change_request (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    problem TEXT NOT NULL,
    program_area TEXT NOT NULL CHECK (program_area IN ('Product Registration', 'Use Reporting')),
    request_kind TEXT NOT NULL CHECK (request_kind IN ('Production fix', 'Enhancement')),
    stage TEXT NOT NULL CHECK (stage IN ('Intake', 'Triage', 'Pending approval', 'In progress', 'Ready for UAT', 'Released')),
    priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3')),
    submitted_at_utc TEXT NOT NULL,
    uat_cycle TEXT,
    release_id INTEGER REFERENCES release(id) ON DELETE RESTRICT,
    CHECK ((stage = 'Released') = (release_id IS NOT NULL))
);

CREATE TABLE test_case (
    id INTEGER PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES change_request(id) ON DELETE RESTRICT,
    scenario TEXT NOT NULL,
    result TEXT NOT NULL CHECK (result IN ('Pending', 'Passed', 'Failed'))
);

CREATE TABLE uat_signoff (
    id INTEGER PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES change_request(id) ON DELETE RESTRICT,
    reviewer TEXT NOT NULL,
    uat_cycle TEXT NOT NULL,
    decision TEXT NOT NULL CHECK (decision IN ('Accepted', 'Rejected')),
    decided_at_utc TEXT NOT NULL,
    notes TEXT NOT NULL
);

CREATE INDEX ix_request_area_submitted ON change_request(program_area, submitted_at_utc);
CREATE INDEX ix_test_case_request ON test_case(request_id);
CREATE INDEX ix_signoff_request ON uat_signoff(request_id, uat_cycle, decided_at_utc DESC, id DESC);

CREATE VIEW request_status AS
WITH test_summary AS (
    SELECT request_id, COUNT(*) AS total_tests, SUM(result = 'Passed') AS passed_tests
    FROM test_case
    GROUP BY request_id
), ranked_signoffs AS (
    SELECT request_id, uat_cycle, decision,
           ROW_NUMBER() OVER (PARTITION BY request_id, uat_cycle ORDER BY decided_at_utc DESC, id DESC) AS recency
    FROM uat_signoff
)
SELECT r.id, r.title, r.program_area, r.request_kind, r.stage, r.priority, r.submitted_at_utc,
       strftime('%Y-%m-%dT%H:%M:%SZ', r.submitted_at_utc,
           CASE r.priority WHEN 'P1' THEN '+4 hours' WHEN 'P2' THEN '+24 hours' ELSE '+72 hours' END) AS target_at_utc,
       rel.reference AS release_reference, rel.released_at_utc,
       COALESCE(t.total_tests, 0) AS total_tests, COALESCE(t.passed_tests, 0) AS passed_tests,
       s.decision AS latest_uat
FROM change_request AS r
LEFT JOIN release AS rel ON rel.id = r.release_id
LEFT JOIN test_summary AS t ON t.request_id = r.id
LEFT JOIN ranked_signoffs AS s ON s.request_id = r.id AND s.uat_cycle = r.uat_cycle AND s.recency = 1;
