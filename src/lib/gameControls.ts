export interface GameStageStatus {
  /** Whether the active puzzle has an in-progress selection that can be cleared via the top-right Clear icon */
  canClear?: boolean;
  /** Whether the active puzzle can currently be revealed via the header Reveal icon */
  canReveal: boolean;
  /** Whether the active puzzle is complete and ready for the sticky Next button */
  solved: boolean;
  /** Handler invoked by the sticky footer Next button */
  onNext?: () => void;
}
