/**
 * Z-INDEX MAP
 *
 * Organized z-index values for consistent layering across the application.
 * Use these constants instead of hardcoded z-index values.
 *
 * Layer hierarchy (lowest to highest):
 * - CONTENT: Base content layer (0-10)
 * - STICKY: Sticky headers, panels (20-30)
 * - DROPDOWN: Dropdowns, popovers (40)
 * - OVERLAY: Modal overlays, dimmed backgrounds (50)
 * - MODAL: Modal dialogs (60)
 * - CRITICAL: Critical overlays, breakthrough popups (100)
 * - DEBUG: Debug panels, dev tools (1000)
 */

export const Z_INDEX = {
  // Base content
  CONTENT: 0,
  CONTENT_ELEVATED: 10,

  // Sticky elements
  STICKY: 20,
  INSIGHT_STATUS: 30, // SessionInsightStatus above orb

  // Interactive elements
  DROPDOWN: 40,
  ORB_MENU: 40,

  // Overlays and modals
  OVERLAY: 50,
  MODAL: 60,

  // Critical UI
  CRITICAL: 100,

  // Debug (always on top)
  DEBUG: 1000,
} as const

export type ZIndexKey = keyof typeof Z_INDEX
