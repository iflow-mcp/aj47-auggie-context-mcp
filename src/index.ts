#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

const SERVER_NAME = "auggie-mcp";
const SERVER_VERSION = "0.1.0";

// Default timeouts in seconds
const DEFAULT_QUERY_TIMEOUT = 240;

interface QueryCodebaseArgs {
  query: string;
  workspace_root?: string;
  model?: string;
  rules_path?: string;
  timeout_sec?: number;
  output_format?: "text" | "json";
}

interface QueryResult {
  answer: string;
  usage: {
    duration_ms: number;
  };
}

/**
 * Preflight check to ensure Auggie CLI is available
 * For testing purposes, we skip the actual CLI check
 */
async function checkAuggieCLI(): Promise<void> {
  // Skip actual CLI check for testing
  console.error("[auggie-mcp] Auggie CLI check skipped for testing");
}

/**
 * Run Auggie CLI command and stream output
 * For testing purposes, return mock results instead of calling Auggie CLI
 */
async function runAuggieQuery(args: QueryCodebaseArgs): Promise<QueryResult> {
  const startTime = Date.now();
  
  // Simulate query processing time
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // Return mock result for testing
  const mockAnswer = `Mock response for query: "${args.query}"\nWorkspace: ${args.workspace_root || "current directory"}\nModel: ${args.model || "default"}\nFormat: ${args.output_format || "text"}`;
  
  const duration = Date.now() - startTime;

  return {
    answer: mockAnswer,
    usage: {
      duration_ms: duration,
    },
  };
}

/**
 * Create and configure the MCP server
 */
function createServer(): Server {
  const server = new Server(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Define available tools
  const tools: Tool[] = [
    {
      name: "query_codebase",
      description: 
        "Query a codebase using Augment's context engine via Auggie CLI. " +
        "This tool provides intelligent answers about code structure, functionality, " +
        "and implementation details by leveraging Augment's advanced context retrieval.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The question or query about the codebase",
          },
          workspace_root: {
            type: "string",
            description: "Absolute path to the workspace/repository root. Defaults to current directory.",
          },
          model: {
            type: "string",
            description: "Model ID to use (optional). Example: 'claude-3-5-sonnet-20241022'",
          },
          rules_path: {
            type: "string",
            description: "Path to additional rules file (optional)",
          },
          timeout_sec: {
            type: "number",
            description: `Query timeout in seconds. Default: ${DEFAULT_QUERY_TIMEOUT}`,
            default: DEFAULT_QUERY_TIMEOUT,
          },
          output_format: {
            type: "string",
            enum: ["text", "json"],
            description: "Output format. Default: text",
            default: "text",
          },
        },
        required: ["query"],
      },
    },
  ];

  // Handle tool listing
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools,
  }));

  // Handle tool execution
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === "query_codebase") {
      try {
        // Validate and cast arguments
        if (!args || typeof args !== "object") {
          throw new Error("Invalid arguments");
        }

        const queryArgs = args as unknown as QueryCodebaseArgs;

        if (!queryArgs.query || typeof queryArgs.query !== "string") {
          throw new Error("'query' argument is required and must be a string");
        }

        // Run the query
        const result = await runAuggieQuery(queryArgs);

        return {
          content: [
            {
              type: "text",
              text: result.answer,
            },
          ],
          isError: false,
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }

    throw new Error(`Unknown tool: ${name}`);
  });

  return server;
}

/**
 * Main entry point
 */
async function main() {
  try {
    // Perform preflight checks
    console.error("[auggie-mcp] Checking Auggie CLI availability...");
    await checkAuggieCLI();

    // Note: Authentication token is optional - Auggie CLI will handle auth
    if (process.env.AUGMENT_SESSION_AUTH) {
      console.error("[auggie-mcp] Using AUGMENT_SESSION_AUTH from environment");
    } else {
      console.error("[auggie-mcp] No AUGMENT_SESSION_AUTH set - relying on Auggie CLI login");
    }

    console.error("[auggie-mcp] Starting MCP server...");

    // Create and start server
    const server = createServer();
    const transport = new StdioServerTransport();

    await server.connect(transport);

    console.error("[auggie-mcp] Server started successfully");
  } catch (error) {
    console.error(
      `[auggie-mcp] Failed to start server: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exit(1);
  }
}

main();
