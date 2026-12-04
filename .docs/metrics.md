# Metrics

Every reform is rated `low`, `medium` or `high` on five metrics, in the frontmatter of its `proposal.md`. Three levels only: the ratings are judgements, and a finer scale would claim precision we do not have.

## The five metrics

| Key | Meaning | low | medium | high |
|---|---|---|---|---|
| `impact` | How much better life gets, and for how many people | A small group, or a small gain | One city or sector, a clear gain | Millions of people, or a large fiscal gain |
| `cost` | Public money, up front and recurring | Pays for itself or needs almost nothing | Fits in an existing departmental budget | Needs new major funding |
| `difficulty` | How hard it is to build and operate | One agency, known method | Several agencies, or new skills | New systems, many agencies, long rollout |
| `resistance` | Political and vested-interest pushback | No organised losers | Some organised losers | Powerful losers, or a law change against strong opposition |
| `time` | How long before citizens see results | Under 1 year | 1 to 3 years | More than 3 years |

`impact` is good when high. The other four are good when low. The dashboard colours ratings by good or bad, not by level.

Each proposal has a Scorecard table that gives one sentence of reasoning per rating. A rating without a reason is not accepted.

## Score

A single number from 0 to 100 for sorting.

- Each rating becomes points from 1 to 3, where 3 is the good end of that metric.
- Impact counts double.
- `score = (2*impact + cost + difficulty + resistance + time - 6) / 12 * 100`, rounded.

Examples: high impact with everything else low scores 100. Medium across the board scores 50.

## Quick wins

The dashboard's **Quick wins** button shows reforms with high impact and nothing rated high on cost, difficulty or resistance.

## Other fields

| Key | Values |
|---|---|
| `status` | `idea`, `research`, `proposal`, `production`, `published` |
| `scope` | `city`, `provincial`, `federal`: who has the power to do it |
| `sector` | Free text, one word, lowercase (`transport`, `tax`, `governance`, ...) |
| `countries` | Countries where something similar works: `[Japan, Hong Kong]`. Empty `[]` when there is none. |
| `parent` | Number of the umbrella reform this one belongs to, e.g. `004`. Empty for a standalone or umbrella reform. |
| `related` | Numbers of reforms that work together with this one, e.g. `[001, 003]`. Empty `[]` when there are none. |
| `video` | YouTube URL once published |
| `author` | The person whose idea it is |
| `ai_use` | List from `none`, `research`, `drafting`, `translation`, `images`, `narration` |
| `ai_tools` | List of AI tools used, for example `[Claude]` |
| `verified_by` | The person who opened every source |

## Citizen solutions

A citizen solution (`citizen-solutions/`) is rated on its own five metrics, in the frontmatter of its `guide.md`, on the same three levels.

| Key | Meaning | low | medium | high |
|---|---|---|---|---|
| `severity` | How bad the problem is | A nuisance | A regular cost or harm to households | A threat to a basic need (water, power, health) for millions |
| `impact` | What one household gains, and the area if many do it | A small gain for the household | A clear gain for the household | A large gain for the household, and a measurable effect on the area when many adopt it |
| `cost` | What one household pays up front | Under Rs 50,000 | Rs 50,000 to 500,000 | Over Rs 500,000 |
| `difficulty` | Who has to do the work | You can do it yourself | Needs a local tradesperson (mason, plumber, borer) | Needs a licensed professional, an approval or a permit |
| `payback` | How long before the gain (money, water, hours of power) outweighs the cost | Under 2 years | 2 to 5 years | Over 5 years, or the gain is not measured in money |

`severity` describes the problem, not the solution, so it has no weight in the score. The score uses the other four: impact counts double, and low cost, difficulty and payback score higher.

`score = (2*impact + cost + difficulty + payback - 5) / 10 * 100`, rounded.

Other fields of a citizen solution:

| Key | Values |
|---|---|
| `status` | `idea`, `research`, `guide`, `published`. From `guide` on, the sourcing check is strict. |
| `topic` | Free text, one word, lowercase (`water`, `energy`, `waste`, ...) |
| `reach` | `household`, `street`, `neighbourhood`: who has to act for it to work |
| `related` | Numbers of reforms that would make it easier or required, e.g. `[001]` |
| `author`, `ai_use`, `ai_tools`, `verified_by` | As for reforms |

The metric definitions and the formula live in `.cli/reforms.mjs`. Change them there and rebuild.
