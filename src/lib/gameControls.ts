export interface GameStageStatus {
  /** Whether the active puzzle can currently be revealed via the header Reveal control */
  canReveal: boolean;
  /** Whether the active puzzle is complete and ready for the sticky Next button */
  solved: boolean;
  /** Handler invoked by the sticky footer Next button */
  onNext?: () => void;
  /** Optional secondary footer button (e.g., "Open Word" in Word Forge) */
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}
