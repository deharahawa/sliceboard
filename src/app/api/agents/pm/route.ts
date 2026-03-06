import { PM_SYSTEM_PROMPT } from '@/lib/ai';
import { parseDeepThink } from '@/lib/parsers';
import { jsonrepair } from 'jsonrepair';
import { db } from '@/db';
import { boards } from '@/db/schema';
import { eq } from 'drizzle-orm';

type Role = 'user' | 'assistant' | 'system';

// SSE helper
function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

const LM_BASE_URL = process.env.LM_STUDIO_BASE_URL ?? 'http://localhost:1234/v1';
const LM_MODEL = process.env.LM_STUDIO_MODEL ?? 'qwen3-14b-claude-sonnet-4.5-reasoning-distill';

// LLMs sometimes forget the closing quote on standard object keys (e.g., {"title: "Foo"}).
// jsonrepair struggles with this since the colon appears inside the string. This regex forces the closing quote.
function sanitizeLLMJSON(raw: string) {
  let s = raw;

  // --- Step 0: Normalize Portuguese key aliases to English canonical keys ---
  s = s.replace(/["'](descri[cç][aã]o|descripcion)["']\s*:/ig,    '"description":');
  s = s.replace(/["'](dificul[dt]ade|dificuldad)["']\s*:/ig,       '"difficulty":');
  s = s.replace(/["'](horas_estimadas|horas_previstas)["']\s*:/ig, '"estimated_hours":');
  s = s.replace(/["'](titulo)["']\s*:/ig,                          '"title":');

  // --- Step 1 (Case A): "key: value text" — key+value merged in one string ---
  // Example: "description: Sistema de dificuldade"  ⟹  "description": "Sistema de dificuldade"
  s = s.replace(
    /"(title|description|difficulty|estimated_?hours):\s*([^"]*?)"/ig,
    '"$1": "$2"'
  );

  // --- Step 2 (Case C NEW): "key 'value'" — space-separated, value in single quotes ---
  // Example: "title 'Redis Cache'"  ⟹  "title": "Redis Cache"
  s = s.replace(
    /"(title|description|difficulty|estimated_?hours)\s+'([^']*?)'/ig,
    '"$1": "$2"'
  );

  // --- Step 3 (Case B): {"key: ... — missing closing quote on the key only ---
  // Example: "description: "Gerador"  ⟹  "description": "Gerador"
  s = s.replace(/(["'])(title|description|difficulty|estimated_?hours)\s*:/ig, '"$2":');

  return s;
}

// Normalise a parsed card array: round float difficulties, map Portuguese keys, etc.
function normalizeCards(
  cards: unknown[]
): Array<{ title: string; description?: string; difficulty?: number; estimatedHours?: number; estimated_hours?: number }> {
  return cards
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => ({
      title:           String(c.title ?? c.titulo ?? '').trim(),
      description:     c.description != null ? String(c.description) :
                       c.descrição   != null ? String(c.descrição)   :
                       c.descricao   != null ? String(c.descricao)   : undefined,
      difficulty:      c.difficulty    != null ? Math.round(Number(c.difficulty)) :
                       c.dificuldade   != null ? Math.round(Number(c.dificuldade)) : undefined,
      estimated_hours: c.estimated_hours   != null ? Number(c.estimated_hours) :
                       c.estimatedHours    != null ? Number(c.estimatedHours)  :
                       c.horas_estimadas   != null ? Number(c.horas_estimadas) : undefined,
    }))
    .filter((c) => c.title.length > 0);
}


export async function POST(req: Request) {
  const { prompt, history, mode, boardId } = await req.json();

  let contextSnippet = "";
  if (boardId) {
    const [board] = await db.select().from(boards).where(eq(boards.id, boardId)).limit(1);
    if (board?.context) {
      contextSnippet = `\n\n--- CONTEXTO DO PROJETO ATUAL ---\n${board.context}\n---------------------------------\nLembre-se de basear TODAS suas respostas no contexto do projeto acima.`;
    }
  }

  const isRefineMode = mode === 'refine';

  const REFINE_SYSTEM_PROMPT = `
Você é um PM Técnico Sênior e Engenheiro de Software. Seu papel é refinar descrições de cards de tarefas para que fiquem no ponto para um Agente (Worker) de IA executar.
A sua resposta final deve ser um PROMPT ESTRUTURADO prático.
Especifique:
1. Especialidade do Worker recomendada (ex: [Worker: Frontend], [Worker: Backend], [Worker: GameDev])
2. O que exatamente precisa ser codificado/implementado de forma técnica
3. Regras e restrições (ex: sem bibliotecas extras, foco em performance, etc).

Retorne APENAS o texto refinado. NÃO gere nenhum bloco JSON no final.
  `.trim() + contextSnippet;

  const SYSTEM_PROMPT = isRefineMode ? REFINE_SYSTEM_PROMPT : PM_SYSTEM_PROMPT + contextSnippet;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(sseEvent(event, data)));
      };

      try {
        const messages: { role: Role; content: string }[] = [];
        if (history && Array.isArray(history)) messages.push(...history);
        messages.push({ role: 'user', content: prompt });

        // Phase 1: model is thinking
        send('status', { phase: 'thinking', message: isRefineMode ? 'Refinando...' : 'PM está pensando...' });

        const response = await fetch(`${LM_BASE_URL}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer lm-studio' },
          body: JSON.stringify({
            model: LM_MODEL,
            messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
            temperature: 0.3,
            stream: true
          }),
        });

        if (!response.ok) {
          const body = await response.text();
          throw new Error(`LM Studio error ${response.status}: ${body}`);
        }

        if (!response.body) throw new Error("No response body from LM Studio");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullResponse = "";
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            if (part === "data: [DONE]") continue;
            if (part.startsWith("data: ")) {
              try {
                const dataStr = part.slice(6);
                const data = JSON.parse(dataStr);
                const content = data.choices?.[0]?.delta?.content;
                if (content) {
                  fullResponse += content;
                  send('chunk', { content });
                }
              } catch {
                // Ignore parse errors on incomplete chunks
              }
            }
          }
        }

        // Flush remaining buffer if it contains data
        if (buffer.startsWith("data: ") && buffer !== "data: [DONE]") {
           try {
              const data = JSON.parse(buffer.slice(6));
              const content = data.choices?.[0]?.delta?.content;
              if (content) {
                 fullResponse += content;
                 send('chunk', { content });
              }
           } catch {}
        }

        // Phase 2: Post-Processing Interceptor
        const toolResults = [];

        if (!isRefineMode) {
          send('status', { phase: 'executing', message: 'Processando cards...' });

          // Try extracting JSON from ALL markdown blocks first
          let allCards: Array<{ title: string; description?: string; difficulty?: number; estimatedHours?: number; estimated_hours?: number }> = [];
          const matches = [...fullResponse.matchAll(/```(?:json)?\s*([\s\S]*?)\s*```/gi)];
          
          if (matches.length > 0) {
             for (const match of matches) {
                if (match[1]) {
                   const rawJsonString = match[1].trim();
                   try {
                      const jsonString = sanitizeLLMJSON(rawJsonString);
                      const repairedJson = jsonrepair(jsonString);
                      const parsed = JSON.parse(repairedJson);
                       if (Array.isArray(parsed)) {
                          allCards = allCards.concat(normalizeCards(parsed));
                       }
                   } catch (e) {
                      console.error("Intercept: falha parcial ao extrair JSON do bloco:\n", rawJsonString, e);
                   }
                }
             }
          } else {
             // Fallback: look for the first '[' and last ']' if no markdown block exists
             const startIndex = fullResponse.indexOf('[');
             const endIndex = fullResponse.lastIndexOf(']');
             if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
                 const rawJsonString = fullResponse.slice(startIndex, endIndex + 1).trim();
                 try {
                    const jsonString = sanitizeLLMJSON(rawJsonString);
                    const repairedJson = jsonrepair(jsonString);
                    const parsed = JSON.parse(repairedJson);
                     if (Array.isArray(parsed)) {
                        allCards = normalizeCards(parsed);
                     }
                 } catch (e) {
                    console.error("Intercept: falha ao extrair JSON fallback da string:\n", rawJsonString, e);
                 }
             }
          }

          if (allCards.length > 0) {
             // Emit a preview event — the client will ask the user to confirm before creating
             send('preview', { cards: allCards });
             toolResults.push({ tool: 'preview', args: allCards });
          }
        }

        // Phase 3: done
        const parsedNode = parseDeepThink(fullResponse || '');

        send('done', {
          success: true,
          thoughtProcess: parsedNode.thoughtProcess,
          finalResponse: parsedNode.finalResponse,
          rawOutput: fullResponse,
          toolResults,
        });
      } catch (error) {
        console.error('AI bridge failed:', error);
        send('done', { success: false, error: String(error) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
