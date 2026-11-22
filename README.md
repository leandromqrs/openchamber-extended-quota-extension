# Extended Quota for OpenChamber

Show Google Antigravity, Junie, and QwenCloud usage in one OpenChamber Usage card. The extension reads an existing `opencode-quota` snapshot through OpenCode; it does not read credentials or call provider APIs.

[Getting started](#getting-started) • [OpenCode location](#opencode-location) • [Usage and limitations](#usage-and-limitations) • [Development](#development)

## Getting started

You need Node.js 20 or later, OpenChamber 2.6 or later, and OpenCode with `opencode-quota` and the relevant OAuth plugins installed and enabled. The plugins must publish quota in the same OpenCode instance and location used by the extension.

1. In OpenChamber, open **Settings → Extensions** and add the SSH repository address:

   ```text
   git@github.com:leandromqrs/openchamber-extended-quota-extension.git
   ```

2. Approve the local service. Open **Settings → Usage** and refresh. If the card reports an error, check the [OpenCode location](#opencode-location) and the upstream snapshot.

The repository includes the built service, so Git installation does not require a local build. To develop from a folder instead, clone it over SSH and build it before adding the folder's absolute path in **Settings → Extensions**:

```sh
git clone git@github.com:leandromqrs/openchamber-extended-quota-extension.git
cd openchamber-extended-quota-extension
npm ci
npm run build
```

OpenChamber does not build the service. The build bundles the SDK into `service/main.js` for folder or packaged installs. VS Code does not load OpenChamber extensions.

## OpenCode location

By default, the service runs `opencode` from the user's home directory, using the executable on its inherited `PATH`. Its default background server must have the quota plugin loaded for that directory. Project-specific plugins or credential scopes can make the home-directory snapshot empty.

To select a different location, executable, or server, create `config.json` in the service's `OPENCHAMBER_SERVICE_DATA_DIR`. The OpenChamber host creates this persistent data folder when it first starts the service. All fields are optional:

```json
{
  "cwd": "/absolute/project/path",
  "binary": "/absolute/path/to/opencode",
  "server": "http://127.0.0.1:4096"
}
```

On a typical Linux installation, the folder is `~/.config/openchamber/guest-data/extended-quota/`.

Restart the extension after editing the file. The configuration belongs to the OpenChamber server, not a phone or remote client. The host filters the service environment, so arbitrary environment variables set on OpenChamber are not a reliable configuration method. A selected server must already be accessible to the CLI without passing credentials to this extension.

To diagnose the snapshot, run the following from the selected directory, replacing the encoded directory with your own:

```sh
opencode api post '/api/rpc/slkiser.opencode-quota/snapshot?location[directory]=%2Fabsolute%2Fproject%2Fpath' --data '{}'
```

If you configured `server`, append `--server http://127.0.0.1:4096`; if you configured `binary`, use that executable instead of `opencode`. The response must contain `output.snapshot` version 6 with supported provider rows. See [`src/quota.js:12-19`](src/quota.js#L12-L19).

## Usage and limitations

- The extension reads snapshots only; it does not trigger an upstream refresh. Displayed data is as fresh as the snapshot.
- Supported rows from multiple providers and accounts become windows in one card. Labels include the account when available. Remaining percentages are converted to used percentages, reset times are preserved, and balances can display a value without an invented percentage.
- More than 32 supported rows produces an error. Missing, invalid, or empty snapshots also produce an error rather than a zero quota. See [`src/quota.js:29-58`](src/quota.js#L29-L58).
- OpenChamber passes no provider credentials: the manifest declares an empty `quota.providers` list. The local service runs with the user's permissions and invokes `opencode` with `execFile`, without a shell or bridge. Its declared exec permission is informational, not a sandbox.

## Development

Run the unit and HTTP service tests:

```sh
npm test
```

Rebuild after changing the service source:

```sh
npm run build
```

The quota conversion and RPC call are in [`src/quota.js`](src/quota.js); the authenticated local HTTP service is in [`src/server.js`](src/server.js#L6-L19).
