# Contributing to Pourline

Thank you for helping. For anything larger than a small fix, please open an issue first, so we can agree on the idea before you write the code.

## Set up

On Ubuntu 24.04:

```sh
sudo apt install openjdk-21-jdk-headless nodejs aapt apksigner zipalign dalvik-exchange libandroid-23-java \
  libxerial-sqlite-jdbc-java libandroid-json-org-java libslf4j-java
python3 -m venv .venv && . .venv/bin/activate
pip install -r test/requirements.txt
playwright install --with-deps chromium
```

To work on the interface, open `assets/index.html` in a browser and choose **Try without a scale**.

## Test

```sh
test/run.sh             # everything
test/run.sh ui saver    # only these
```

The tests drive the real interface in Chromium, the real database code against SQLite, and the Bluetooth code against a simulated scale. Screenshots go to `build/shots`. Set `CHROMIUM` to use a browser of your own.

If a change alters how a screen looks, run `python3 docs/screenshots.py` to renew the pictures in the README.

## Style

- The interface is plain HTML, CSS and JavaScript, with no framework and no build step. Please keep it that way.
- No lambdas in the Java code: the `dx` tool cannot convert them.
- The app is compiled against the API 23 SDK, so newer Android calls need reflection or raw values.
- Text in the app is short, in sentence case, and tells the person what to do next.
- Anything that arrives from another device or a backup goes through `CLEAN` or `wholeBrew` in `app.js`.

## Pull requests

1. Branch from `main`.
2. Add or change a test that would fail without your change.
3. Add a line under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).
4. Open the pull request and fill in the template. CI has to pass.

Say in the pull request whether you tried it on a real Dot. It is fine if you could not.

## Releases (maintainers)

1. Raise `versionCode` and `versionName` in `AndroidManifest.xml`, and date the entry in the changelog.
2. Build with the release key: `KEYSTORE=... KEY_ALIAS=... KEYSTORE_PASSWORD=... ./build.sh`
3. Tag `vX.Y.Z` and attach `Pourline.apk` and its SHA-256 sum to the GitHub release.

Never commit a keystore. Every update must be signed with the same key, or Android refuses to install it over the old version.
