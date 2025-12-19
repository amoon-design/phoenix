import { useState } from "react";
import { css } from "@emotion/react";

import { WizardGeneratedConfig } from "./types";

const buttonCSS = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  font-size: var(--ac-global-font-size-s);
  font-weight: 500;
  line-height: 20px;
  color: var(--ac-global-text-color-900);
  background-color: var(--ac-global-background-color-light);
  border: 1px solid var(--ac-global-border-color-default);
  border-radius: var(--ac-global-rounding-medium);
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: var(--ac-global-background-color-dark);
    border-color: var(--ac-global-border-color-dark);
  }

  &:active {
    transform: translateY(1px);
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

const PlayCircleIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
  </svg>
);

export interface PlaygroundWizardButtonProps {
  /**
   * Callback when the wizard generates a configuration.
   * The parent component is responsible for applying this to the store.
   */
  onApplyConfig: (config: WizardGeneratedConfig) => void;
  /**
   * Model configuration to use for AI calls in the wizard
   */
  modelConfig: {
    provider: string;
    modelName: string;
    credentials: Array<{ envVarName: string; value: string }>;
  };
}

/**
 * Button that opens the Playground Wizard modal.
 * 
 * This component is intentionally kept minimal with no store imports.
 * Configuration is passed back via callback to avoid circular dependencies.
 */
export function PlaygroundWizardButton({
  onApplyConfig,
  modelConfig,
}: PlaygroundWizardButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [WizardModal, setWizardModal] = useState<React.ComponentType<{
    isOpen: boolean;
    onClose: () => void;
    onApplyConfig: (config: WizardGeneratedConfig) => void;
    modelConfig: {
      provider: string;
      modelName: string;
      credentials: Array<{ envVarName: string; value: string }>;
    };
  }> | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    if (!WizardModal) {
      setIsLoading(true);
      try {
        const mod = await import("./PlaygroundWizardModal");
        setWizardModal(() => mod.PlaygroundWizardModal);
        setIsLoading(false);
        setIsOpen(true);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Failed to load wizard:", err);
        setIsLoading(false);
      }
    } else {
      setIsOpen(true);
    }
  };

  const handleApply = (config: WizardGeneratedConfig) => {
    onApplyConfig(config);
    setIsOpen(false);
  };

  return (
    <>
      <button css={buttonCSS} onClick={handleClick} disabled={isLoading}>
        <PlayCircleIcon />
        {isLoading ? "Loading..." : "Wizard"}
      </button>
      {WizardModal && (
        <WizardModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          onApplyConfig={handleApply}
          modelConfig={modelConfig}
        />
      )}
    </>
  );
}
