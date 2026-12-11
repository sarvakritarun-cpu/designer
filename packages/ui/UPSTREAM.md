# Vendored from SERP Lens

`src/components`, `src/hooks`, `src/lib` (except `utils.ts`), `src/icons` and
`src/styles/theme.css` are copied from `packages/ui` in `serplens-desktop-app`
at commit `4fc93155a5e6203568c1e6d974474e02cb4820e5`. Do not edit or reformat
them; Designer-only styling goes in `src/styles/designer.css`.

The usage rules are copied to [docs/serplens](docs/serplens/DESIGN.md). Links in
them point at paths in the SERP Lens repository.

## Local changes

Designer compiles with `strict`, which SERP Lens does not. Reapply these after a
re-sync:

- `color-picker.tsx`: `Select`'s `onValueChange` ignores `null`.
- `sidebar.tsx`: `variant ?? undefined` in `SidebarMenuButton`.
- `tabs.tsx`, `toggle-group.tsx`: `variant ?? 'default'` in the variant context.
- `tooltip.tsx`: `role='tooltip'` on the popup, which upstream omits.

## Left out

- `src/icons`, apart from `sonner-icons.tsx`: SERP Lens logos and product icons.
- Geist is loaded by the app (`apps/agent/app/layout.tsx`), not by this package.
