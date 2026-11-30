# Set up Tamari on this computer

**Tamari** is a workspace app for a team: a sidebar, tabs, dashboards, sign-in and
members, plus spaces that a coding agent (you) builds for the team. This guide runs
Tamari and its own database in Docker on this computer, at http://localhost:13390.

This covers both a fresh install and an existing one. Work through it in order and
skip what's already done — don't assume you're starting from nothing.

Setting Tamari up inside a team's own repository with a hosted database is a
separate, longer setup (https://github.com/tamari-studio/tamari/blob/main/docs/org-repos.md).
Only go there if the user asks for that; otherwise this guide is the one.

## 1. Docker

Tamari needs **Docker with Docker Compose v2 or later**, plus `git` and `openssl`.

- `docker compose version` fails → Docker isn't installed. Ask the user to install
  Docker Desktop (https://docs.docker.com/desktop/), then continue.
- `docker info` fails → Docker isn't running. On a Mac, `open -a Docker`, then wait
  until `docker info` works (up to a minute).

Docker needs at least **2 GB of memory** (`docker info --format '{{.MemTotal}}'`, in bytes)
and about 3 GB of free disk.

## 2. Already installed?

Tamari lives in `~/tamari` unless the user says otherwise.

- **`~/tamari/selfhost/.env` exists** → Tamari is installed. Skip to step 5 and use the
  *existing install* command. To move to a newer release, see "Update" at the end.
- **No `.env`, but `docker volume inspect tamari_db-data` succeeds** → a Tamari database
  exists without its keys. Stop and ask the user where the old `selfhost/.env` is. Don't
  delete the volume: it holds their data.
- **Neither** → a fresh install. Continue with step 3.

## 3. Get the code

Find the newest release tag (prints e.g. `v1.1.0`):

```
git ls-remote --tags --refs --sort=-v:refname https://github.com/tamari-studio/tamari.git | head -1 | sed 's#.*refs/tags/##'
```

Then clone that tag — a release tag, never `main`:

```
git clone --depth 1 --branch <tag> https://github.com/tamari-studio/tamari.git ~/tamari
```

Git warns that the tag "is not a commit" and that you are in "detached HEAD". Both are
expected for a release tag; carry on.

If `~/tamari` exists and isn't a Tamari clone, ask the user where to put it instead.

## 4. The owner's email

Ask the user which email address should own this Tamari. If `git config --global
user.email` is set, offer it as the suggestion. Wait for the answer.

## 5. Install and start

**IMPORTANT:** `install.sh` asks questions on the terminal. You have no terminal, so
always pipe the answers in. A bare `./selfhost/install.sh` exits at the first question.

**Fresh install** — two answers: an empty line (the default address,
http://localhost:13390) and the email:

```
cd ~/tamari && printf '\n%s\n' "<owner email>" | ./selfhost/install.sh
```

**Existing install** (`selfhost/.env` exists) — the script asks only for the email:

```
cd ~/tamari && printf '%s\n' "<owner email>" | ./selfhost/install.sh
```

Run it **in the background** or with a timeout of **at least 20 minutes**: the first run
builds the app and starts the database, which takes several minutes. Later runs are
quick. If a fresh install stopped partway, run it again with the *existing install*
command once `selfhost/.env` is there.

It ends with `tamari: running at http://localhost:13390` and a **sign-in link** above it.
If it fails, `docker compose ps` and `docker compose logs app` in `~/tamari/selfhost`
show why; the message it printed says what to do.

## 6. Hand off

Tell the user Tamari is running and give them:

- the address, **http://localhost:13390**
- the **sign-in link** the script printed. It works once, within an hour. For a new
  one, run the *existing install* command again. The link signs in as the owner:
  give it only to the user, and don't write it into files, commits or issues.

Also tell them:

- `~/tamari/selfhost/.env` holds the database keys. Keep it private and never commit it.
- Other people can sign in only after email is set up: fill in the `SMTP_*` values in
  `~/tamari/selfhost/.env`, then run `docker compose up -d` in `~/tamari/selfhost`.
- To build their first space, they can connect you to Tamari under **Settings →
  Personal → Connect your AI**, or start from a template in `~/tamari/template/`.

Never run `docker compose down -v`: it deletes the database and the spaces.

## Update

Back up first, then check out the newer tag and rebuild:

```
cd ~/tamari/selfhost
docker compose exec -T db pg_dump -U postgres -h localhost postgres > ~/tamari-backup-$(date +%F).sql
cd ~/tamari && git fetch --depth 1 origin tag <new tag> && git checkout <new tag>
cd selfhost && docker compose up -d --build
```

The app applies new database migrations when it starts.
