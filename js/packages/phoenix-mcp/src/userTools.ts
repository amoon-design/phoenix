import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_USERS_DESCRIPTION = `List all users in the Phoenix instance.

Note: This only works when authentication is enabled.

Example usage:
  Show me all users

Expected return:
  Array of user objects with their details.`;

const CREATE_USER_DESCRIPTION = `Create a new local user.

Note: This only works when authentication is enabled.

Example usage:
  Create a new user with email "user@example.com"

Expected return:
  The created user object.`;

const DELETE_USER_DESCRIPTION = `Delete a user by ID.

Note: This only works when authentication is enabled.
WARNING: This action is irreversible.

Example usage:
  Delete user with ID "user123"

Expected return:
  Confirmation of deletion.`;

export const initializeUserTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-users",
    LIST_USERS_DESCRIPTION,
    {},
    async () => {
      try {
        const response = await client.GET("/v1/users");
        return {
          content: [
            { type: "text", text: JSON.stringify(response.data?.data ?? [], null, 2) },
          ],
        };
      } catch (error) {
        return {
          content: [
            { type: "text", text: "User management requires authentication to be enabled." },
          ],
        };
      }
    }
  );

  server.tool(
    "create-user",
    CREATE_USER_DESCRIPTION,
    {
      email: z.string().email().describe("Email address for the new user"),
      username: z.string().describe("Username for the new user"),
      password: z.string().optional().describe("Password for the new user (optional, will be generated if not provided)"),
      role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER").describe("Role for the new user"),
      send_welcome_email: z.boolean().default(true).describe("Whether to send a welcome email"),
    },
    async ({ email, username, password, role, send_welcome_email }) => {
      try {
        const response = await client.POST("/v1/users", {
          body: {
            user: {
              email,
              username,
              role,
              auth_method: "LOCAL" as const,
              password,
            },
            send_welcome_email,
          },
        });
        return {
          content: [
            { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
          ],
        };
      } catch (error) {
        return {
          content: [
            { type: "text", text: "Failed to create user. Make sure authentication is enabled." },
          ],
        };
      }
    }
  );

  server.tool(
    "delete-user",
    DELETE_USER_DESCRIPTION,
    {
      user_id: z.string().describe("The ID of the user to delete"),
    },
    async ({ user_id }) => {
      try {
        await client.DELETE("/v1/users/{user_id}", {
          params: {
            path: { user_id },
          },
        });
        return {
          content: [
            { type: "text", text: `User ${user_id} deleted successfully.` },
          ],
        };
      } catch (error) {
        return {
          content: [
            { type: "text", text: "Failed to delete user. Make sure authentication is enabled." },
          ],
        };
      }
    }
  );
};

