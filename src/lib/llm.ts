// Modèle de langage (Groq). Sans clé, les boutons « Générer » et le chat n'apparaissent pas.
const URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";

export type Message = { role: "system" | "user" | "assistant"; content: string };

/** Renvoie le texte du modèle, ou `null` si le service ne répond pas. */
export type Llm = (messages: Message[], temperature: number) => Promise<string | null>;

export function getLlm(env: NodeJS.ProcessEnv = process.env): Llm | null {
  const key = env.GROQ_API_KEY;
  if (env.LLM_PROVIDER !== "groq" || !key) return null;

  return async (messages, temperature) => {
    try {
      const response = await fetch(URL, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature,
          // La réflexion du modèle compte dans cette limite.
          max_completion_tokens: 1200,
          reasoning_effort: "low",
          include_reasoning: false,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        console.error("Groq a refusé la demande", response.status);
        return null;
      }
      const data = await response.json();
      const text: unknown = data?.choices?.[0]?.message?.content;
      return typeof text === "string" && text.trim() ? text.trim() : null;
    } catch (error) {
      console.error("Groq injoignable", error);
      return null;
    }
  };
}
