"use client"

import { createClient } from "@/lib/supabase/client"
import { useEffect, useState, useCallback, useRef } from "react"
import type { User } from "@supabase/supabase-js"
import { DEBUG_DISABLE_AUTH_GUARDS } from "@/lib/debug-flags"
import { setStorageNamespace, clearAllUserStorage } from "@/lib/adaptain/storage"
import type { Profile, UseProfileReturn } from "@/lib/types" // Declare Profile and UseProfileReturn

export function useProfile(): UseProfileReturn {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const initialFetchDoneRef = useRef(false)

  const fetchProfile = async (skipLoadingToggle = false) => {
    const supabase = createClient()
    if (!supabase) {
      setIsLoading(false)
      return
    }

    if (!skipLoadingToggle) {
      setIsLoading(true)
    }
    setError(null)

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      console.log("[v0] getSession():", sessionData?.session ? "active session" : "no session")

      if (sessionData?.session?.user) {
        setUser(sessionData.session.user)
        setStorageNamespace(sessionData.session.user.id)
      }

      const {
        data: { user: fetchedUser },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError) throw userError
      if (!fetchedUser) {
        setUser(null)
        setProfile(null)
        setStorageNamespace(null)
        return
      }

      setUser(fetchedUser)
      setStorageNamespace(fetchedUser.id)

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", fetchedUser.id)
        .single()

      if (profileError && profileError.code !== "PGRST116") {
        throw profileError
      }

      setProfile(profileData)
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Unknown error"))
    } finally {
      setIsLoading(false)
      initialFetchDoneRef.current = true
    }
  }

  const updateProfile = useCallback(
    async (updatedFields: Partial<Profile>) => {
      const supabase = createClient()
      if (!supabase || !user) return

      const { data, error } = await supabase.from("profiles").update(updatedFields).eq("id", user.id).single()

      if (error) {
        setError(error)
        return
      }

      setProfile(data)
    },
    [user],
  )

  const signOut = async () => {
    const supabase = createClient()
    if (supabase) {
      await supabase.auth.signOut()
    }
    clearAllUserStorage()
    setUser(null)
    setProfile(null)
    initialFetchDoneRef.current = false
    if (!DEBUG_DISABLE_AUTH_GUARDS) {
      window.location.href = "/auth/login"
    }
  }

  useEffect(() => {
    fetchProfile()

    const supabase = createClient()
    if (!supabase) return

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") {
        console.log("[v0] onAuthStateChange: token refreshed, skipping full reload")
        if (session?.user) {
          setUser(session.user)
          setStorageNamespace(session.user.id)
        }
        return
      }

      if (session?.user) {
        setStorageNamespace(session.user.id)
        fetchProfile(initialFetchDoneRef.current)
      } else {
        setUser(null)
        setProfile(null)
        setStorageNamespace(null)
        setIsLoading(false)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const isProfileComplete = (profile: Profile | null): boolean => {
    return profile !== null && profile.name !== "" && profile.email !== ""
  }

  return {
    user,
    profile,
    isLoading,
    error,
    updateProfile,
    signOut,
    isProfileComplete,
  }
}
