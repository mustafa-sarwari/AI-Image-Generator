# AI Image Generator: short demo

**Mode:** Local full-stack app; screenshots/video use labeled provider fixtures. Live provider integration requires credentials.

## Walkthrough

1. Create an account and enter a short prompt.
2. Select an allowed model and generate an image.
3. Show the image and download control.
4. Open My workspace and show the saved prompt/model/dimensions metadata.

## Capture notes

The published capture uses a temporary local SQLite database and fictional account data. It does not connect to AWS or deploy anything. Provider-dependent captures are visibly labeled as fixtures. The recording demonstrates the shown workflow, not a complete production readiness assessment.

Run the README setup before repeating the steps. Do not share real credentials in screenshots or recordings.

## Repeat without provider credentials

Run `node scripts/demo-fixtures.cjs` after the README install/build steps. It uses a separate fixture database. The production launcher is unchanged. This is a deterministic provider substitute, not evidence of live model/provider access.
