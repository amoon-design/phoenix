import { useCallback } from "react";
import { useMutation } from "react-relay";
import { graphql } from "relay-runtime";

import {
  DEFAULT_MODEL_NAME,
  DEFAULT_MODEL_PROVIDER,
  ProviderToCredentialsConfigMap,
} from "@phoenix/constants/generativeConstants";
import { useCredentialsContext } from "@phoenix/contexts/CredentialsContext";
import type { PlaygroundStore } from "@phoenix/store";
import type {
  ChatCompletionMessageInput,
  GenerativeCredentialInput,
} from "@phoenix/pages/playground/__generated__/PlaygroundOutputMutation.graphql";
import type { ModelProvider } from "@phoenix/pages/playground/__generated__/PlaygroundOutputSubscription.graphql";
import type { useWizardLLMMutation } from "./__generated__/useWizardLLMMutation.graphql";

import { WizardGeneratedConfig, WizardMessage } from "./types";
import {
  WIZARD_CONFIG_GENERATION_SYSTEM_PROMPT,
  WIZARD_CONVERSATION_SYSTEM_PROMPT,
} from "./wizardPrompts";

const WizardChatMutation = graphql`
  mutation useWizardLLMMutation($input: ChatCompletionInput!) {
    chatCompletion(input: $input) {
      __typename
      repetitions {
        repetitionNumber
        content
        errorMessage
        span {
          id
        }
        toolCalls {
          id
          function {
            name
            arguments
          }
        }
      }
    }
  }
`;

function getCredentials(
  credentials: ReturnType<typeof useCredentialsContext>,
  provider: ModelProvider
): GenerativeCredentialInput[] {
  const providerCredentials = credentials[provider];
  const providerCredentialsConfig = ProviderToCredentialsConfigMap[provider];

  if (!providerCredentials) {
    return [];
  }
  if (providerCredentialsConfig.length === 0) {
    return [];
  }
  return providerCredentialsConfig.map((credential) => ({
    envVarName: credential.envVarName,
    value: providerCredentials[credential.envVarName] ?? "",
  }));
}

interface UseWizardLLMParams {
  messages: WizardMessage[];
  setMessages: React.Dispatch<React.SetStateAction<WizardMessage[]>>;
  setIsAiResponding: (isResponding: boolean) => void;
  setError: (error: string | null) => void;
  playgroundStore: PlaygroundStore;
  generateMessageId: () => string;
}

export function useWizardLLM({
  messages,
  setMessages,
  setIsAiResponding,
  setError,
  playgroundStore,
  generateMessageId,
}: UseWizardLLMParams) {
  const credentials = useCredentialsContext((state) => state);
  const [commitMutation] = useMutation<useWizardLLMMutation>(WizardChatMutation);

  const getModelConfig = useCallback(() => {
    const state = playgroundStore.getState();
    const firstInstance = state.instances[0];

    if (firstInstance) {
      return {
        provider: firstInstance.model.provider,
        modelName: firstInstance.model.modelName || DEFAULT_MODEL_NAME,
        baseUrl: firstInstance.model.baseUrl,
      };
    }

    return {
      provider: DEFAULT_MODEL_PROVIDER,
      modelName: DEFAULT_MODEL_NAME,
      baseUrl: null,
    };
  }, [playgroundStore]);

  const sendMessage = useCallback(
    async (userMessage: string) => {
      // Add user message to the list
      const userMsg: WizardMessage = {
        id: generateMessageId(),
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsAiResponding(true);
      setError(null);

      const modelConfig = getModelConfig();
      const creds = getCredentials(credentials, modelConfig.provider);

      // Build chat messages for the API
      const chatMessages: ChatCompletionMessageInput[] = [
        { role: "SYSTEM", content: WIZARD_CONVERSATION_SYSTEM_PROMPT },
        ...messages.map((msg) => ({
          role: msg.role === "user" ? ("USER" as const) : ("AI" as const),
          content: msg.content,
        })),
        { role: "USER", content: userMessage },
      ];

      try {
        commitMutation({
          variables: {
            input: {
              messages: chatMessages,
              model: {
                providerKey: modelConfig.provider,
                name: modelConfig.modelName,
                baseUrl: modelConfig.baseUrl,
              },
              credentials: creds,
              invocationParameters: [
                {
                  invocationName: "temperature",
                  valueFloat: 0.7,
                },
              ],
              repetitions: 1,
            },
          },
          onCompleted: (response) => {
            setIsAiResponding(false);
            const aiResponseContent =
              response.chatCompletion?.repetitions?.[0]?.content;
            const errorMessage =
              response.chatCompletion?.repetitions?.[0]?.errorMessage;

            if (errorMessage) {
              setError(errorMessage);
              return;
            }

            if (aiResponseContent) {
              setMessages((prev) => [
                ...prev,
                {
                  id: generateMessageId(),
                  role: "assistant",
                  content: aiResponseContent,
                  timestamp: new Date(),
                },
              ]);
            }
          },
          onError: (error) => {
            setIsAiResponding(false);
            setError(error.message || "Failed to get AI response");
          },
        });
      } catch (err) {
        setIsAiResponding(false);
        setError(err instanceof Error ? err.message : "Failed to get AI response");
      }
    },
    [
      credentials,
      getModelConfig,
      commitMutation,
      messages,
      setMessages,
      setIsAiResponding,
      setError,
      generateMessageId,
    ]
  );

  const generateConfig = useCallback(async (): Promise<WizardGeneratedConfig | null> => {
    const modelConfig = getModelConfig();
    const creds = getCredentials(credentials, modelConfig.provider);

    // Build chat history for config generation
    const chatHistory: ChatCompletionMessageInput[] = messages.map((msg) => ({
      role: msg.role === "user" ? ("USER" as const) : ("AI" as const),
      content: msg.content,
    }));

    const configGenerationMessages: ChatCompletionMessageInput[] = [
      { role: "SYSTEM", content: WIZARD_CONFIG_GENERATION_SYSTEM_PROMPT },
      ...chatHistory,
    ];

    return new Promise((resolve, reject) => {
      commitMutation({
        variables: {
          input: {
            messages: configGenerationMessages,
            model: {
              providerKey: modelConfig.provider,
              name: modelConfig.modelName,
              baseUrl: modelConfig.baseUrl,
            },
            credentials: creds,
            invocationParameters: [
              {
                invocationName: "temperature",
                valueFloat: 0.3,
              },
            ],
            repetitions: 1,
          },
        },
        onCompleted: (response) => {
          const configJson = response.chatCompletion?.repetitions?.[0]?.content;
          const errorMessage =
            response.chatCompletion?.repetitions?.[0]?.errorMessage;

          if (errorMessage) {
            reject(new Error(errorMessage));
            return;
          }

          if (configJson) {
            try {
              let jsonStr = configJson;
              // Extract JSON from markdown code blocks if present
              const jsonMatch = configJson.match(/```(?:json)?\s*([\s\S]*?)```/);
              if (jsonMatch) {
                jsonStr = jsonMatch[1].trim();
              }
              const config = JSON.parse(jsonStr) as WizardGeneratedConfig;
              resolve(config);
            } catch {
              reject(new Error("Failed to parse AI generated config"));
            }
          } else {
            reject(new Error("No content in AI response"));
          }
        },
        onError: (error) => {
          reject(error);
        },
      });
    });
  }, [credentials, getModelConfig, commitMutation, messages]);

  return { sendMessage, generateConfig };
}
