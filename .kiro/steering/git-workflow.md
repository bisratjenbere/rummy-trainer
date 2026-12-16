---
inclusion: always
---

# Git Workflow

## Branching Strategy

- **One branch per milestone**: `m1-rule-engine`, `m2-board-ui`, `m3-xray-coach`, `m4-drills-stats`.
- Work on the milestone branch until all tasks complete and all tests pass.
- Never work directly on `main`.

## Commit Rules

### One commit per completed spec task

- Each task from `tasks.md` gets exactly one commit when complete.
- The commit includes both the implementation and its tests.
- Commit only after **all three quality gates pass**: `pnpm typecheck`, `pnpm lint`, `pnpm test`.

### Separate commits for documentation

- Spec edits (`.kiro/specs/**`) and steering edits (`.kiro/steering/**`) get separate `docs(spec):` or `docs(steering):` commits.
- Never mix documentation changes with code changes in the same commit.

### Commit message format

```
type(scope): task N - title

Satisfies: Requirement X, Y, Z

[Optional: additional context]
```

**Examples:**

```
feat(engine): task 2 - cards and decks

Satisfies: Requirement 1

Implements createDecks() and applyWildRank() with 106 cards,
correct ids, points, and wild joker flags.
```

```
test(engine): task 4 - meld validators

Satisfies: Requirements 3, 4, 5

Adds isPureSequence, isImpureSequence, isSet with all 27
fixture rows plus wild-rank assignment examples.
```

```
docs(spec): update design.md with bestPartition algorithm

Clarifies memoization keys and uncountable base case handling.
```

**Types:** `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `perf`.

**Scopes:** `engine`, `ai`, `coach`, `components`, `app`, `drills`, `spec`, `steering`.

### Quality gates (required before commit)

```bash
pnpm typecheck  # must pass with no errors
pnpm lint       # must pass with no errors  
pnpm test       # all tests must pass
```

**Never commit if any gate fails.**

## Push Strategy

- **Push immediately after each commit** to keep GitHub synchronized.
- Use `git push` (or `git push -u origin <branch>` for new branches).
- Never use `--force` or `--force-with-lease` flags.

## Forbidden Operations

- **Never run `git reset --hard`**: Destructive, loses work.
- **Never run `git rebase`**: Can rewrite history incorrectly.
- **Never run `git commit --amend`**: Rewrites history.
- **Never use `git push --force`**: Can overwrite remote history.
- **Never stage `.env*` files**: Contains secrets.
- **Never stage `.kiro/settings/`**: Contains local configuration.

If you need to fix a commit, make a new commit with the fix.

## Workflow Example

1. Start milestone: `git checkout -b m1-rule-engine`
2. Complete Task 1 (constants and types)
3. Run quality gates: `pnpm typecheck && pnpm lint && pnpm test`
4. If pass: `git add src/engine/constants.ts src/engine/types.ts src/engine/constants.test.ts src/engine/types.test.ts`
5. Commit: `git commit -m "feat(engine): task 1 - constants and types" -m "Satisfies: Requirement 13" -m "Defines all constants and TypeScript types with strict typing."`
6. Push: `git push -u origin m1-rule-engine` (first time) or `git push` (subsequent)
7. Continue to Task 2

## Summary

- ✅ One branch per milestone
- ✅ One commit per completed task (with tests)
- ✅ Quality gates must pass before commit
- ✅ Push immediately after each commit
- ✅ Conventional commit messages with requirement numbers
- ✅ Separate commits for docs
- ❌ Never reset --hard, rebase, amend, or force-push
- ❌ Never commit .env or .kiro/settings
