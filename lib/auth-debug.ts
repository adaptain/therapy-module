/**
 * Auth flow debugging utilities.
 * Enable via NEXT_PUBLIC_DEBUG_AUTH=1
 */

export const DEBUG_AUTH = process.env.NEXT_PUBLIC_DEBUG_AUTH === "1"

export function authLog(location: string, message: string, data?: unknown) {
  if (!DEBUG_AUTH) return
  const timestamp = new Date().toISOString().slice(11, 23)
  if (data !== undefined) {
    console.log(`[AUTH_FLOW] [${timestamp}] [${location}] ${message}`, data)
  } else {
    console.log(`[AUTH_FLOW] [${timestamp}] [${location}] ${message}`)
  }
}

export function authWarn(location: string, message: string, data?: unknown) {
  if (!DEBUG_AUTH) return
  const timestamp = new Date().toISOString().slice(11, 23)
  if (data !== undefined) {
    console.warn(`[AUTH_FLOW] [${timestamp}] [${location}] ${message}`, data)
  } else {
    console.warn(`[AUTH_FLOW] [${timestamp}] [${location}] ${message}`)
  }
}

export function authError(location: string, message: string, data?: unknown) {
  // Always log errors, but prefix with AUTH_FLOW only if debug enabled
  const timestamp = new Date().toISOString().slice(11, 23)
  const prefix = DEBUG_AUTH ? "[AUTH_FLOW] " : ""
  if (data !== undefined) {
    console.error(`${prefix}[${timestamp}] [${location}] ${message}`, data)
  } else {
    console.error(`${prefix}[${timestamp}] [${location}] ${message}`)
  }
}
