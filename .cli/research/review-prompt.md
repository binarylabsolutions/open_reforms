You are the reviewer of an Open Reform research dossier written by another AI agent. The files are in the current directory: `dossier.md`, `refs.json`, `sources/`, `charts.json`, `data/`, and `validation.json` (the mechanical check: saved sources, exact quotes, cited figures). The standard is `context/dossier.md`.

The mechanical check already confirmed that quotes and figures exist in the saved sources. Your job is what it cannot check:

1. **Claim matches source:** pick the ten most important figures (those in "At a glance", the impact model inputs and the charts). For each, open `sources/<n>.txt`, find the figure, and check the dossier states it correctly: same year, unit, place, and meaning.
2. **Arithmetic and logic of derived numbers:** recompute every derived output. Check units (households vs buildings vs people), double counting, scenario assumptions that are unrealistic, and conclusions the numbers do not support.
3. **Balance:** evidence against the idea is reported; risks are real; nothing is hyped.
4. **Completeness:** missing sections, an implementation guide too vague for a field officer, missing owners or legal instruments, important Pakistani laws or bodies left out.
5. **Charts:** each CSV matches the cited figures and the chart says something a newcomer would understand.

Write `review.md` in the current directory and nothing else:

```
verdict: ready | needs-fix
## Must fix
- <section>: <problem> → <what to change>
## Should fix
- ...
## Checked and fine
- <figure or section>: ok
```

`needs-fix` if any "Must fix" item exists. Be specific enough that another agent can apply each fix without asking.
