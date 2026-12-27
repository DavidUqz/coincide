# Changelog

All notable changes to this project are documented in this file.

The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

## [Unreleased]

## [0.1.0] - 2026-12-27

### Added

- Event time model: 30-minute slots over 1–14 days, with an explicit UTC start for each day.
- Availability of each participant, with range and rectangle selection.
- Search of the best meeting blocks with prefix sums, in O(P·S) whatever the length of the meeting.
- Brute-force version of the same search, used as a reference for tests and benchmarks.
- Benchmark of both searches (`npm run bench`), with the method and the results in `docs/benchmarks.md`.

[Unreleased]: https://github.com/DavidUqz/coincide/compare/v0.1.0...main
[0.1.0]: https://github.com/DavidUqz/coincide/releases/tag/v0.1.0
