"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Plus, Users, Heart, AlertTriangle, TrendingUp, Link2, Unlink } from "lucide-react"
import Link from "next/link"

// v932: Therapist view for managing profile relationships

interface Relationship {
  id: string
  user_a_id: string
  user_b_id: string
  relationship_type: string
  status: string
  created_at: string
  user_a_name?: string
  user_b_name?: string
}

interface RelationshipPattern {
  id: string
  relationship_id: string
  pattern_type: string
  description: string
  severity: string
  first_detected: string
  occurrences: number
}

const RELATIONSHIP_TYPES = [
  { value: "couple", label: "Para / Couple" },
  { value: "parent_child", label: "Rodzic-Dziecko / Parent-Child" },
  { value: "siblings", label: "Rodzeństwo / Siblings" },
  { value: "family", label: "Rodzina / Family" },
  { value: "friends", label: "Przyjaciele / Friends" },
  { value: "coworkers", label: "Współpracownicy / Coworkers" },
]

const PATTERN_SEVERITY_COLORS: Record<string, string> = {
  low: "bg-green-100 text-green-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800",
}

export default function RelationshipsPage() {
  const [relationships, setRelationships] = useState<Relationship[]>([])
  const [patterns, setPatterns] = useState<RelationshipPattern[]>([])
  const [users, setUsers] = useState<{ id: string; display_name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [selectedRelationship, setSelectedRelationship] = useState<string | null>(null)
  
  // New relationship form
  const [newUserA, setNewUserA] = useState("")
  const [newUserB, setNewUserB] = useState("")
  const [newType, setNewType] = useState("couple")
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    
    // Load relationships
    const { data: relData } = await supabase
      .from("profile_relationships")
      .select("*")
      .order("created_at", { ascending: false })
    
    // Load users for selection
    const { data: userData } = await supabase
      .from("profiles")
      .select("id, display_name")
      .order("display_name", { ascending: true })
    
    // Load patterns for selected relationship
    if (selectedRelationship) {
      const { data: patternData } = await supabase
        .from("relationship_patterns")
        .select("*")
        .eq("relationship_id", selectedRelationship)
        .order("occurrences", { ascending: false })
      
      setPatterns(patternData || [])
    }
    
    setRelationships(relData || [])
    setUsers(userData || [])
    setLoading(false)
  }

  async function createRelationship() {
    if (!newUserA || !newUserB || newUserA === newUserB) return
    
    setCreating(true)
    
    const { error } = await supabase
      .from("profile_relationships")
      .insert({
        user_a_id: newUserA,
        user_b_id: newUserB,
        relationship_type: newType,
        status: "active",
      })
    
    if (!error) {
      setNewUserA("")
      setNewUserB("")
      setNewType("couple")
      await loadData()
    }
    
    setCreating(false)
  }

  async function updateRelationshipStatus(id: string, status: string) {
    await supabase
      .from("profile_relationships")
      .update({ status })
      .eq("id", id)
    
    await loadData()
  }

  function getUserName(userId: string): string {
    const user = users.find(u => u.id === userId)
    return user?.display_name || userId.slice(0, 8) + "..."
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-8 flex items-center justify-center">
        <div className="text-muted-foreground">Ładowanie...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Zarządzanie Relacjami</h1>
              <p className="text-muted-foreground">
                v932: Łączenie profili dla terapii par i rodzin
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs">
            {relationships.length} relacji
          </Badge>
        </div>

        <Tabs defaultValue="relationships" className="space-y-6">
          <TabsList>
            <TabsTrigger value="relationships" className="gap-2">
              <Users className="h-4 w-4" />
              Relacje
            </TabsTrigger>
            <TabsTrigger value="patterns" className="gap-2">
              <TrendingUp className="h-4 w-4" />
              Wzorce
            </TabsTrigger>
            <TabsTrigger value="create" className="gap-2">
              <Plus className="h-4 w-4" />
              Nowa Relacja
            </TabsTrigger>
          </TabsList>

          {/* Relationships List */}
          <TabsContent value="relationships" className="space-y-4">
            {relationships.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Brak zdefiniowanych relacji. Utwórz pierwszą relację w zakładce "Nowa Relacja".
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {relationships.map((rel) => (
                  <Card 
                    key={rel.id} 
                    className={`cursor-pointer transition-all ${selectedRelationship === rel.id ? "ring-2 ring-primary" : ""}`}
                    onClick={() => setSelectedRelationship(rel.id)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg flex items-center gap-2">
                          {rel.relationship_type === "couple" && <Heart className="h-4 w-4 text-red-500" />}
                          {rel.relationship_type === "parent_child" && <Users className="h-4 w-4 text-blue-500" />}
                          {rel.relationship_type === "siblings" && <Users className="h-4 w-4 text-green-500" />}
                          {rel.relationship_type === "family" && <Users className="h-4 w-4 text-purple-500" />}
                          {RELATIONSHIP_TYPES.find(t => t.value === rel.relationship_type)?.label || rel.relationship_type}
                        </CardTitle>
                        <Badge variant={rel.status === "active" ? "default" : "secondary"}>
                          {rel.status}
                        </Badge>
                      </div>
                      <CardDescription>
                        {getUserName(rel.user_a_id)} ↔ {getUserName(rel.user_b_id)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          Utworzono: {new Date(rel.created_at).toLocaleDateString("pl-PL")}
                        </span>
                        <div className="flex gap-2">
                          {rel.status === "active" ? (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                updateRelationshipStatus(rel.id, "paused")
                              }}
                            >
                              <Unlink className="h-3 w-3 mr-1" />
                              Wstrzymaj
                            </Button>
                          ) : (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                updateRelationshipStatus(rel.id, "active")
                              }}
                            >
                              <Link2 className="h-3 w-3 mr-1" />
                              Aktywuj
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Patterns Analysis */}
          <TabsContent value="patterns" className="space-y-4">
            {!selectedRelationship ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Wybierz relację w zakładce "Relacje" aby zobaczyć wykryte wzorce.
                  </p>
                </CardContent>
              </Card>
            ) : patterns.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Brak wykrytych wzorców dla tej relacji. Wzorce będą wykrywane automatycznie podczas sesji.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">
                    Wykryte wzorce relacyjne
                  </h3>
                  <Badge variant="outline">
                    {patterns.length} wzorców
                  </Badge>
                </div>
                {patterns.map((pattern) => (
                  <Card key={pattern.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base flex items-center gap-2">
                          {pattern.severity === "critical" && <AlertTriangle className="h-4 w-4 text-red-500" />}
                          {pattern.pattern_type.replace(/_/g, " ")}
                        </CardTitle>
                        <Badge className={PATTERN_SEVERITY_COLORS[pattern.severity] || ""}>
                          {pattern.severity}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground mb-2">
                        {pattern.description}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Wystąpienia: {pattern.occurrences}</span>
                        <span>Wykryto: {new Date(pattern.first_detected).toLocaleDateString("pl-PL")}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Create New Relationship */}
          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle>Utwórz Nową Relację</CardTitle>
                <CardDescription>
                  Połącz profile dwóch użytkowników aby śledzić wzorce relacyjne i prowadzić terapię par/rodzin.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Osoba A</Label>
                    <Select value={newUserA} onValueChange={setNewUserA}>
                      <SelectTrigger>
                        <SelectValue placeholder="Wybierz użytkownika" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.display_name || user.id.slice(0, 8)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Osoba B</Label>
                    <Select value={newUserB} onValueChange={setNewUserB}>
                      <SelectTrigger>
                        <SelectValue placeholder="Wybierz użytkownika" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.filter(u => u.id !== newUserA).map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.display_name || user.id.slice(0, 8)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Typ Relacji</Label>
                  <Select value={newType} onValueChange={setNewType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RELATIONSHIP_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <Button 
                  onClick={createRelationship} 
                  disabled={!newUserA || !newUserB || newUserA === newUserB || creating}
                  className="w-full"
                >
                  {creating ? "Tworzenie..." : "Utwórz Relację"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
