# Studio

A small web app that turns a reform into a Short: script, voice, images, video. It runs locally in Docker, behind one password.

## Run

1. `.env` at the repo root (copy `.env.example`) with `STUDIO_PASSWORD=...`.
2. The shared Claude bridge is running on the host (`D:/projects/.bridge/start.cmd`).
3. `docker compose up -d studio`, then open http://localhost:4310.

Code under `apps/studio` is mounted into the container: edits reload without a rebuild. Rebuild only when `package.json` or the `Dockerfile` changes.

## Flow, per reform

| Tab | What happens |
|---|---|
| Proposal | The proposal, read-only. |
| Script | Numbered script versions. Claude (through the bridge) writes a first draft from the proposal or revises a version with your instructions. Edit by hand, save as a new version, and pick one for the video: it becomes the reform's `presentation.md`. |
| Voice | Record in the browser (the script shows as a teleprompter) or upload audio. Each take is transcribed with word timings, fillers and long pauses are cut, and the sound is cleaned (high-pass, noise reduction, loudness to -16 LUFS). Click words to cut or keep them; "AI clean-up" asks Claude to mark false starts and repeats. Choose the take used for the video. |
| Images | One image per slide, 1080×1920, generated from the slide's image prompt plus the style block in [image-style.md](image-style.md), or uploaded. Saved to the reform's `images/`. |
| Video | Live preview. Slide timing is matched automatically to the spoken words and can be set by hand. Render gives an MP4. |

The video: each image with a slow zoom or pan, crossfades, a soft whoosh between slides, the slide's **On screen** text, word-by-word captions and the watermark, over the cleaned voice. Captions and text sit inside the safe area of the image style.

## Script format

The `presentation.md` format, with one optional field:

```
## Slide 2: The problem

![Slide 2](images/02.png)

**Image prompt:** What the image shows.

**On screen:** At most six words

**Narration:** What is said over this slide.
```

## Where things are stored

| What | Where | In git |
|---|---|---|
| Active script | `<reform>/presentation.md` | yes, with the reform |
| Images | `<reform>/images/NN.png` | yes, with the reform |
| Script versions, takes, transcripts, cleaned audio, renders | `.local/studio/<reform>/` | no |
| Settings and API keys | `.local/studio/settings.json` | no |

Reforms are read from `reforms/` and from private drafts in `.local/drafts/`.

## Services it uses

| For | Service | Setting |
|---|---|---|
| Script writing, AI clean-up | Claude through the shared bridge, no API key | Settings → Claude bridge |
| Transcription with word timings | Any OpenAI-compatible speech-to-text API (OpenAI `whisper-1`, Groq `whisper-large-v3`) | Settings → Transcription |
| Images | Any OpenAI-compatible images API (OpenAI `gpt-image-1`) | Settings → Image generation |
| Video | Remotion, rendered in the container | none |

Remotion is free for individuals and companies of up to 3 people; larger organisations need a Remotion company licence.

## Hosting on a server

It runs the same way on a server with Docker. The microphone needs HTTPS there (put it behind a reverse proxy with a certificate). Script writing needs the Claude bridge on that server, which needs Claude Code installed and signed in there.

## Tests

`npm test` in `apps/studio` (cutting, alignment, script parsing).
