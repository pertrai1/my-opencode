---
name: frontend-a11y
description: Use for every frontend task that creates, changes, or reviews a user interface, including HTML, CSS, client-side JavaScript, components, forms, navigation, responsive layouts, visual design, accessibility audits, and browser-facing tests. Load this skill even when accessibility is not explicitly requested.
---

# Frontend Accessibility

Treat accessibility as a prerequisite for a working interface. Apply the local WCAG 2.2 AA guidance when building or reviewing browser-facing features.

## Start here

1. Read [A11Y.md](A11Y.md) before changing or reviewing frontend code.
2. Identify the target platform and the component or interaction being changed.
3. Inventory every component in the delivered interface, even when the request does not name it; read only the matching guides in [the loading map](A11Y.md#21-loading-triggers), plus any template that the current delivery or decision requires. For example, a form with a status region also needs the notifications guide. A read-only review stays within the supplied diff and does not create or edit report artifacts.
4. For web work, follow `modern-web-guidance`'s research triggers before choosing a new pattern or compatibility behavior. Its mechanical-edit exception does not waive these accessibility checks. Apply the stricter compatible requirement when the two sources overlap.

## Implementation and review

- Prefer semantic native HTML. Use ARIA only when native semantics cannot express the required interaction, and implement the complete relevant APG pattern.
- Preserve keyboard operation, visible focus, logical focus order, labels, accessible names, feedback, responsive reflow, and sufficient measured contrast.
- For images or media, resolve their purpose and alternatives with the user when the source material is insufficient; never invent an alternative from a filename.
- For existing code, report evidence-based violations with the severity model in `A11Y.md` and propose targeted fixes rather than unnecessary rewrites.
- Do not claim human, assistive-technology, visual, or browser verification that did not occur. Record unverified checks and the required human follow-up.

## Deliverables and exceptions

Follow the governance requirements in `A11Y.md` for accessibility decisions, accepted WCAG exceptions, and release evidence. Use the bundled files in `templates/` exactly when the triggering event applies; do not reconstruct their format from memory.

## Delivery verification

For authorized deliveries, including previews shared for review, inventory the interface
and record each applicable guide's expected behavior scenarios as observed, failed, or
not run. A guide name alone is not evidence that its scenarios ran. Preserve the
report's actual verification independence and unverified browser, keyboard or
screen-reader checks; static gate PASS does not establish report PASS.

When shell permissions and Python 3.9+ are available, run the bundled experimental
static verifier with the explicit target repository root (and `--src` for a known
interface subdirectory). Resolve the script from the installed skill directory,
not the target repository:

```sh
python3 /path/to/frontend-a11y/tools/verify-a11y.py /path/to/project --src src
```

Use the actual source directory or omit `--src` only when scanning the target root is
appropriate. Before running, confirm the root and source directory resolve inside
the authorized project and that scanned source or report files do not link outside
it; if that cannot be established, do not run the gate. Read the findings and record the command outcome; `--warn-only`
returns zero even when findings exist. If the tool cannot run, record NOT RUN
with the exact reason in the report and delivery summary. Do not install a runtime,
download scripts at execution time, or expand permissions. The bundled
[contrast checker](tools/contrast-check.py) computes specific color-pair ratios;
neither script replaces human or browser validation.

## Source and updates

This skill vendors [fecarrico/A11Y.md](https://github.com/fecarrico/A11Y.md) at commit `9fb9a023c7625a70a0ecbc8420181c100bcdb529` (2.5.0) under its MIT license. The English core, references and templates are adapted for local wording and Markdown conventions; the two Python tools are unmodified upstream files. Review and deliberately merge upstream updates so local guidance remains reproducible across machines.
