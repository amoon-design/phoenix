import {
  createContext,
  Dispatch,
  PropsWithChildren,
  SetStateAction,
  useCallback,
  useContext,
  useState,
} from "react";

/**
 * Represents a message in the wizard chat
 */
export type WizardMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

/**
 * The current phase of the wizard
 */
export type WizardPhase = "chat" | "generating" | "applying" | "complete";

/**
 * Generated configuration from the wizard AI
 */
export type WizardGeneratedConfig = {
  systemPrompt?: string;
  userMessageTemplate?: string;
  modelProvider?: string;
  modelName?: string;
  tools?: Array<{
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  }>;
  invocationParameters?: {
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    [key: string]: unknown;
  };
};

interface PlaygroundWizardContextType {
  /**
   * Whether the wizard modal is open
   */
  isOpen: boolean;
  setIsOpen: Dispatch<SetStateAction<boolean>>;

  /**
   * Chat messages in the wizard
   */
  messages: WizardMessage[];
  setMessages: Dispatch<SetStateAction<WizardMessage[]>>;

  /**
   * Add a message to the chat
   */
  addMessage: (message: Omit<WizardMessage, "id" | "timestamp">) => void;

  /**
   * Current phase of the wizard
   */
  phase: WizardPhase;
  setPhase: Dispatch<SetStateAction<WizardPhase>>;

  /**
   * Generated configuration (populated after generation phase)
   */
  generatedConfig: WizardGeneratedConfig | null;
  setGeneratedConfig: Dispatch<SetStateAction<WizardGeneratedConfig | null>>;

  /**
   * Whether the AI is currently responding
   */
  isAiResponding: boolean;
  setIsAiResponding: Dispatch<SetStateAction<boolean>>;

  /**
   * Error message if something went wrong
   */
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;

  /**
   * Reset the wizard to its initial state
   */
  reset: () => void;
}

const PlaygroundWizardContext =
  createContext<PlaygroundWizardContextType | null>(null);

let messageIdCounter = 0;
const generateMessageId = () => `wizard-msg-${++messageIdCounter}`;

const INITIAL_AI_MESSAGE: WizardMessage = {
  id: "wizard-msg-initial",
  role: "assistant",
  content: `Hi! I'm here to help you set up your prompt in the playground. Tell me about what you're trying to build - what's the goal or task you want your AI to accomplish?`,
  timestamp: new Date(),
};

export function PlaygroundWizardProvider({ children }: PropsWithChildren) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<WizardMessage[]>([INITIAL_AI_MESSAGE]);
  const [phase, setPhase] = useState<WizardPhase>("chat");
  const [generatedConfig, setGeneratedConfig] =
    useState<WizardGeneratedConfig | null>(null);
  const [isAiResponding, setIsAiResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addMessage = useCallback(
    (message: Omit<WizardMessage, "id" | "timestamp">) => {
      const newMessage: WizardMessage = {
        ...message,
        id: generateMessageId(),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, newMessage]);
    },
    []
  );

  const reset = useCallback(() => {
    setMessages([
      {
        ...INITIAL_AI_MESSAGE,
        id: generateMessageId(),
        timestamp: new Date(),
      },
    ]);
    setPhase("chat");
    setGeneratedConfig(null);
    setIsAiResponding(false);
    setError(null);
  }, []);

  return (
    <PlaygroundWizardContext.Provider
      value={{
        isOpen,
        setIsOpen,
        messages,
        setMessages,
        addMessage,
        phase,
        setPhase,
        generatedConfig,
        setGeneratedConfig,
        isAiResponding,
        setIsAiResponding,
        error,
        setError,
        reset,
      }}
    >
      {children}
    </PlaygroundWizardContext.Provider>
  );
}

export function usePlaygroundWizard() {
  const context = useContext(PlaygroundWizardContext);
  if (!context) {
    throw new Error(
      "usePlaygroundWizard must be used within a PlaygroundWizardProvider"
    );
  }
  return context;
}



