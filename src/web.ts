import { createApp } from "./web/server.js";
import { connectMcp } from "./web/mcp-client.js";
import { Anthropic } from "@anthropic-ai/sdk";

const mcp = await connectMcp();
const { tools } = await mcp.listTools();
console.log(process.env.ANTHROPIC_API_KEY);
const llm = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const llmTools = tools.map(({ name, description, inputSchema }) => ({
    name,
    ...(description !== undefined && { description }),
    input_schema: { ...inputSchema, required: inputSchema.required ?? null },
}));

const app = createApp(mcp, llm, llmTools);

try {
    await app.listen({ host: "127.0.0.1", port: Number(process.env.PORT ?? 8000) });
} catch (err) {
    app.log.error(err);
    process.exit(1);
}

export default app;
