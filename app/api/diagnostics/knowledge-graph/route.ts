import { NextResponse } from "next/server"
import { TherapeuticKnowledgeGraph, findMatchingNodes } from "@/lib/therapy/TherapeuticKnowledgeGraph"

export async function GET() {
  const tests = [
    "Zawsze gdy ktoś jest mi bliski, wycofuję się",
    "Gdy mam stres, ściska mnie w klatce",
    "Czuję, że inni są ode mnie lepsi",
    "Nie wiem po co żyję, wszystko jest bez sensu",
  ]

  const results = tests.map((input) => ({
    input,
    matches: findMatchingNodes(input).map((n) => ({
      id: n.id,
      type: n.type,
      mechanisms: n.mechanisms.slice(0, 2),
    })),
  }))

  return NextResponse.json({
    nodeCount: TherapeuticKnowledgeGraph.length,
    testResults: results,
  })
}
