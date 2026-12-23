# Workflow

[Italiano](../it/workflow.md)

The GitHub Actions workflows in `.github/workflows/`, and the scripts that keep
the documentation and the branches up to date.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/workflow.en-dark.svg">
  <img alt="The workflows: on every pull request CI, Image and the standard check, on merge the cleanup of the branch; on every push to main CI, Image with publication on GHCR, Release and labels; every week or by hand the update of the standard and the cleanup of all branches" src="../img/diagrams/workflow.en-light.svg">
</picture>

| Workflow | File | When | What it does |
|---|---|---|---|
| **CI** | `ci.yml` | Every PR and every push to `main` | `npm test` and `npm run build` on Ubuntu 24.04 with ffmpeg, mkvtoolnix and dovi_tool; it takes the [screens](#screens) again and fails if they differ from those in the repository. In PRs it also checks version and CHANGELOG (`npm run check:version`) |
| **Image** | `image.yml` | Every PR and every push to `main` | Builds the Docker image for amd64 and arm64, runs the suite in it, checks the versions, tries the runner and `dyadrr-pairs`; on `main` it publishes it on GHCR ([Container](container.md#image)) |
| **Release** | `release.yml` | Every push to `main` | If the version of `package.json` has no tag yet, it creates `vX.Y.Z` and the release with the notes of the CHANGELOG |
| **Standard** | `standard.yml` | Every PR, every push to `main`, every Monday, by hand | The workflow shared by all the projects ([shared standard](https://github.com/TehMaat/unified-docs)): it checks the shared files, keeps the labels aligned, opens a PR when a new version of the standard comes out and deletes the branches according to the [rules](#branch-cleanup) |

## Branch cleanup

Every work session opens a branch; without cleanup they would all stay. The
**Standard** workflow deletes them, shared by all the maintainer's projects:
the rules are in the [shared standard](https://github.com/TehMaat/unified-docs)
(`.github/standard/README.md`) and are changed there.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/branch-cleanup.en-dark.svg">
  <img alt="The rules: default, protected, keep/… branches, branches with an open PR or with commits in the last 7 days are kept; branches with the last PR merged, already in main, with a PR closed more than 14 days ago or work branches abandoned for more than 30 days are deleted" src="../img/diagrams/branch-cleanup.en-light.svg">
</picture>

**Never deleted:** the default branch, a protected branch, a `keep/…` branch,
a branch with an open PR (draft too) or with a commit in the last 7 days.

**Deleted:**

| Case | When |
|---|---|
| PR merged | Right away, on merge, if after the merge the branch has no new commits |
| Already in `main` | The last commit of the branch is already in `main` |
| PR closed without merge | 14 days after closing |
| Abandoned | No PR and last commit more than 30 days ago, only for work branches (`claude/`, `feature/`, `fix/`, `docs/`, `chore/`, `standard/`) |

**When it runs:** on the merge of a PR (that branch only), every Monday night
(all branches) and by hand from *Actions → Standard → Run workflow*, by default
as a **dry run**: the job summary lists what it would delete and why, without
deleting.

## Always up-to-date documentation

The documentation always describes the code of `main`
([CONTRIBUTING.md](../../CONTRIBUTING.md#documentazione)). Besides the tables
compared with the code, `npm test` (`test/docs.test.ts`) checks:

- **Diagrams:** every `docs/diagrams/<name>.<lang>.mmd` has
  `docs/img/diagrams/<name>.<lang>-light.svg` and `-dark.svg` generated from
  that source (the SHA-256 of the source is at the top of the SVG), and every
  image is used in a document;
- **Images and links:** every image and every relative link of the documents
  leads to a file that exists, and every `#anchor` to a heading that exists;
- **No ASCII diagrams:** the `.md` files have no box-drawing characters
  (Unicode from U+2500 to U+257F): diagrams are images;
- **Variables:** the variable table of [Installation](installation.md#command-line-variables),
  in English and Italian, lists exactly the `DYADRR_*` variables of the code,
  and the documents don't mention variables that don't exist;
- **Full Vibe Coded:** the wording is in both READMEs and both document
  indexes;
- **Two languages:** the tables compared with the code are checked in the
  Italian pages and in the English ones;
- **Invented names:** the documents, sources and tests don't contain the real
  titles of the films of the trials or personal paths
  ([README.md](README.md#names)).

### Diagrams

The sources are in `docs/diagrams/`, in [Mermaid](https://mermaid.js.org), one
per language (`<name>.it.mmd` and `<name>.en.mmd`); the images in
`docs/img/diagrams/`, one for the light theme and one for the dark one, shown
with `<picture>`:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/flow.en-dark.svg">
  <img alt="Description of the diagram" src="../img/diagrams/flow.en-light.svg">
</picture>
```

After changing or adding a `.mmd`:

```bash
npm run docs:diagrams
```

It uses `@mermaid-js/mermaid-cli` with npx (the version is pinned in the
script) and a Chromium: Puppeteer's, a system one or `CHROME_PATH`. It renders
only the diagrams that changed; `-- --all` renders them all, `-- --check` only
checks.

### Screens

The terminal screens in `docs/img/screens/` are generated by
`scripts/docs-screens.mjs`: it creates two synthetic films with invented names
(5.1 pink noise and a test video, like the tests), runs the real `dyadrr` and
`dyadrr-pairs` and saves commands and outputs as SVG. Times, durations and
temporary folders are normalized, so the output is the same at every run. They
are the same in both languages: the command-line output is in English.

```bash
npm run build && npm run docs:screens
```

They need ffmpeg and mkvtoolnix, like the tests. The CI takes them again and
fails if they differ: a PR that changes the output of the command line, the
report or `dyadrr-pairs` takes them again and commits them.
