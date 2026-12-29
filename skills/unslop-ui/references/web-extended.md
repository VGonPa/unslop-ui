# Extended web UI & copy rules

Project-agnostic rules for web apps, dashboards, forms and landings that extend `SKILL.md`. Project design systems, theme tokens and `.unslop-ui/taste.md` always take precedence.

## Additional rules (U38–U46)

- **U38. Fake illustrations and drawn photos.** Gradient artwork, generic SVG blob scenes or CSS-drawn "photos" standing in for real imagery. **Fix:** replace with a real product screenshot or real photo from the project, or delete the decorative visual. Never fabricate fake artwork; if no real asset exists, make it a task.
- **U39. Raw colors instead of tokens.** Hardcoded hex/rgb values in markup (`bg-[#...]`, `style="color:#..."`) when the project defines semantic theme tokens, or pale tinted fills used as text/icon color with weak contrast. **Fix:** use the project's semantic tokens, keep one meaning per category color across the app, and put foreground/ink text on tinted fills rather than white on pastel.
- **U40. Clunky web scrollbars.** Thick default scrollbars inside scrollable web panels or sidebars that shift page width when appearing. **Fix:** use thin, unobtrusive or overlay scrollbars and `scrollbar-gutter: stable` where layout shifts occur.
- **U41. Inconsistent width across tabs and pages.** Sibling pages or tabs in the same web section that use different content container widths, causing horizontal jumps when switching views. **Fix:** share the same container width across sibling pages and tabs.
- **U42. Mixed date and number formats.** Multiple date or number formats on the same view ("2026-12-27", "Dec 27", "27/12/26", or inconsistent decimal/currency formatting). **Fix:** use one consistent date and number format per view via the project's shared formatting helpers rather than hand-rolled formats.
- **U43. Concentric corners.** A rounded element inside a rounded container with uniform padding whose corners are not concentric, so the gap between the two curves looks uneven. **Fix:** set `outerRadius = innerRadius + padding` so the gap stays even around the corner. **Keep:** radii fixed by the project design system or theme.
- **U44. Unbalanced headlines.** A multi-line heading that leaves a single orphan word on its last line. **Fix:** apply `text-wrap: balance` to the heading, and optionally `text-wrap: pretty` on short paragraphs where it helps.
- **U45. Decorative page grid backgrounds.** Decorative CSS or SVG grid or dot-matrix patterns (for example, a `background-image` grid or dot matrix) behind pages, hero sections or panels. This is distinct from chart gridlines (U15). **Fix:** remove the decorative background pattern and leave the theme surface. **Keep:** canvases where the grid is functional, such as editors, whiteboards and design tools.
- **U46. Data labels competing with values.** Field or data labels with the same visual weight or color as their values, or redundant labels when the value explains itself ("Status: On time"). **Fix:** render labels with the `muted` token while keeping readable contrast, and render values with the main text (`foreground`) token. Remove the label only when the value is self-explanatory ("On time").

## Web & copy refinements to U1–U37

Apply these alongside the base rules in `SKILL.md`:

- **Buttons (U22):** Also replace bare "OK", "Confirm" and "Yes" with `verb + object` ("Save changes", "Delete item", "Upload contacts").
- **Toasts, errors and confirmations (U4):**
  - Success toasts: 2–3 words naming object and outcome, no "successfully", no "!" ("API key copied", "Campaign archived").
  - No success toast for visible state changes: when a control immediately and visibly reflects the new state (a toggle, checkbox or sort selector), do not show a redundant success toast ("Success! Setting updated successfully"). Reserve confirmation toasts for actions whose result is not obvious on screen (saving to the server, copying, sending, deleting).
  - Error messages: state what failed and the next step the code actually supports. Never show bare "An error occurred" / "Something went wrong", and never leak raw `error.message` to users (log it in code instead).
  - Destructive confirmations: name the item and the actual consequence performed by the code; do not invent consequences.
  - Patient form errors: show a validation error when the field loses focus (`onBlur`) or on submit, never while the person is still typing it for the first time, and clear the error as soon as the value becomes valid again. Do not change server-side validation logic.
- **Generic dashboard greetings (U3):** Remove generic greetings from the headers of working screens ("Good morning, Dave! 👋", "Welcome back!"). Start directly with the screen title or the useful data ("5 repairs today", or the name of the view).
- **Real plurals (U26):** Replace hand-made plurals ("message(s)", "copy(ies)") with real singular/plural forms.
- **Interactive web rows (U35):** Give clickable web list and table rows a subtle hover highlight in addition to stretching the row link and keeping the trailing chevron visible before hover.
- **Tabular figures (U29):** Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to numeric table columns, KPIs and counters that change or line up vertically, so digits keep the same width.
- **Hero KPIs over charts (U23):** Keep hero KPIs compact and clear of the chart plot; move them above the plot rather than obscuring data.
- **Typographic symbols in UI copy (unslop 13):** Avoid curly/smart quotes, pilcrows (`¶`), section signs (`§`), em dashes and decorative ellipses (`…`) in UI copy (a lone "—" for an empty value or genuine text truncation is fine).
- **Close-out checks:**
  - Do a fresh second pass over the edited screen and cut anything remaining that does not help the user act.
  - Grep project tests (Vitest, Jest, Playwright, Testing Library) for any UI string you changed and update broken assertions.
