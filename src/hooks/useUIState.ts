import { useMemo } from 'react';

interface UseUIStateProps {
  isDraggingOnGameArea: boolean;
  isInteractingWithPowerBar: boolean;
  isMyTurn: boolean;
}

interface UIState {
  isActivelyAiming: boolean;
  genericFadingControlsClasses: string;
  playerHUDsClasses: string;
  actionButtonsAreaClasses: string;
  actionButtonsInnerClasses: string;
}

export const useUIState = ({
  isDraggingOnGameArea,
  isInteractingWithPowerBar,
  isMyTurn,
}: UseUIStateProps): UIState => {
  const isActivelyAiming = useMemo(
    () => isDraggingOnGameArea || isInteractingWithPowerBar,
    [isDraggingOnGameArea, isInteractingWithPowerBar]
  );

  const genericFadingControlsClasses = useMemo(() => {
    return isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100';
  }, [isActivelyAiming]);

  const playerHUDsClasses = useMemo(() => {
    return isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-75';
  }, [isActivelyAiming]);

  const actionButtonsAreaClasses = useMemo(() => {
    // This is the outer container for ActionButtons or "Waiting for opponent"
    return isMyTurn && isActivelyAiming ? 'opacity-0 pointer-events-none' : 'opacity-100';
  }, [isMyTurn, isActivelyAiming]);

  const actionButtonsInnerClasses = useMemo(() => {
    // This is the div that specifically gets opacity-20 for the action buttons themselves
    return isActivelyAiming ? 'opacity-20 pointer-events-none' : 'opacity-100';
  }, [isActivelyAiming]);

  return {
    isActivelyAiming,
    genericFadingControlsClasses,
    playerHUDsClasses,
    actionButtonsAreaClasses,
    actionButtonsInnerClasses,
  };
}; 