---
name: deploy
description: Deploy the project to its hosting platform and confirm it is live.
---

1. Read PROJECT.md to identify the hosting platform and deploy command.

2. Build the frontend first if a build step is required:
   ```bash
   npm run build
   ```

3. Run the deploy command. For Firebase Hosting projects:
   ```bash
   firebase deploy --only hosting
   ```
   For a full deploy (hosting + functions + rules):
   ```bash
   firebase deploy
   ```

4. Wait for the command to complete. If it exits with an error, show the user the error output and stop — do not report success until the deploy is confirmed.

5. Confirm the deployment is live by checking the output for the hosting URL.

6. Report back in plain English:
   > "Deployed successfully — the live app is at [URL]."

If the deploy fails, tell the user exactly what went wrong and what to check. Do not guess at fixes — surface the error and let the user decide.
