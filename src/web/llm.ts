export interface ToolCall {
    id: string;
    name: string;
    input: Record<string, unknown>;
};

export interface LlmTurn {
    text: string;
    toolCalls: ToolCall[];
};

export interface Llmclient {
    respond(message: ChatMessage[], tools:ToolDefinition[]) : Promise<LlmTurn>;
}

export interface ChatMessage {
    role: "user" | "assistant" | "system";
    content: string;
}

export interface ToolDefinition {
    name: string;
    description?: string;
    inputSchema: Record<string, unknown>;
}