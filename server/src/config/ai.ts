
import OpenAI from "openai";

let aiClient: OpenAI | null = null;

export const getAIClient = (): OpenAI => {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured in the environment.");
  }

  if (!aiClient) {
    aiClient = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });
  }

  return aiClient;
};

export const getAIModel = (): string => {
  return process.env.GROQ_MODEL || "openai/gpt-oss-20b";
};
