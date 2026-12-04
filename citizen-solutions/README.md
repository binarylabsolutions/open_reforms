# Citizen solutions

Things one person, one street or one neighbourhood can do now, without waiting for the state, that solve a real problem for themselves and help everyone around them when many people do it.

A reform in `reforms/` asks the state to change something. A citizen solution is the part people can do themselves. Many problems need both: households can recharge groundwater today, and a reform can make it required in new buildings. A solution links the reforms that would help it in `related`.

## What each solution contains

```
citizen-solutions/
  001-short-name/
    guide.md        the problem, how bad it is, the goal, what you gain, and a step-by-step guide
    materials.md    what to buy or hire, with dated prices
    images/         diagrams and photos
    *.md            optional extra documents (a checklist, a sizing worksheet)
  _template/        starting point for a new solution
```

Every guide follows the same order, so a reader always finds the same things in the same place: the problem, how bad it is, the goal, what you gain, who is already doing it, how it works, the options, what to check before starting, the steps, safety, costs, upkeep, videos and links, the scorecard, and what the state could do.

## How a solution is rated

Rated **low / medium / high**, in the frontmatter of `guide.md`:

| Metric | Question | Good is |
|---|---|---|
| Severity | How bad is the problem? Describes the problem, so it is not part of the score. | n/a |
| Impact | What does a household gain, and the area if many do it? | high |
| Cost | What does one household pay? | low |
| Difficulty | Can you do it yourself, or do you need a tradesperson or a licensed professional? | low |
| Payback | How long before the gain outweighs the cost? | low |

The levels are defined in [.docs/metrics.md](../.docs/metrics.md).

## Rules

- The same sourcing rules as reforms ([CONTRIBUTING.md](../CONTRIBUTING.md)): every number has a citation to a source someone opened.
- Every step that needs a professional says so, and every guide has a Safety section. A guide that gets someone hurt or poisons a well is worse than no guide.
- Credit the people who already do the work, and link their videos. We explain and organise; we do not claim their ideas.
- Status runs `idea` → `research` → `guide` → `published`. From `guide` on, the automatic check requires full sourcing.

Start a new one with:

```
node .cli/reforms.mjs new-solution "Title of the solution"
```
