# Odds Mountain

A poker probability quiz game. Sort poker events from most common to rarest on a vertical card ladder. Climb 12 levels to win.

## How to Play

1. Open `index.html` in a browser
2. Enter your name, click Play
3. You start with 2 event cards — drag them to rank by likelihood (most common on top)
4. Click Submit — if correct, a new card is added. If wrong, game over.
5. Reach level 12 to win. Then optionally continue in endless mode.

## Local Development

No build step needed — just serve the static files:

```bash
# Python
python3 -m http.server 8080 -d odds-mountain

# Node
npx serve odds-mountain

# Or just open index.html directly
```

The game works fully offline (API calls fail gracefully, localStorage used for state).

## Deploy

```bash
./odds-mountain/deploy.sh              # Frontend to GitHub Pages
./odds-mountain/deploy.sh --regen      # Regenerate questions first, then deploy
./odds-mountain/deploy.sh --backend    # Deploy AWS backend too
./odds-mountain/deploy.sh --all        # Everything
```

- **Frontend**: https://jkraybill.github.io/odds-mountain/ (GitHub Pages)
- **Backend API**: https://61ziwt35a7.execute-api.us-east-1.amazonaws.com

The deploy script clones `jkraybill/odds-mountain` to `/tmp/odds-mountain-deploy` if needed, syncs files via rsync, and pushes.

## Regenerate Questions

If `src/montecarlo/proposition-catalog.json` changes:

```bash
node odds-mountain/scripts/generate-questions.js
```

Or use `./odds-mountain/deploy.sh --regen` to regenerate and deploy in one step.

## Backend (AWS)

The backend is optional — provides persistent ELO tracking and shared leaderboard.

Deployed via AWS SAM:
```bash
cd odds-mountain/backend
npm install
sam build
sam deploy --guided
```

Or use `./odds-mountain/deploy.sh --backend`.

## Architecture

- **Frontend**: Vanilla JS, no framework, no build step (~30KB total)
- **Backend**: AWS Lambda + DynamoDB + API Gateway (SAM template)
- **190 questions** auto-generated from Monte Carlo simulation data
- **ELO system**: FIDE-based ratings for both players and questions
