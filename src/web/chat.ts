import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Anthropic } from "@anthropic-ai/sdk";


export interface ChatResult {
    /** The model's final text answer. */
    answer: string;
    /** Which tools ran, in order: useful for showing progress and for debugging. */
    toolCalls: { name: string; input: Record<string, unknown> }[];
    /** True if the loop hit the round cap before the model finished. */
    stoppedEarly: boolean;
}


export async function runChat(
    messages: Anthropic.MessageParam[],
    { mcp, llm, tools }: { mcp: Client; llm: Anthropic; tools: Anthropic.Tool[] }
): Promise<ChatResult> {
    const toolCalls: ChatResult["toolCalls"] = [];
    let text = "";
    const convo = [...messages];
    console.log(convo)
    for (let round = 0; round < 10; round++) {
        const response = await llm.messages.create({
            model: "claude-sonnet-5-5",
            max_tokens: 1024,
            messages: convo,
            tools: tools
        });
        console.log(response)

        if (response.stop_reason === "tool_use") {
            convo.push({ role: "assistant", content: response.content });
            const results: Anthropic.ToolResultBlockParam[] = [];
            for (const block of response.content) {
                // Process each block here
                if (block.type !== "tool_use") continue;
                const input = block.input as Record<string, unknown>;
                toolCalls.push({ name: block.name, input });
                try {
                    const result = await mcp.callTool({
                        name: block.name,
                        arguments: input
                    });
                    results.push({
                        type: "tool_result",
                        tool_use_id: block.id,
                        content: toToolResultContent(result.content),
                        is_error: result.isError === true,
                    });
                }
                catch (error) {
                    console.error(`Error calling tool ${block.name}:`, error);
                    results.push({
                        type: "tool_result",
                        tool_use_id: block.id,
                        content: [{ type: "text", text: JSON.stringify(error) }],
                        is_error: true,
                    });
                }

 
            }
            convo.push({ role: "user", content: results });

        }
        else {
            text = response.content
                .filter(block => block.type === "text")
                .map(block => block.text)
                .join("");
            return {answer: text, toolCalls, stoppedEarly: false};
        }
    }
    return {answer: text, toolCalls, stoppedEarly: true};
}
/**
 * MCP tool results use MCP content blocks; Anthropic expects its own block types.
 * Keep text blocks as text and serialize anything else (images, resources) to JSON.
 */
function toToolResultContent(content: unknown): Anthropic.TextBlockParam[] {
    if (!Array.isArray(content)) return [{ type: "text", text: JSON.stringify(content ?? null) }];
    return content.map((item: { type?: string; text?: unknown }) =>
        item.type === "text" && typeof item.text === "string"
            ? { type: "text", text: item.text }
            : { type: "text", text: JSON.stringify(item) }
    );
}
