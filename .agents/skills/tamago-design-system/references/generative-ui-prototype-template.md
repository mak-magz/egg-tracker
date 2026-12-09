# Generative UI Prototype Pattern for Tamago

When the user asks for an interactive mockup or visual layout comparison, load the built-in `generative_ui` skill first and adapt this Tamago-aligned HTML pattern.

## Rules Reminder (`generative_ui` + Tamago)
- Write the `.html` file to `<appDataDir>/brain/<conversation-id>/` via `write_file` with `ArtifactMetadata` (`UserFacing: true`, `RequestFeedback: false`).
- **Inline vs Standalone**:
  - **Standalone artifact** (no `<agent-embed>`, link the artifact in chat) for full screen mockups, mobile+desktop side-by-side comparisons, multi-tab admin views, or bottom-sheet flows taller than `450px`.
  - **Inline `<agent-embed>`** (`<= 450px` tall, `<body class="bg-transparent ... p-0 m-0">`, no `h-screen` / `100vh`) **only** for compact single-component explorations (e.g., comparing two `QuantityInput` or `InventorySizeCard` micro-layouts).
- Only load the allowlisted Tailwind script (`https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js`). Use injected semantic CSS variables (`var(--background)`, `var(--card)`, `var(--card-border)`, `var(--foreground)`, `var(--muted-foreground)`) plus Golden Yolk amber accents (`#d97706` light / `#fbbf24` dark) — never hardcode dark-only or light-only backgrounds.

## Standalone Mobile/Desktop Switcher Boilerplate

Use this structure for standalone side-pane prototypes so the owner can toggle between **Barnside Phone (375px)** and **Desktop** in one click:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased p-4 space-y-4">
  <!-- Compact prototype toolbar -->
  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)] text-xs">
    <div class="flex items-center gap-2 font-semibold">
      <span class="inline-block w-2.5 h-2.5 rounded-full bg-amber-500"></span>
      <span>Tamago UX Prototype</span>
    </div>
    <div class="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5">
      <button id="btn-mobile" type="button" onclick="setViewport('mobile')" class="px-2.5 py-1 rounded-md font-medium bg-amber-500/15 text-amber-600 dark:text-amber-400">
        Phone (375px)
      </button>
      <button id="btn-desktop" type="button" onclick="setViewport('desktop')" class="px-2.5 py-1 rounded-md font-medium text-[var(--muted-foreground)]">
        Desktop
      </button>
    </div>
  </div>

  <!-- Viewport stage -->
  <div id="stage" class="mx-auto w-full max-w-[375px] transition-all duration-200">
    <div class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-semibold">Log production</h2>
          <p class="text-xs text-[var(--muted-foreground)]">Today, 30 eggs per tray</p>
        </div>
      </div>

      <!-- Example 44px touch-target Trays + Loose row -->
      <div class="grid grid-cols-[1fr_auto_auto] items-center gap-2">
        <div class="flex items-center gap-2 text-sm font-medium">
          <span class="w-2.5 h-2.5 rounded-full bg-green-600 dark:bg-green-400"></span>
          Large
        </div>
        <label class="text-xs text-[var(--muted-foreground)]">
          <span class="sr-only">Large trays</span>
          <input type="text" inputmode="numeric" placeholder="0" class="w-16 min-h-11 rounded-lg border border-[var(--border)] bg-transparent px-2.5 text-right text-sm tabular-nums" />
          <span class="block text-[11px] text-right mt-0.5">trays</span>
        </label>
        <label class="text-xs text-[var(--muted-foreground)]">
          <span class="sr-only">Large loose</span>
          <input type="text" inputmode="numeric" placeholder="0" class="w-16 min-h-11 rounded-lg border border-[var(--border)] bg-transparent px-2.5 text-right text-sm tabular-nums" />
          <span class="block text-[11px] text-right mt-0.5">loose</span>
        </label>
      </div>

      <button type="button" class="w-full min-h-11 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm">
        Save production
      </button>
    </div>
  </div>

  <script>
    function setViewport(mode) {
      const stage = document.getElementById('stage');
      const m = document.getElementById('btn-mobile');
      const d = document.getElementById('btn-desktop');
      const active = 'px-2.5 py-1 rounded-md font-medium bg-amber-500/15 text-amber-600 dark:text-amber-400';
      const idle = 'px-2.5 py-1 rounded-md font-medium text-[var(--muted-foreground)]';
      if (mode === 'mobile') {
        stage.className = 'mx-auto w-full max-w-[375px] transition-all duration-200';
        m.className = active;
        d.className = idle;
      } else {
        stage.className = 'mx-auto w-full max-w-4xl transition-all duration-200';
        d.className = active;
        m.className = idle;
      }
    }
  </script>
</body>
</html>
```
