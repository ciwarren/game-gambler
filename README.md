# 🎰 Game Gambler

A cute Discord bot and web app that acts as a game roulette, helping you find and discover free-to-play, online co-op Steam games!

## Features

- **Discord Bot (`!spin`)**: Pulls a random free-to-play online co-op Steam game right in your Discord channel with an interactive "Spin Again" button.
- **Web Roulette (`server.js`)**: A sleek web interface with customizable filters (Free to Play, Online Co-op, Multiplayer) and a spin-the-wheel animation.
- **Dynamic Steam API Integration**: Queries Steam content hubs dynamically and fetches rich metadata (prices, player categories, header images) in real-time.

---

## Getting Started

### 1. Web App
Install dependencies and run the server locally:
```bash
npm install
node server.js
```
Then open `http://localhost:3000` in your browser.

### 2. Discord Bot
Set your Discord token environment variable and run the bot:
```bash
export DISCORD_TOKEN="your_bot_token_here"
node bot.js
```
*(Or use `start-bot.bat` on Windows)*

### 3. Docker Deployment
You can build and run the bot via Docker:
```bash
docker build -t game-gambler .
docker run -d --name game-gambler --restart unless-stopped -e DISCORD_TOKEN='your_token_here' game-gambler
```
