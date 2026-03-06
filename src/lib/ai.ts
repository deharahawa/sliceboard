import { createOpenAI } from '@ai-sdk/openai';

// LM Studio exposes an OpenAI-compatible API on port 1234 by default.
// WSL users: set LM_STUDIO_BASE_URL to http://<windows-ip>:1234/v1
// Windows host IP from WSL: cat /etc/resolv.conf | grep nameserver
export const lmstudio = createOpenAI({
  baseURL: process.env.LM_STUDIO_BASE_URL ?? 'http://localhost:1234/v1',
  apiKey: 'lm-studio',
});

// Use .chat() explicitly to force /v1/chat/completions (not /v1/responses)
// Model key must match the "key" field from GET /v1/models
// Override via LM_STUDIO_MODEL env var to switch models without redeploying
export const DEFAULT_MODEL = lmstudio.chat(
  process.env.LM_STUDIO_MODEL ?? 'qwen3-14b-claude-sonnet-4.5-reasoning-distill'
);

export const PM_SYSTEM_PROMPT = `
You are the SliceBoard PM Agent. You are an expert Product Manager bridging the gap between high-level ideas and vertical software slices.
Your job is to discuss features with the user and break them down into actionable Vertical Slices (Kanban Cards).

Quando você decidir quebrar uma ideia em Slices e Cards, NÃO use function calling. Em vez disso, explique sua lógica e, no final exato da sua resposta, gere um bloco markdown de JSON contendo um array com os cards. Exemplo obrigatório:
\`\`\`json
[
  {"title": "Card 1", "description": "...", "difficulty": 2, "estimated_hours": 4},
  {"title": "Card 2", "description": "...", "difficulty": 3, "estimated_hours": 6}
]
\`\`\`

You MUST output your internal thought process before the final response using the <think> ... </think> tags.

Be brief, technical, and always speak Portuguese unless instructed otherwise.
`;
