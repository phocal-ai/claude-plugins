---
name: declutter
description: Take the extra out of a screen. Inventories every element and every line of copy, cuts what doesn't help the person do the screen's job (taglines, helper text that restates the label, decorative badges, duplicate actions, filler sections an agent added), then rebuilds what remains on a fixed spacing scale, type scale and a small set of color tokens. Proposes the cuts first and changes nothing until the person approves. Use when a screen feels busy, generic or agent-made, or for "declutter", "simplify this screen", "cut the fluff", "too much going on".
---

# Declutter

Agents add. Asked for a settings page, they add a hero, a subtitle under every heading, an icon beside every label, a badge, a tip box and a second Save button. Each piece looks harmless and together they bury the one thing the screen is for. This skill takes them out and puts what is left on a scale, so the screen reads in one look.

It does one thing: remove and re-space. It does not pick a new visual direction (`frontend-design`), fix broken behavior (`polish-pass`) or review motion (`review-animations`).

## Rules

1. **Start from the job.** Before cutting anything, write one sentence on what a person comes to this screen to do. Every element is judged against that sentence.
2. **Propose, then stop.** Copy and features are the product's. List every cut with its reason and wait for the person's answer. Write nothing until they approve, and only what they approve.
3. **Cut, don't hide.** A removed element is removed from the code, not collapsed behind a toggle, set to `display: none` or moved to a tooltip, unless the person asks for that.
4. **The project's rules come first.** Read `DESIGN.md` when it exists: its rules win over this skill's defaults, and so does a visual direction set with `frontend-design`. Use the spacing, type and color tokens the project already has. Only when it has none, propose a small set and add it as tokens, not as values scattered through components.
5. **Nothing that carries meaning goes.** Error messages, legal and compliance text, labels that inputs need for accessibility, and anything the person marks as required stay, even when they look like clutter. A label can become visually hidden only when the input still has an accessible name.

## Workflow

### 1. Inventory

Screenshot the screen at a phone and a laptop width. Without a browser, inventory from the code and say so. Then list every visible element and every line of copy, top to bottom, in a numbered table: `#`, what it is, what it says, and which component renders it (`file:line`).

### 2. Judge each element

Give each one a verdict against the job sentence:

| Verdict | Means | Typical examples |
| --- | --- | --- |
| **Keep** | The person needs it to do the job or to decide | The primary action, the data, the input labels, errors |
| **Merge** | It says what something next to it already says | A subtitle that restates the heading, helper text that repeats the label, an icon that repeats the word beside it |
| **Cut** | It serves no one on this screen | Taglines, decorative badges, a "Pro tip" box, a second copy of an action, an empty-feeling section added to fill space, gradients and shadows that separate nothing |
| **Ask** | It might matter for a reason you can't see | Marketing copy, a feature flag, text you can't tell is legal or required (text that is, stays: rule 5) |

A rough guide: on a screen an agent built, it is normal for half or more of the decorative elements and secondary copy to be Cut or Merge. If almost everything comes out Keep, look again at each Keep and ask what would go wrong without it.

### 3. Propose and stop

Show the table with the verdicts and one line of reason each, the job sentence at the top, and the scale you plan to use (step 4). When a change touches a shared component, list the other screens it affects. Close with: "Say `apply all` (every Cut and Merge; each Ask needs its own answer), `apply 1, 4, 7`, or change any verdict." Stop until the person answers.

### 4. Rebuild on the scale

After approval, remove what was cut and merged, then re-space what remains:

- **Spacing**: every margin, padding and gap uses a step of the spacing scale. Group related things with the smaller steps and separate groups with the larger ones, so the structure shows without borders or boxes.
- **Type**: at most four sizes on one screen, and the weight and size of each heading follow its rank. Secondary text is quieter in color before it is smaller in size.
- **Color**: neutrals plus at most five color tokens on the screen (for example accent, success, warning, danger, info), each used for its meaning only. No gradients unless the brand's tokens define them.
- **Separation**: prefer space over lines, and lines over boxes. A card that holds a single item usually doesn't need to be a card.

When the project has no tokens, propose a spacing scale on a 4px base (4, 8, 12, 16, 24, 32, 48, 64), a type scale of four to six steps, and the color set above. Add them where the project keeps its styles (CSS variables, the Tailwind theme, a tokens file) before using them.

### 5. Show the result

Take the same two screenshots again. Report:

- the before and after screenshots, side by side;
- what was cut, merged and kept, by count;
- each spacing, type or color value that changed from a raw value to a token, with `file:line`;
- anything marked Ask that is still waiting on the person.

Offer to record any rule that came out of the person's answers with `/design:learn-taste`, which creates `DESIGN.md` when it is missing.
