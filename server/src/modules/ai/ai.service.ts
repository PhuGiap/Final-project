
import { z } from "zod";
import { zodTextFormat } from "openai/helpers/zod";
import { getAIClient, getAIModel } from "../../config/ai";

const tripSearchSchema = z.object({
  intent: z.enum(["search_trips", "other"]),

  fromCity: z.string().nullable(),
  toCity: z.string().nullable(),

  departureDate: z.string().nullable(),

  timePeriod: z.enum([
    "morning",
    "afternoon",
    "evening",
    "any",
  ]),

  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),

  passengers: z.number().int().min(1).max(10),

  needsClarification: z.boolean(),
  clarificationQuestion: z.string().nullable(),
});

export type TripSearchFilters = z.infer<typeof tripSearchSchema>;

const getVietnamDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
};

export const analyzeTripSearch = async (
  userMessage: string
): Promise<TripSearchFilters> => {
  if (!userMessage.trim()) {
    throw new Error("Search message cannot be empty.");
  }

  const currentDate = getVietnamDate();

  const systemPrompt = `
You are an AI assistant for BusGo, an online bus ticket booking system in Vietnam.

Your task is to analyze the user's Vietnamese travel request and extract search filters.

Current date in Vietnam: ${currentDate}
Timezone: Asia/Ho_Chi_Minh

Rules:
1. Only extract information explicitly stated or reasonably implied by the user.
2. Resolve relative dates such as "tomorrow", "today", and "next Monday" using the current Vietnam date.
3. Return departureDate in YYYY-MM-DD format. If no date is specified, return null.
4. Preserve Vietnamese city names with their correct accents.
5. Map time expressions:
   - morning: morning, sáng, buổi sáng
   - afternoon: afternoon, chiều, buổi chiều
   - evening: evening, tối, buổi tối, đêm
   - any: no time preference
6. Convert all ticket prices to Vietnamese Dong (VND).
7. If the user says "under 150 thousand", maxPrice must be 150000.
8. If the user does not specify passengers, use 1.
9. Passenger count must be between 1 and 10.
10. If the request is not about searching bus trips, set intent to "other".
11. If essential information is missing for a trip search, set needsClarification to true and provide a short Vietnamese clarificationQuestion.
12. Never invent cities, dates, prices, or travel information.
13. Do not provide actual trip results. Only extract search filters.
`;

  const response = await getAIClient().responses.parse({
    model: getAIModel(),
    input: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: userMessage,
      },
    ],
    text: {
      format: zodTextFormat(tripSearchSchema, "trip_search_filters"),
    },
  });

  const parsedResult = response.output_parsed;

  if (!parsedResult) {
    throw new Error("AI could not analyze the search request.");
  }

  return parsedResult;
};
