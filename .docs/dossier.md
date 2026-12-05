# Research dossier

A dossier is the full due diligence behind one reform: everything a government body would need to implement it without doing its own research first. The public files in `reforms/NNN-*/` (`proposal.md`, `presentation.md`, `whitepaper.md`, `draft-law.md`) and the website pages are written from it.

Dossiers start private, in `.local/research/dossiers/<slug>/`, because they are raw research that no person has reviewed yet. A reform moves to `reforms/` one at a time, after review (see `CONTRIBUTING.md`).

## Who writes and who checks

- **Worker:** a research agent (Claude Code by default; Google Antigravity `agy` with `--worker gemini`) researches one idea and writes the dossier. Prompt: `.cli/research/worker-prompt.md`.
- **Validator:** `node .cli/research/validate.mjs <slug>` checks every reference mechanically: the source text was saved, the quoted passage is in it, every cited figure appears in it, and every `[n]` in the text has a reference. A reviewer (Claude Opus, `.cli/research/review-prompt.md`) checks claims against sources, the arithmetic and the gaps; the worker then applies its fixes once.
- **Person:** reviews before anything is published. Nothing reaches `reforms/` or the website on agent word alone.

## Folder layout

```
.local/research/dossiers/<slug>/
  dossier.md        the research, sections below
  refs.json         one entry per reference
  sources/<n>.txt   text of reference n as fetched (or <n>.pdf / <n>.html)
  data/<name>.csv   data behind each chart
  charts.json       chart list for the website
  media.md          images to make, videos and reports to link
  worker.log        the agent's run log (written by the runner)
  validation.json   the validator's result
```

## `dossier.md` sections

Headings are fixed so the validator and the website can find them.

1. `## At a glance`: at most five bullets: the problem in one number, the fix, who acts, the cost, the payoff.
2. `## The problem in Pakistan`: baseline data. Size, trend, who pays, regional split. Every figure cited.
3. `## What Pakistan has today`: laws (with section numbers), bodies, programmes and what happened to them. A gap table: what exists, what is missing, why it fails. Reforms improve existing bodies before proposing new ones.
4. `## How other countries do it`: one `###` per country or city: what they do, the legal instrument, who runs it, cost, measured results, what went wrong, what transfers to Pakistan. If nothing comparable exists, say so.
5. `## The proposal`: the rules, in plain numbered statements. The owner of each (federal, provincial or local body) and the legal instrument (act, amendment, rules, notification, bylaw).
6. `## Implementation guide`: phases as a table (step, owner, instrument, time, cost), then the technical standards a field officer needs: designs, specifications, checklists, forms.
7. `## Impact model`: the numbers behind the payoff. An inputs table (input, value, unit, year, ref), the formula, and outputs at low, middle and high assumptions. Outputs are labelled `derived`. A derived number is allowed only when every input is cited.
8. `## Cost and financing`: up-front and recurring cost, who pays, where the money comes from.
9. `## Risks and caveats`: the strongest objections stated fairly, unintended effects, failure modes seen elsewhere, and the answer to each.
10. `## Pilot`: the smallest test that proves or disproves it: where, how long, cost, success measure.
11. `## Monitoring`: indicators with baseline, target, data source and who measures.
12. `## Stakeholders`: who gains, who loses, likely champions and blockers.
13. `## Legal draft outline`: the clauses the instrument needs, in order.
14. `## Scorecard`: impact, cost, difficulty, resistance, time per `.docs/metrics.md`, one line of reasoning each.
15. `## References`: numbered, same numbers as `refs.json`.
16. `## To verify`: every figure or claim not yet backed by an opened source, and where it was looked for.

## Sourcing rules

`CONTRIBUTING.md` applies in full. In short: a figure is used only if it was seen in a source opened in that run, the source text is saved, every amount has a year and currency, and evidence against the idea is reported as readily as evidence for it. A missing figure goes under "To verify", never a guess.

## `refs.json`

```json
[
  {
    "n": 1,
    "title": "Pakistan Economic Survey 2024-25, chapter 2",
    "publisher": "Finance Division, Government of Pakistan",
    "url": "https://...",
    "accessed": "2026-12-04",
    "source_file": "sources/1.pdf",
    "quote": "exact sentence copied from the source",
    "figures": ["23.4", "2024"]
  }
]
```

`quote` is copied character for character from the saved source. `figures` lists the numbers from this source used in the dossier, written as they appear in the source.

## `charts.json`

```json
[
  {
    "id": "water-table-lahore",
    "title": "Lahore water table depth, 1980-2018",
    "type": "line",
    "csv": "data/water-table-lahore.csv",
    "refs": [3],
    "derived": false
  }
]
```

Types: `line`, `bar`, `stacked-bar`, `pie`, `map`, `table`. Each CSV has a header row. A chart of derived numbers sets `derived: true` and names its inputs' refs.

## `media.md`

- Images to make, each with a one-line brief in the house style (`.docs/image-style.md`).
- Existing videos, reports, maps and datasets worth linking, with URL and what each shows.
