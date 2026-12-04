# History

Append-only log of requests and decisions.

## 2026-10-04

- asked: YouTube channel "Open Reform", repo as control panel → did: reform folders, scored metrics, double-click dashboard, deterministic CLI.
- asked: open collaboration, one reform per PR, no invented numbers → did: CONTRIBUTING, charter, source check, issue/PR templates, CI; private `.local/` for ideas and master prompt.
- decided: Shorts first (9:16), shared image style; expert calls may be recorded and published; Discord for chat.
- decided: English default, AI-translated Urdu labelled; AI policy and per-reform disclosure; CC BY 4.0 content, MIT code; foreign example optional.

## 2026-10-14

- **22:49** asked: economic pulse idea (consumption indicators from shared data, free software for cinemas) → did: added to private idea dump with notes; suggested splitting into indicator platform + POS reform.
- **23:14** asked: video app (scripts with versions, record voice, cut fillers, AI images, Remotion render, password, settings) → did: `apps/studio` + docker compose.
- **23:14** asked: one shared Claude bridge for all projects → did: `D:/projects/.bridge` (ports 7788 + 7790), rule in global CLAUDE.md, announced on the board.

## 2026-11-23

- asked: planning standards and a public letter+number grade for housing societies → did: logged in private idea dump; scaffolded `reforms/001-housing-society-standards`; research started.
- asked: location value index from distance to amenities → decided: separate reform (002) after 001; weights learned from price data, not hand-set.
- asked: reforms can also be real policy documents, not only videos → did: optional `whitepaper.md` and `draft-law.md` per reform (templates, workflow step 7, CONTRIBUTING, README); any other supporting docs allowed.
- asked: food waste, D2C farmer markets, cactus water treatment, vertical/modern farming, open-source farm machinery, frugal medical tests → did: logged with expansions in private idea dump; research agents started.
- decided: reform 002 = digital consumer protection (after 001 review); location value index moves to 003.
- asked: frugal medical programme (cheap devices for common problems, open-source build kits: parts, code, app, guide) → decided: policies stay here as reforms; build kits in a separate project `open_health_devices`.
- asked: skill colleges for medium-skilled trades → decided: improve NAVTTC/TEVTAs via gap analysis, no new body; research started.
- asked: open data standards and open networks across sectors (property, rides, billboards, rentals, more) → did: recorded as an umbrella reform candidate in the private idea dump; research to follow.
- asked: umbrella and linked reforms; an HTML explorer of all ideas → did: optional `parent`/`related` fields in proposal frontmatter (CLI validates them, metrics.md documents them); private explorer `.local/explorer.html` built by `node .local/build-explorer.mjs`; ideas file regrouped by topic.

## 2026-12-02

- asked: a place for solutions individuals can do themselves (rainwater recharge of bores in Lahore, as taught by Teacher Usman; home solar), with docs, HTML, videos, materials, guidelines, severity, impact and goal → did: `citizen-solutions/` (guide.md + materials.md + images per solution, template), CLI validation and `new-solution`, solution metrics in metrics.md, a Citizen solutions view on the dashboard; 001 rainwater recharge and 002 home solar started, research agents running.
- decided: name `citizen-solutions` (clearer than "people-led solutions"); severity rates the problem and is not scored; guides link the reforms that would help through `related`.
- did: guides written for `citizen-solutions/001-rainwater-recharge` and `002-home-solar` (status `research`, sourced, gaps listed under To verify); research in the private `.local/research/`.
