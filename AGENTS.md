<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Combat analyzer architecture
- Keep deterministic RK4 integration, numerical baseline calibration, marginal valuation and root-finding in `src/lib/combat.ts`; separating the engine makes correctness independently testable.
- Keep the main dashboard in the home route and reusable chart/control UI in `src/components/combat`; the application opens directly into the simulator.
- Use D3 for computed contour charts, SVG evolution curves, and native wheel/touch zoom; zoom and pan must never scroll or zoom the surrounding page.
- Keep scenario saves in React session state, not persistent browser storage; the product explicitly requires temporary comparisons without a backend.
- Define all visual and chart colors as semantic oklch tokens in `src/styles.css`; the dark analytical visual identity must be consistent across SVG and controls.
