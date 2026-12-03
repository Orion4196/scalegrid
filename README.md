# ScaleGrid — Batch Image Resizer & Multi-Format Optimizer

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://scalegrid.netlify.app/)
![Category](https://img.shields.io/badge/Category-Web%20Utilities-0F766E?style=for-the-badge)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)

> **Client-side web utility built for rapid batch image resizing and multi-format optimization directly in the browser without external uploads.**

**Tags:** `Web Engineering` · `Client-Side Tooling` · `Privacy-First`

🔗 **Live Application:** [https://scalegrid.netlify.app/](https://scalegrid.netlify.app/)

---

## Screenshots

### Batch Queue & Multi-Resolution Pipeline
![Batch Queue](docs/screenshots/batch-queue.png)

### Interactive Compare Preview
![Compare Preview](docs/screenshots/compare-preview.png)

---

## Key Capabilities

- **100% Client-Side Processing:** Uses in-browser image processing ([`src/lib/imageProcessor.ts`](src/lib/imageProcessor.ts)) and JSZip so assets never leave the user's browser.
- **Single-Target & Multi-Resolution Pipelines:** Output multiple breakpoints per source asset using curated presets (`Responsive Web (srcset)`, `Retina UI Assets (@1x / @2x)`, `Social & OpenGraph Kit`, `E-Commerce Product Pack`) or customize targets in the **Resolution Matrix**.
- **Interactive Compare Preview:** Side-by-side split-slider inspection comparing original vs. processed format, dimensions, and byte savings (`Fit` / `100%` / `200%` zoom and `Checker` / `Light` / `Dark` backgrounds).
- **Custom ZIP Packaging:** Configurable filename templates, ZIP folder layouts, and one-click batch **Export ZIP**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, JSZip, Lucide React, Motion

---

## Project Structure

```text
├── docs/screenshots/
├── public/
├── src/
│   ├── assets/images/         # Sample studio assets
│   ├── components/
│   │   ├── TopBar.tsx
│   │   ├── ConfigSidebar.tsx
│   │   ├── BatchQueueView.tsx
│   │   ├── ResolutionMatrixView.tsx
│   │   └── ComparePreviewView.tsx
│   ├── data/
│   │   └── presets.ts
│   ├── lib/
│   │   └── imageProcessor.ts
│   ├── types/
│   │   └── resizer.ts
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start local dev server (http://localhost:3000)
npm run dev

# Typecheck & build
npm run lint
npm run build
```
