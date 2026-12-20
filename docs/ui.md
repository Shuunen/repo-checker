# UI

Status: the project list and the project view are built, and the open project is refreshed live. Every action works behind a confirmation dialog: Clone, Checkout the default branch, Archive, Unarchive, Unarchive & push, Discard, Delete clone, Delete branches, Delete fork, Fix the files, Fix git, Fix the GitHub settings, Sync infos, Update with Claude, and the trash icon of a row that deletes a whole project (its GitHub repo and its clone, whatever they hold; the dialog lists the unsaved work and ignored files lost, and the delete is refused if they changed since). Open in VS Code, Ignore for 24h and Ignore project need no confirmation.

## Library and theme

- **HeroUI v3** (installed package) on React 19 and Tailwind 4. Custom pieces use plain Tailwind classes.
- Look: calm and modern. Neutral palette, small text, subtle borders, understated motion.
- Light and dark themes, following the OS setting.
- HeroUI v3 requires React 19 and Tailwind 4. Its animations are CSS based (data attributes such as `data-entering` and `data-exiting`, `tw-animate-css`) and respect `prefers-reduced-motion`. `motion` can be added for custom effects.

## Mockups

These sketches show the intended feel with real data. They are drawings, not HeroUI output. The "behind" and "uncommitted" statuses are the `behind-remote` and `uncommitted-files` checks, built since (they show as pills in the list).

The mockups show a summary tiles row, which the built page does not have any more.

Dark: ![dark](ui/mockup-dark.png)

Light: ![light](ui/mockup-light.png)

## Screens

### Project list (folder mode)

- Header: target folder, owner, time of the last scan, a Rescan button.
- A search field on the project name filters the table. Its title says what the selected tab lists, with the count of its rows, like "All projects (11 projects)".
- Table, one row per project: name, status pills, branch, last push, one primary action.
- Rows arrive live while the scan runs, and the table says "Scanning…" until the first one. After an action only the project it changed is scanned again and replaced in place.
- Filter tabs with counts, as a segmented control whose colored background slides to the tab picked, so the list reads as a filtered view. The page opens on Needs attention, which lists the projects that have a finding, whatever its level (error, warning or info), and not the ignored ones. The tabs are: needs attention, all projects, not cloned, forks, archived, ignored. Every tab but the first lists everything it matches, the archived and ignored projects too, in one table.
- A project the user ignores (Actions menu, "Ignore project") gets an "ignored" pill, and its menu has "Stop ignoring project". The choice is saved on the server and never expires.
- Clicking a project name opens the project view, and the action button of a row opens its confirmation right there.

### Project view (single-project mode opens here directly)

Built: identity, findings grouped by origin with the files a fix would change, the local and fork fact cards, and a button per offered action, each opening its confirmation dialog (the list has the first action of each project in its row). A Fixes card applies the file fixes after a diff per file, a file with uncommitted changes gets the fix merged into them and stays out of the optional commit.

- Identity: name, GitHub link, owner, archived and fork badges, last push.
- Group A findings for this project, each with its explanation in plain words.
- Local state used for safety decisions: branch, ahead and behind, uncommitted files, stash, local-only branches.
- Actions: only the ones that apply, each opens a confirm dialog that restates what will happen and what cannot be undone.
- When a delete is not offered, say why (for example "1 unpushed commit").
- The confirm dialog for deleting a local clone lists the gitignored files that will be lost (for example `.env`), leaving out rebuildable folders such as `node_modules` and `dist`.
- Archived repo with unsaved work: a dialog lists the commits, files, stash entries and local-only branches, then offers "Unarchive, push, re-archive" or "Discard". Each states what it changes and what cannot be undone. "Unarchive, push, re-archive" is disabled, with the reason, while uncommitted files, untracked files or a stash exist.
- Fork rows show why they are or are not offered: "pristine", "has commits ahead", "open PR", "local clone has unsaved work", or "cannot verify". When a pristine fork has a clean local clone, the confirm dialog says both will be deleted.
- Local folders that are not usable repos show the reason and the path, with no action.

## States to design for

Loading, empty (everything is in sync), error (`gh` missing or not logged in, no network), partial (a project whose checks threw shows a red "checks failed" pill with the reason, the rest of the list is there), missing `delete_repo` scope.

## Open points

- Empty-state wording and any personality (butler or garden touches) are undecided.
- Charts are not in v1. If wanted later, add a small chart library, HeroUI has none.
