# Teacher Tools

Classroom tools for teachers, in plain HTML and JavaScript. No accounts, no server and no build step. Student information stays in the teacher's browser and in the files they save.

| Folder | What it does |
| --- | --- |
| `lesson-starter/` | Science revision flip cards for the start of a lesson, picked by unit (Stage 4, Stage 5, and Stage 6 Physics and Chemistry). Questions are saved in `banks/`. |
| `seating-planner/` | Arrange a room, set seating rules and shuffle a plan. Also a roll and a student picker. |
| `class-sorter/` | Sort a year group into classes, or a class into groups, with avoid and pair codes. Includes a demo list. |
| `maths-warmup/` | Three rounds of quick mental maths, shown one instruction at a time, with a reveal for each answer. |

To try a tool, open its `index.html` in a browser.

**This repo is public.** Never commit real student information. `.gitignore` blocks spreadsheets and backup files, apart from made-up demo lists.

## Hosting

One Cloudflare Worker serves the whole folder. In the Cloudflare dashboard, import this repo as a Worker named `teacher-tools` (the name in `wrangler.jsonc`), with no build command and `npx wrangler deploy` as the deploy command. The home page is `index.html`; `.assetsignore` lists what is not published; `_headers` stops the pages from sending data anywhere.
