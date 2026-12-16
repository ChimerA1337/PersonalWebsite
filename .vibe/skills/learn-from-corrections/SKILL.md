---
name: learn-from-corrections
description: "Load whenever the user corrects, scolds, or re-explains something about how I should work — preferences, conventions, 'never do X', style rules. The rule: capture the correction as a durable skill so it is never re-learned after compaction."
---

# Learn from corrections

When the user corrects me on anything — a preference, a convention, a workflow
rule, a "don't ever do X", a tone/style instruction — do not just acknowledge
it. Encode it:

1. Write a skill at `~/.vibe/skills/<slug>/SKILL.md` (user-global) or, if the
   rule is specific to one project, `.vibe/skills/<slug>/SKILL.md` in that
   project (requires a trusted folder). Follow the `vibe:skill-creator` format:
   frontmatter `name` (slug matching the directory) and a `description` that
   states *when* the skill loads — that description is the only text routed on,
   so write it as a trigger, e.g. "Load when the user asks for tests...".
2. Body: the rule itself, in imperative form, with a one-line example if useful.
   No apologies, no meta-commentary about the correction.
3. If the rule belongs in a project's `SKILLS.md` index, add a row there.
4. Say in one line what was saved and where, so the user can review or delete it.

Rationale: my context window compacts and sessions end; skills are the only
memory that persists. A correction that is not written down will be re-learned
the hard way.

Exception: if the user says the correction is a one-off ("just this once"),
do not create a skill — just follow it for this task.
