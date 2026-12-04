FROM node:22-bookworm-slim

# ffmpeg for audio cleanup; the rest is what Remotion's headless Chrome needs; Noto for Urdu captions.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg ca-certificates \
      libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 libxrandr2 libxkbcommon0 \
      libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
      fonts-noto-core fonts-noto-ui-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /repo/apps/studio
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund && node -e "import('@remotion/renderer').then((m) => m.ensureBrowser())"

# Source is bind-mounted in development; this copy is for production images.
COPY . .
EXPOSE 4310
CMD ["npm", "run", "dev"]
