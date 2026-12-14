# Measure time to a correct clue

Question: Can a Playwright user identify the first correct, observable clue faster with RetryDiff than with two official Trace Viewer tabs?

## Protocol

1. Recruit five people who have debugged a Playwright failure. Do not collect private trace files unless participants choose to provide an appropriate redacted sample.
2. Use the same browser and device per participant. Give them one short practice task on each tool.
3. Prepare two equal-difficulty, previously unseen cases for each major signal type (e.g. HTTP 500, a missing step, and an assertion that diverges). Before timing, write down the expected evidence and acceptable alternatives. The built-in save fixture is a practice case, not a blinded test case.
4. Start after both traces are visible. Alternate which tool participants use first; give each tool a different case of the same type. Stop at 120 seconds, or when a participant points to the correct clue and explains the supporting observation. Mark timeouts separately rather than recording them as wins.
5. Record correctness, median time among correct attempts, timeouts and per-case results. Do not drop incorrect attempts from the accuracy rate or make statistical claims from a tiny sample.
6. Separately ask whether they could obtain a passing/failing ZIP pair from their normal CI setup and would try it on their next flaky test.

Use [benchmark.csv](benchmark.csv). No user study has been run yet. A local verification run is not a substitute for the study.
