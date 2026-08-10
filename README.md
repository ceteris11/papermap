# Papermap

Papermap is a local research-paper manager for organizing papers, notes, and citation maps by project.
Add a paper from arXiv or Semantic Scholar and Papermap saves its metadata and references, then connects related papers automatically.

## Features

- Organize papers and notes by project
- Import metadata from arXiv and Semantic Scholar
- Explore references as an interactive citation map
- Store data locally in a D1 (SQLite) database

## Run locally

Node.js `22.13.0` or later is required.

```bash
git clone https://github.com/ceteris11/papermap.git
cd papermap
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Add a Semantic Scholar API key

An API key is optional, but recommended for more reliable access and higher rate limits.

1. Request a key from the [Semantic Scholar API page](https://www.semanticscholar.org/product/api#api-key-form).
2. Create your local environment file:

   ```bash
   cp .env.example .env.local
   ```

3. Add the key to `.env.local`:

   ```dotenv
   SEMANTIC_SCHOLAR_API_KEY=your_api_key_here
   ```

4. Restart the development server.

`.env.local` is excluded from Git. Never commit or share your API key.

## Local data

Papers, projects, and notes are stored under `.wrangler/state/v3/d1/`.
Deleting `.wrangler` also deletes the local database, so copy `.wrangler/state` if you need a backup.

## Checks

```bash
npm run lint
npm test
```
