# Project Guidelines (`cuadseneca`)

## 1. Single Source of Truth for Userscripts
- Always edit standalone userscripts at the repository root (`seneca-*.user.js`).
- **Never** hand-edit files inside `chrome_extension/scripts/*.user.js`; they are synced from the root userscripts via `scripts/build-extension.mjs`.

## 2. Chrome Extension Changes
- Edit files inside `chrome_extension/` (`manifest.json`, `background.js`, `popup.html`, `popup.css`, `popup.js`, `info.html`, `tests/`) only for extension-level features, permissions, UI toggles, or version bumps.
- Do not commit temporary build output (`dist/`) or OS metadata (`.DS_Store`).

## 3. Sync, Build & Test Before Committing
Run the sync script and extension test suite before every commit:
```bash
node scripts/build-extension.mjs
node --test chrome_extension/tests/*.test.js
```
Use `node scripts/build-extension.mjs --zip` when you want to verify the packaged `dist/cuadseneca-chrome-extension-v<version>.zip` locally.

## 4. Versioning & Documentation
- Bump `@version` in the header of any modified `seneca-*.user.js`.
- Bump `"version"` in `chrome_extension/manifest.json` when preparing a new extension release.
- Keep `README.md`, `chrome_extension/README.md`, and `docs/*.md` in sync with user-facing changes.

## 5. Releasing via GitHub Actions
- Push changes to `main`, then create and push a tag matching `manifest.json` (`v<version>`):
  ```bash
  git tag vX.Y.Z && git push origin vX.Y.Z
  ```
- `.github/workflows/release-extension.yml` automatically syncs scripts, runs `node --test chrome_extension/tests/*.test.js`, builds `cuadseneca-chrome-extension-vX.Y.Z.zip`, and publishes the GitHub Release.

## 6. Privacy
- Never commit or include real student names, IDs, or grades in code, tests, screenshots, or logs.
