INSERT INTO release VALUES
    (1, '2026.12.1', '2026-12-08T13:00:00Z', 'Deduplicate amended use reports.', 'Restore the previous aggregation query.');

INSERT INTO change_request VALUES
    (101, 'Correct duplicate amended report totals', 'Amendments counted the original and revised reports.', 'Use Reporting', 'Production fix', 'Released', 'P1', '2026-12-08T10:00:00Z', 'UAT-2', 1),
    (102, 'Explain missing registration document', 'The rejection message omits the required attachment.', 'Product Registration', 'Enhancement', 'Ready for UAT', 'P2', '2026-12-08T11:00:00Z', 'UAT-2', NULL),
    (103, 'Restore monthly report export', 'An expired configuration value blocks spreadsheet export.', 'Use Reporting', 'Production fix', 'In progress', 'P2', '2026-12-08T09:00:00Z', NULL, NULL),
    (104, 'Clarify product search filters', 'Staff need clearer filter labels to find inactive products.', 'Product Registration', 'Enhancement', 'Triage', 'P3', '2026-12-09T10:00:00Z', NULL, NULL);

INSERT INTO test_case VALUES
    (1, 101, 'Amendment replaces original quantity', 'Passed'),
    (2, 101, 'Unchanged reports retain quantities', 'Passed'),
    (3, 102, 'Missing attachment gives corrective instruction', 'Passed'),
    (4, 103, 'Export contains all filtered rows', 'Failed');

INSERT INTO uat_signoff VALUES
    (1, 101, 'Use Reporting reviewer', 'UAT-1', 'Rejected', '2026-12-08T11:00:00Z', 'Verify a second amendment.'),
    (2, 101, 'Use Reporting reviewer', 'UAT-2', 'Accepted', '2026-12-08T12:45:00Z', 'Confirmed totals against the source reports.'),
    (3, 102, 'Product Registration reviewer', 'UAT-1', 'Accepted', '2026-12-08T15:00:00Z', 'Build was superseded.');
