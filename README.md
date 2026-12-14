# AI Image Generator — protected inference and generation history

Turn a prompt into an image through an authenticated server-side provider route. Successful generations retain prompt, model, dimensions and timing metadata in the owner’s history.

**Live demo:** [ai-image-generator-8mip.onrender.com](https://ai-image-generator-8mip.onrender.com) — free-tier hosting, so the first load after inactivity can take up to a minute, and demo data resets when the instance restarts. Live generation requires a Hugging Face token configured on the server.

![Main application interface](docs/screenshots/main.png)

![Saved result of the workflow](docs/screenshots/saved.png)

[Watch the short local demo](docs/demos/walkthrough.mp4) · [Repeat the demo](docs/DEMO.md)

## Main workflow

Sign in → enter a prompt and choose a model → generate/download an image → inspect generation history.

## Architecture and decisions

HTML/CSS/JavaScript interface → Express 5 provider route wrapped by the Node.js 24 account API → SQLite generation metadata. Hugging Face inference is an optional external dependency.

- The backend allowlists models and dimensions and validates prompt length before inference.
- Provider requests have a timeout; returned content must be an image and stay within a 20 MiB limit.
- Only successful generations are recorded. Image bytes are displayed/downloaded but are not permanently stored in SQLite.
- Each account has a daily generation quota (default 20, `GENERATION_DAILY_LIMIT`) enforced before the provider is called, so a public demo cannot drain the owner's token.

Accounts use salted scrypt password hashes and expiring HttpOnly sessions. The shared account/API foundation is reused across these portfolio applications; the domain behavior above is specific to this project.

## Run locally

Use Node.js 24. From this repository in PowerShell:

```powershell
npm ci
Copy-Item config/.env.example config/.env
# Edit config/.env: set HF_TOKEN only if using live inference.
npm run start:api
```

Open http://localhost:3000. Choose **Sign in · Account**, then **Create an account**. Use a password of 12–128 characters. The first account receives owner access; later accounts receive member access. Saved local data lives in the ignored `.data/` directory.

Keep `config/.env` untracked; never place the provider token in frontend code.

## No-cost provider fixture mode

After installing dependencies, stop the normal server and run:

```powershell
node scripts/demo-fixtures.cjs
```

This uses a separate `.data/fixture-demo.sqlite` database and never calls the inference/movie provider. Create an account in this mode. The image is a fixed, labeled drawing; prompts do not change it.

## Verification

```powershell
npm run test:api
```

The backend suite exercises account security and the application’s domain workflow. See [GitHub Actions](.github/workflows/fullstack.yml) and [backend reference](docs/backend.md). Capture details and their limits are recorded in [the demo guide](docs/DEMO.md).

## Limits

Real generation requires provider access, a supported model and HF_TOKEN. Provider costs/availability are not guaranteed. The portfolio capture uses a labeled local image fixture and exercises real account/history persistence without an inference call.

Built and maintained by [Mustafa Sarwari](https://github.com/mustafa-sarwari). Existing source credits and licenses are preserved.
