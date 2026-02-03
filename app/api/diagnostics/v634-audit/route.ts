/**
 * ADAPTAIN OS v634 Audit Endpoint
 * Tests dev command kernel and mode routing
 */

import { NextResponse } from "next/server"
import { matchDevCommand, isDevAllowed, runDevCommand, type RuntimeSnapshot } from "@/lib/adaptain/dev-command-kernel"
import { routeIntent, isDevCommand } from "@/lib/adaptain/intent-router"
import { OS_CORE_MODE, OS_ENFORCED } from "@/lib/adaptain/os-core"

interface TestTrace {
  input: string
  commandDetected: boolean
  devAllowed: boolean
  devCommand: { cmd: string; args: string[] } | null
  intentRouting: {
    conversationMode: string
    selectedMove: string
    kernelTerminal: boolean
    intent: string
  } | null
  expectedBehavior: string
  actualResult: {
    kernelTerminal: boolean
    llmCalled: boolean
    responseType: string
  }
}

const TEST_INPUTS = [
  {
    input: "/system",
    expected: "kernelTerminal=true, llmCalled=false, JSON response with mode flags",
  },
  {
    input: "Policz 17% z 4890",
    expected: "conversationMode=GENERAL, selectedMove=direct_answer, no therapeutic narrative",
  },
  {
    input: "Daj definicję HRV",
    expected: "conversationMode=GENERAL, selectedMove=direct_answer, factual response",
  },
  {
    input: "Jestem wkurwiony i mam wstyd po kłótni",
    expected: "conversationMode=THERAPEUTIC, selectedMove=resolve, psychology domain",
  },
]

export async function GET() {
  const traces: TestTrace[] = []
  const devAllowed = isDevAllowed()

  for (const { input, expected } of TEST_INPUTS) {
    const devCmd = matchDevCommand(input)
    const isDevCmd = isDevCommand(input)
    const intentResult = routeIntent(input, "pl")

    let actualResult: TestTrace["actualResult"]

    if (devCmd && devAllowed) {
      // Dev command path
      const mockRuntime: RuntimeSnapshot = {
        timestamp: new Date().toISOString(),
        conversationMode: "SYSTEM",
        selectedMove: "direct_answer",
        selectedDomains: [],
        knowledgeChunksCount: 0,
        kernelTerminal: true,
        llmCalled: false,
        reasoning: "v634 audit test",
      }

      const result = await runDevCommand(devCmd, mockRuntime)

      actualResult = {
        kernelTerminal: result.kernelTerminal,
        llmCalled: result.llmCalled,
        responseType: "dev_command_json",
      }
    } else if (devCmd && !devAllowed) {
      // Dev command but not allowed
      actualResult = {
        kernelTerminal: true,
        llmCalled: false,
        responseType: "dev_commands_disabled",
      }
    } else {
      // Normal routing
      actualResult = {
        kernelTerminal: intentResult.kernelTerminal,
        llmCalled: !intentResult.kernelTerminal,
        responseType: intentResult.conversationMode === "GENERAL" ? "direct_answer" : "llm_with_knowledge",
      }
    }

    traces.push({
      input,
      commandDetected: devCmd !== null || isDevCmd,
      devAllowed,
      devCommand: devCmd,
      intentRouting: {
        conversationMode: intentResult.conversationMode,
        selectedMove: intentResult.selectedMove,
        kernelTerminal: intentResult.kernelTerminal,
        intent: intentResult.intent,
      },
      expectedBehavior: expected,
      actualResult,
    })
  }

  // Acceptance criteria check
  const acceptance = {
    systemCommand: traces[0]?.actualResult.kernelTerminal === true && traces[0]?.actualResult.llmCalled === false,
    generalCalculation: traces[1]?.intentRouting?.conversationMode === "GENERAL",
    generalDefinition: traces[2]?.intentRouting?.conversationMode === "GENERAL",
    therapeuticConflict: traces[3]?.intentRouting?.conversationMode === "THERAPEUTIC",
  }

  const allPassed = Object.values(acceptance).every(Boolean)

  return NextResponse.json({
    timestamp: new Date().toISOString(),
    version: "v634",
    runtimeFlags: {
      OS_CORE_MODE,
      OS_ENFORCED,
      DIAGNOSTICS_ON: process.env.DIAGNOSTICS_ON || "false",
      NODE_ENV: process.env.NODE_ENV || "unknown",
    },
    devAllowed,
    traces,
    acceptance,
    allPassed,
    summary: allPassed
      ? "All acceptance criteria passed"
      : "Some acceptance criteria failed - check traces for details",
  })
}
