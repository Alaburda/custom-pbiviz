# Custom Power BI Visual Project

## Project Type
- **Language**: TypeScript
- **Framework**: Power BI Visuals API (pbiviz)
- **Styling**: LESS

## Development
- Use `pbiviz start` to launch the dev server for testing in Power BI Service
- Use `pbiviz package` to build a .pbiviz file for distribution
- Visual logic lives in `src/visual.ts`
- Settings/formatting pane defined in `src/settings.ts`
- Data roles and mappings configured in `capabilities.json`

## Conventions
- Follow Power BI visuals API patterns (IVisual interface)
- Use D3.js for rendering when needed
- Keep capabilities.json in sync with visual data requirements
