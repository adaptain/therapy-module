// =============================
// Code Structure Analysis (Browser-compatible)
// =============================

export interface CodeNode {
  name: string
  path: string
  type: "file" | "folder"
  layer?: "engine" | "prompt" | "ui" | "api" | "internal" | "storage"
  children?: CodeNode[]
}

// Static project structure map for browser environment
// This represents the Adaptain project structure
export const PROJECT_STRUCTURE: CodeNode[] = [
  {
    name: "app",
    path: "app",
    type: "folder",
    children: [
      { name: "page.tsx", path: "app/page.tsx", type: "file", layer: "ui" },
      { name: "layout.tsx", path: "app/layout.tsx", type: "file", layer: "ui" },
      { name: "globals.css", path: "app/globals.css", type: "file", layer: "ui" },
      {
        name: "api",
        path: "app/api",
        type: "folder",
        children: [
          { name: "chat/route.ts", path: "app/api/chat/route.ts", type: "file", layer: "api" },
          { name: "tts/route.ts", path: "app/api/tts/route.ts", type: "file", layer: "api" },
          { name: "analyze-session/route.ts", path: "app/api/analyze-session/route.ts", type: "file", layer: "api" },
        ],
      },
      {
        name: "therapy",
        path: "app/therapy",
        type: "folder",
        children: [{ name: "page.tsx", path: "app/therapy/page.tsx", type: "file", layer: "ui" }],
      },
    ],
  },
  {
    name: "components",
    path: "components",
    type: "folder",
    children: [
      {
        name: "therapy",
        path: "components/therapy",
        type: "folder",
        children: [
          { name: "therapy-screen.tsx", path: "components/therapy/therapy-screen.tsx", type: "file", layer: "ui" },
          { name: "orbita-adaptain.tsx", path: "components/therapy/orbita-adaptain.tsx", type: "file", layer: "ui" },
          {
            name: "breakthrough-popup.tsx",
            path: "components/therapy/breakthrough-popup.tsx",
            type: "file",
            layer: "ui",
          },
          { name: "control-bar.tsx", path: "components/therapy/control-bar.tsx", type: "file", layer: "ui" },
          { name: "debug-panel.tsx", path: "components/therapy/debug-panel.tsx", type: "file", layer: "internal" },
          { name: "reflection-log.tsx", path: "components/therapy/reflection-log.tsx", type: "file", layer: "ui" },
          { name: "session-widgets.tsx", path: "components/therapy/session-widgets.tsx", type: "file", layer: "ui" },
        ],
      },
      {
        name: "internal",
        path: "components/internal",
        type: "folder",
        children: [
          {
            name: "observer-panel.tsx",
            path: "components/internal/observer-panel.tsx",
            type: "file",
            layer: "internal",
          },
          { name: "undo-panel.tsx", path: "components/internal/undo-panel.tsx", type: "file", layer: "internal" },
        ],
      },
    ],
  },
  {
    name: "lib",
    path: "lib",
    type: "folder",
    children: [
      {
        name: "adaptain",
        path: "lib/adaptain",
        type: "folder",
        children: [
          { name: "engine.ts", path: "lib/adaptain/engine.ts", type: "file", layer: "engine" },
          { name: "types.ts", path: "lib/adaptain/types.ts", type: "file", layer: "engine" },
          { name: "orchestrator.ts", path: "lib/adaptain/orchestrator.ts", type: "file", layer: "engine" },
          { name: "breakthrough.ts", path: "lib/adaptain/breakthrough.ts", type: "file", layer: "engine" },
          { name: "interventions.ts", path: "lib/adaptain/interventions.ts", type: "file", layer: "engine" },
          {
            name: "session-phase-manager.ts",
            path: "lib/adaptain/session-phase-manager.ts",
            type: "file",
            layer: "engine",
          },
        ],
      },
      {
        name: "internal",
        path: "lib/internal",
        type: "folder",
        children: [
          { name: "dev-observer.ts", path: "lib/internal/dev-observer.ts", type: "file", layer: "internal" },
          { name: "observer-context.ts", path: "lib/internal/observer-context.ts", type: "file", layer: "internal" },
          { name: "adaptain-purpose.ts", path: "lib/internal/adaptain-purpose.ts", type: "file", layer: "internal" },
          { name: "features.ts", path: "lib/internal/features.ts", type: "file", layer: "internal" },
        ],
      },
      {
        name: "tts",
        path: "lib/tts",
        type: "folder",
        children: [{ name: "elevenlabs.ts", path: "lib/tts/elevenlabs.ts", type: "file", layer: "api" }],
      },
    ],
  },
]

export function analyzeProjectStructure(): CodeNode[] {
  return PROJECT_STRUCTURE
}

export function flattenStructure(nodes: CodeNode[], result: CodeNode[] = []): CodeNode[] {
  for (const node of nodes) {
    if (node.type === "file") {
      result.push(node)
    }
    if (node.children) {
      flattenStructure(node.children, result)
    }
  }
  return result
}

export function getFilesByLayer(layer: CodeNode["layer"]): CodeNode[] {
  const allFiles = flattenStructure(PROJECT_STRUCTURE)
  return allFiles.filter((f) => f.layer === layer)
}

export function getLayerSummary(): Record<string, number> {
  const allFiles = flattenStructure(PROJECT_STRUCTURE)
  const summary: Record<string, number> = {}
  for (const file of allFiles) {
    const layer = file.layer || "unknown"
    summary[layer] = (summary[layer] || 0) + 1
  }
  return summary
}
