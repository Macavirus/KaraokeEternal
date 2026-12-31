# Karaoke Eternal (language fork) on TrueNAS SCALE

This folder deploys this fork's image as a TrueNAS SCALE 24.10+ (Electric Eel or later) **Custom App**. The image is the official `radrootllc/karaoke-eternal` 2.1.0 image with the compiled app replaced (see the repo's `Dockerfile`). Node, runtime dependencies, entrypoint and default command are unchanged, so it's a drop-in replacement for the official image.

The source tree is never mounted into the container. Everything the app needs is in the image, so updating means updating the pinned image digest.

## 1. Datasets and permissions

TrueNAS runs apps as the built-in **apps** user and group (UID/GID **568**). The container starts as root and then drops to `PUID`/`PGID` 568. It never changes ownership of anything, so set up the datasets first:

| Dataset (example) | Mounted at | Access for apps (568) |
| --- | --- | --- |
| `tank/apps/karaoke-eternal/config` | `/config` | read/write (owner `apps:apps`) |
| `tank/media/karaoke` | `/mnt/karaoke` | read + execute only; mounted `read_only` |

- **Config dataset**: create it with the *Apps* dataset preset. If needed, set the owner to `apps`/`apps` with full control under *Datasets > Permissions*. The SQLite database (`database.sqlite3` plus its `-wal`/`-shm` files) lives here.
- **Media dataset**: add an ACL entry giving the `apps` user (or group) **Read** (read data + traverse/execute), applied recursively. Don't give it write access. The compose file also mounts it `read_only`, so neither the app nor the scanner can modify your media.

## 2. Install

1. Get the image reference with its digest (see [Getting the image digest](#getting-the-image-digest)).
2. Edit [`compose.yaml`](compose.yaml): replace the `image:` line, `TZ`, and the two `source:` paths.
3. In TrueNAS: **Apps > Discover Apps > Custom App > Install via YAML**. Name the app (e.g. `karaoke-eternal`), paste the edited YAML and save.
4. Browse to `http://<truenas>:8424`, create the admin account, then add `/mnt/karaoke` under **Account > Media Folders**.

If the GHCR package is private (the default for a new package), either make it public under the package's settings on GitHub, or add GHCR credentials (a read-only `read:packages` token) in TrueNAS's container registry settings. Never put tokens in the compose YAML.

## 3. Language folders

Put a `_kes.v2.json` in each per-language folder, for example `/mnt/tank/media/karaoke/Nederlands/_kes.v2.json`:

```json5
{ language: 'Nederlands' }
```

To use each folder's name instead, put this once in the media root (a subfolder with its own `_kes.v2.json` replaces it, so repeat `language` there):

```json5
{ language: { $eval: 'split(dir, dirSep)[-1]' } }
```

Then run a scan from **Account > Media Folders**. Changing any `_kes.v2.json` makes the next scan of that folder a full rescan. Languages are updated in place, so stars and queues are kept. Details are under "Metadata Parser > Languages" in [the server docs](../../docs/content/docs/karaoke-eternal-server/index.md#languages).

Upgrading an existing 2.1.0 database: on first start the app applies migration `008-media-language`. That adds the column and forgets stored parser-config fingerprints, so the next scan, even a normal one, re-reads every file once and picks up languages. MP4, MP3+G and zipped MP3+G are all handled as before.

## Getting the image digest

Push a tag such as `v2.1.0-lang.1`. The **Image** workflow (`.github/workflows/image.yml`) runs typecheck, lint and tests, then builds `linux/amd64` (the architecture of the pinned base image, and the only one TrueNAS SCALE runs on) and pushes `ghcr.io/<owner>/karaoke-eternal:<tag>`. Get the digest from any of these:

- **Workflow run summary**: the *Pushed image* section shows `ghcr.io/<owner>/karaoke-eternal@sha256:...`.
- **CLI** (any machine with one of these tools):

  ```sh
  docker buildx imagetools inspect ghcr.io/<owner>/karaoke-eternal:v2.1.0-lang.1   # "Digest:" line
  skopeo inspect --format '{{.Digest}}' docker://ghcr.io/<owner>/karaoke-eternal:v2.1.0-lang.1
  crane digest ghcr.io/<owner>/karaoke-eternal:v2.1.0-lang.1
  ```

- **GitHub**: the package page (*Packages > karaoke-eternal*) lists each tag's digest.

Pin the digest these return for the tag, and keep the tag next to it for readability:

```yaml
image: ghcr.io/<owner>/karaoke-eternal:v2.1.0-lang.1@sha256:<digest>
```

With both present, the digest wins. The tag is only a label, so a re-pushed tag can't change what TrueNAS runs.

## Updating

1. Back up the database (next section).
2. Tag and push a new version, wait for the workflow, and copy the new digest.
3. **Apps > karaoke-eternal > Edit**, replace the `image:` line (tag and digest) and save. TrueNAS pulls the image and recreates the container. Any new migrations run on start; check the app's logs.

To roll back, put the previous `image:` line back. Going back to the official `radrootllc/karaoke-eternal:2.1.0` also works: on start it runs the stored down-migration for `008-media-language`, which drops only the language column. Songs, media, stars and users are kept.

## Backups

The database runs in SQLite WAL mode: recent writes can sit in `database.sqlite3-wal` until checkpointed, so copying `database.sqlite3` alone from a running app can lose data or give an inconsistent copy. Use one of these:

- **Stop the app** (*Apps > karaoke-eternal > Stop*), then copy or snapshot the config dataset. Copy all `database.sqlite3*` files together, then start the app again.
- **Online backup** with SQLite's backup API, from the TrueNAS shell, as the apps user so no root-owned `-wal`/`-shm` files are left behind:

  ```sh
  sudo -u apps sqlite3 /mnt/tank/apps/karaoke-eternal/config/database.sqlite3 \
    ".backup '/mnt/tank/backups/karaoke-eternal-$(date +%F).sqlite3'"
  ```

  The result is a single consistent file; restore it (with the app stopped) as `database.sqlite3` and delete any old `-wal`/`-shm` files next to it.

A ZFS snapshot of the running app's dataset is crash-consistent, and SQLite normally recovers from one, but only the two methods above are guaranteed consistent. Media is read-only to the app and doesn't need backing up on its account.

## Building the image locally

```sh
podman build --build-arg KE_VERSION=2.1.0-lang.dev -t localhost/karaoke-eternal-lang:dev .
```

`docker build` works the same. The build runs `npm ci` and `npm run build` inside the pinned base image, so no local Node install is needed.

With [mise](https://mise.jdx.dev), `mise run container:run` builds this checkout and (re)starts it on port 8424; `container:logs` and `container:stop` do what they say. Set your config folder and media mounts in a gitignored `mise.local.toml` (see the top of `mise.toml`).
