import OpenAI from "openai";
import { createInterface } from "readline";

export const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
});

const tools: OpenAI.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "get_current_weather",
      description: "Get the current weather in a given location",
      parameters: {
        type: "object",
        properties: {
          location: {
            type: "string",
            description: "The city and state, e.g San Francisco, CA",
          },
        },
        required: ["location"],
      },
    },
  },
];
const messages: OpenAI.ChatCompletionMessageParam[] = [
  {
    role: "system",
    content:
      "You are a helpful assistant that can get the current weather in a given location.",
  },
];

const getCurrentWeather = async (params: { location: string }) => {
  return `20 degrees ${params.location}`;
};

const sendToLLM = async (content: string) => {
  messages.push({
    role: "user",
    content,
  });

  const completions = await client.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages,
    tools,
  });

  const message = completions.choices[0]?.message;

  if (message) {
    messages.push(message);

    if (message.tool_calls) {
      for (const toolCall of message.tool_calls) {
        if (toolCall.type !== "function") {
          throw new Error("Tool call type must be function");
        }
        const result = await getCurrentWeather(
          JSON.parse(toolCall.function.arguments),
        );

        if (result) {
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: result,
          });
        }
      }
    }

    const completion = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages,
    });

    const response = completion.choices[0]?.message?.content;

    return response;
  }
};

const main = async () => {
  while (true) {
    const input: string = await new Promise((resolve) => {
      rl.question("Human: ", resolve);
    });

    if (input === "exit") {
      rl.close();
      break;
    }

    const response = await sendToLLM(input);
    console.log("AI: ", response);
  }
};
main();
