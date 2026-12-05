# Changelog

All notable changes to this project will be documented in this file.

## [2.2.0] - 2026-12-05

### Added
- Wichteln gift exchange app at `/apps/wichteln/`: participant management, random assignments, cross-tab sync, and per-person Markdown exports.
- English/German UI with automatic browser-locale detection.

## [2.1.0] - 2026-12-05

### Added
- Configurable site theme with per-folder sidebar title colors.
- AEM and Strapi sidebar titles now use their brand colors.
- Theme and folder title colors apply on hover and active states.

### Changed
- Folder index pages no longer appear as separate sidebar entries; they fold into their folder link.
- Ancestor folders are marked active on folder index routes.
- AEM and Strapi are pinned above the alphabetical top-level folders.
- Home is hidden from the sidebar since the header logo already links to the site root.

### Fixed
- Restored the correct sidebar reading order for the beginners' guides.
- Favicon served at the site root after the docs-renderer cutover.
