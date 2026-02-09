# Custom Power BI Visual

A custom Power BI visual built with the Power BI Visuals API and TypeScript.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- Power BI Pro or Premium account for testing
- SSL certificate for local development (see below)

## Getting Started

```bash
npm install
```

### Generate SSL Certificate

The dev server requires an SSL certificate. You need **PowerShell Core (`pwsh`)** installed, or generate manually:

```bash
npx pbiviz --create-cert
```

If `pwsh` is not available, install [PowerShell 7+](https://learn.microsoft.com/en-us/powershell/scripting/install/installing-powershell-on-windows) or create the certificate manually following [Microsoft's guide](https://learn.microsoft.com/en-us/power-bi/developer/visuals/environment-setup#create-and-install-a-certificate).

### Development

Start the dev server:

```bash
npm start
```

Then enable **Developer visuals** in Power BI Service:
1. Go to Power BI Service → Settings → Developer → Enable Developer visual
2. Add a **Developer Visual** from the Visualizations pane
3. The visual will hot-reload as you make changes

### Build for Distribution

```bash
npm run package
```

The `.pbiviz` file will be created in the `dist/` folder. You can import this into Power BI.

## Project Structure

| File/Folder | Description |
|---|---|
| `src/visual.ts` | Main visual logic (implements `IVisual`) |
| `src/settings.ts` | Visual settings / formatting pane |
| `capabilities.json` | Data roles, mappings, and objects |
| `pbiviz.json` | Visual metadata and configuration |
| `style/visual.less` | Visual styles (LESS) |
| `assets/icon.png` | Visual icon (placeholder – replace with your own) |

## Notes

- The `assets/icon.png` is a placeholder. Replace it with a 20×20 PNG icon for your visual.
- Update `pbiviz.json` with your author name, email, and support URL.
- The `capabilities.json` defines a **Category** (grouping) and **Measure** data role — modify as needed.
