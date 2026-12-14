import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { EnrichedBus, ReportRecord, RouteRecord } from '../types/domain';

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI commute insights.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export interface CommuteAdviceResponse {
  summary: string;
  recommendedAction: string;
  alternativeTip: string;
  confidenceNote: string;
}

export async function generateCommuteAdvice(params: {
  question: string;
  buses: EnrichedBus[];
  routes: RouteRecord[];
  reports: ReportRecord[];
}): Promise<CommuteAdviceResponse> {
  const ai = getGeminiClient();

  const snapshot = {
    routes: params.routes.map((r) => ({
      routeNumber: r.routeNumber,
      name: r.name,
      corridor: r.corridor,
      frequencyMin: r.frequencyMin,
      fareRangeInr: r.fareRangeInr,
    })),
    activeDemoBuses: params.buses.map((b) => ({
      fleetCode: b.fleetCode,
      routeNumber: b.routeNumber,
      busType: b.busType,
      status: b.status,
      delayMinutes: b.delayMinutes,
      nextStopName: b.nextStopName,
      etaNextStopMin: b.etaNextStopMin,
      occupancyPct: b.crowd.occupancyPct,
      crowdLabel: b.crowd.label,
      reliabilityScore: b.crowd.reliabilityScore,
    })),
    recentReportsCount: params.reports.length,
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Passenger query: "${params.question}"\n\nCurrent NammaBus Bengaluru demonstration dataset snapshot:\n${JSON.stringify(snapshot)}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        'You are the NammaBus Transit Intelligence Assistant for Bengaluru BMTC commuters. Base your advice strictly on the provided demonstration dataset snapshot. Be concise, practical, and honest that the telemetry is demonstration data (never claim access to official live BMTC GPS feeds). Return valid JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-sentence direct answer referencing specific demonstration route numbers and crowd levels.',
          },
          recommendedAction: {
            type: Type.STRING,
            description: 'Concrete boarding or timing recommendation.',
          },
          alternativeTip: {
            type: Type.STRING,
            description: 'Less crowded alternative bus or corridor option.',
          },
          confidenceNote: {
            type: Type.STRING,
            description: 'Brief note citing crowd reliability score and demonstration data status.',
          },
        },
        required: ['summary', 'recommendedAction', 'alternativeTip', 'confidenceNote'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty commute advisory response.');
  }
  return JSON.parse(rawText) as CommuteAdviceResponse;
}

export interface OperationsBriefingResponse {
  executiveSummary: string;
  fleetReallocationActions: string[];
  reportIntegrityNotes: string;
}

export async function generateAdminOperationsBriefing(params: {
  buses: EnrichedBus[];
  routes: RouteRecord[];
  reports: ReportRecord[];
}): Promise<OperationsBriefingResponse> {
  const ai = getGeminiClient();

  const summaryData = {
    totalRoutes: params.routes.length,
    totalBuses: params.buses.length,
    delayedBuses: params.buses.filter((b) => b.status === 'delayed' || b.delayMinutes >= 8).map((b) => ({
      fleetCode: b.fleetCode,
      routeNumber: b.routeNumber,
      delayMinutes: b.delayMinutes,
      occupancyPct: b.crowd.occupancyPct,
    })),
    highCrowdBuses: params.buses.filter((b) => b.crowd.occupancyPct >= 75).map((b) => ({
      fleetCode: b.fleetCode,
      routeNumber: b.routeNumber,
      occupancyPct: b.crowd.occupancyPct,
    })),
    flaggedReportsCount: params.reports.filter((r) => r.status === 'flagged_suspicious').length,
    totalReportsCount: params.reports.length,
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this NammaBus demonstration operations snapshot and provide an operations briefing:\n${JSON.stringify(summaryData)}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        'You are a Bengaluru public transit operations analyst assisting NammaBus administrators. Provide concise, realistic fleet dispatch and crowd-relief recommendations grounded in the provided demonstration snapshot. Do not claim official BMTC live integration.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: {
            type: Type.STRING,
            description: '2-sentence operations overview.',
          },
          fleetReallocationActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 3 specific dispatch or headway adjustment recommendations.',
          },
          reportIntegrityNotes: {
            type: Type.STRING,
            description: 'Brief guidance on reviewing flagged or contradictory passenger reports.',
          },
        },
        required: ['executiveSummary', 'fleetReallocationActions', 'reportIntegrityNotes'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty operations briefing.');
  }
  return JSON.parse(rawText) as OperationsBriefingResponse;
}
