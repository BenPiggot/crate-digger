import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../mcp/server.js";

/** Start the crate-digger MCP server in this process and connect a client to it. */
export async function connectMcp(): Promise<Client> {
    // Two transports wired to each other: whatever one sends, the other receives.
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();

    // The same server Claude Desktop uses, connected to one end instead of stdio.
    const server = createServer();
    await server.connect(serverTransport);
    
    // The client on the other end. The name identifies it to the server, like Claude Desktop's does.
    const client = new Client({ name: "crate-digger-web", version: "1.0.0" });
    await client.connect(clientTransport);
    return client;
}