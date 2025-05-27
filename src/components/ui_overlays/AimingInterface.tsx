import React, { useState, useRef, useCallback, useEffect, forwardRef, useImperativeHandle } from 'react';

interface AimingInterfaceProps {
  onAimChange: (aim: { angle: number; power: number }) => void;
  currentAngle: number;
  currentPower: number;
  onPowerInteractionStart?: () => void;
  onPowerInteractionEnd?: () => void;
  onAngleDragEnd?: () => void;
  isGameAreaDragging?: boolean;
}

export interface AimingInterfaceHandle {
  initiateDragFromEvent: (event: React.MouseEvent | React.TouchEvent, initialDragCoords?: { x: number; y: number }) => void;
}

const AimingInterface = forwardRef<AimingInterfaceHandle, AimingInterfaceProps>((
  { 
    onAimChange, 
    currentAngle,
    currentPower,
    onPowerInteractionStart,
    onPowerInteractionEnd,
    onAngleDragEnd,
    isGameAreaDragging
  }, 
  ref
) => {
  const compassRef = useRef<HTMLDivElement>(null);
  const [isDraggingAngleInternally, setIsDraggingAngleInternally] = useState(false);
  const angleCenterPointRef = useRef<{ x: number; y: number } | null>(null);

  const isPowerBarDragging = useRef(false);

  type DragEvent = globalThis.MouseEvent | globalThis.TouchEvent;

  const handleAngleDragStart = useCallback((event: React.MouseEvent | React.TouchEvent) => {
    if (isGameAreaDragging) return; // Don't start if already dragging from game area

    // Prevent default for touch to avoid scrolling, etc., and to ensure consistent event handling
    // Check if defaultPrevented is not already true to avoid errors if parent already called it.
    if (event.cancelable && !event.defaultPrevented) {
        event.preventDefault();
    }

    setIsDraggingAngleInternally(true);
    if (compassRef.current) {
        const rect = compassRef.current.getBoundingClientRect();
        angleCenterPointRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    // onPowerInteractionStart?.(); // Maybe a new prop like onAngleInteractionStart?
  }, [isGameAreaDragging]);

  useImperativeHandle(ref, () => ({
    initiateDragFromEvent: (_event: React.MouseEvent | React.TouchEvent, initialDragCoords?: { x: number; y: number }) => {
      setIsDraggingAngleInternally(true);
      if (initialDragCoords) {
        angleCenterPointRef.current = initialDragCoords;
      } else {
        if (compassRef.current) {
          const rect = compassRef.current.getBoundingClientRect();
          angleCenterPointRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        }
      }
    }
  }));

  const calculateAngle = (x: number, y: number, centerX: number, centerY: number): number => {
    const deltaX = x - centerX;
    const deltaY = y - centerY;
    const angleRad = Math.atan2(deltaY, deltaX);
    let angleDeg = angleRad * (180 / Math.PI);
    angleDeg = (angleDeg + 360) % 360;
    return angleDeg;
  };

  const handleWindowDragMove = useCallback((event: DragEvent) => {
    if (!isDraggingAngleInternally) return;

    if (event.type === 'touchmove') {
      event.preventDefault();
    }

    let centerX, centerY;
    if (angleCenterPointRef.current) {
      centerX = angleCenterPointRef.current.x;
      centerY = angleCenterPointRef.current.y;
    } else if (compassRef.current) {
      const rect = compassRef.current.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
    } else {
      return;
    }

    let clientX, clientY;
    if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) {
      clientX = event.touches[0].clientX;
      clientY = event.touches[0].clientY;
    } else if (event instanceof MouseEvent) {
      clientX = event.clientX;
      clientY = event.clientY;
    } else {
      return;
    }

    const angleDeg = calculateAngle(clientX, clientY, centerX, centerY);
    onAimChange({ angle: angleDeg, power: currentPower });

  }, [isDraggingAngleInternally, onAimChange, currentPower]);

  const handleWindowDragEnd = useCallback(() => {
    if (isDraggingAngleInternally) {
      setIsDraggingAngleInternally(false);
      angleCenterPointRef.current = null;
      onAngleDragEnd?.();
    }
    if (powerBarRef.current && isPowerBarDragging.current) {
        isPowerBarDragging.current = false;
        onPowerInteractionEnd?.();
    }
  }, [isDraggingAngleInternally, onAngleDragEnd, onPowerInteractionEnd]);

  const powerBarRef = useRef<HTMLDivElement>(null);
  const handlePowerInteraction = useCallback((event: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!powerBarRef.current) return;
    const rect = powerBarRef.current.getBoundingClientRect();
    let clientX: number;

    if ('touches' in event) {
        clientX = event.touches[0].clientX;
    } else {
        clientX = event.clientX;
    }

    const relativeX = clientX - rect.left;
    let power = (relativeX / rect.width) * 100;
    power = Math.max(0, Math.min(100, Math.round(power)));

    onAimChange({ angle: currentAngle, power: power });

  }, [currentAngle, onAimChange]);

  useEffect(() => {
    if (isDraggingAngleInternally) {
      window.addEventListener('mousemove', handleWindowDragMove);
      window.addEventListener('touchmove', handleWindowDragMove, { passive: false });
      window.addEventListener('mouseup', handleWindowDragEnd);
      window.addEventListener('touchend', handleWindowDragEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleWindowDragMove);
      window.removeEventListener('touchmove', handleWindowDragMove);
      window.removeEventListener('mouseup', handleWindowDragEnd);
      window.removeEventListener('touchend', handleWindowDragEnd);
    };
  }, [isDraggingAngleInternally, handleWindowDragMove, handleWindowDragEnd]);

  const compassRotationStyle = {
    transform: `rotate(${currentAngle + 90}deg)`
  };

  return (
    <div className={`flex flex-col items-center space-y-4`}>
      <div
        ref={compassRef}
        className={`w-32 h-32 bg-transparent rounded-full relative flex items-center justify-center touch-none ${
          isGameAreaDragging ? 'opacity-0 pointer-events-none' : 'cursor-grab opacity-100'
        }`}
        onMouseDown={handleAngleDragStart}
        onTouchStart={handleAngleDragStart}
      >
        <img 
          src="/assets/aiminterface.png" 
          alt="Aiming Compass"
          className="w-full h-full"
          style={compassRotationStyle}
        />
        {/* Angle display with steampunk plaque */}
        <div 
          className="absolute flex items-center justify-center"
          // Centering the plaque; adjust as needed if plaque size varies
        >
          <div 
            className="bg-yellow-700 border-0 border-yellow-900 rounded-md px-1 py-1 shadow-md pointer-events-none select-none"
            style={{ backgroundColor: '#b87333', borderColor: '#804A1C' }} // Copper/DarkBronze
          >
            <span 
              className="font-digital-display text-yellow-50 text-lg font-bold" // Light text on dark plaque, ADDED font-digital-display
              style={{ textShadow: '1px 1px 1px rgba(0,0,0,0.7)'}}
            >
              {Math.round(currentAngle)}°
            </span>
          </div>
        </div>
      </div>

      <div 
        ref={powerBarRef} 
        className="w-full h-5 bg-gray-800/70 rounded-lg cursor-pointer relative overflow-hidden mt-1 mb-0"
        onMouseDown={(e) => { 
          isPowerBarDragging.current = true;
          onPowerInteractionStart?.(); 
          handlePowerInteraction(e); 
        }}
        onTouchStart={(e) => { 
          isPowerBarDragging.current = true;
          onPowerInteractionStart?.(); 
          handlePowerInteraction(e); 
          e.preventDefault();
        }}
        onMouseUp={() => {
            if (isPowerBarDragging.current) {
                onPowerInteractionEnd?.();
                isPowerBarDragging.current = false;
            }
        }}
        onTouchEnd={() => {
            if (isPowerBarDragging.current) {
                onPowerInteractionEnd?.();
                isPowerBarDragging.current = false;
            }
        }}
        onMouseMove={(e) => { 
          if (e.buttons === 1 && isPowerBarDragging.current) handlePowerInteraction(e); 
        }}
        onTouchMove={(e) => {
            if (isPowerBarDragging.current) {
                handlePowerInteraction(e);
                e.preventDefault();
            }
        }}
      >
        <div 
          className={`absolute top-0 left-0 h-full transition-all duration-100 ease-linear ${
            currentPower < 34 ? 'bg-green-500' :
            currentPower < 67 ? 'bg-yellow-500' :
            'bg-red-600'
          }`}
          style={{ width: `${currentPower}%` }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span 
            className="font-digital-display text-xs font-bold text-amber-700 pointer-events-none select-none"
            style={{ textShadow: '1px 1px 2px #000000A0' }}
          >
            {Math.round(currentPower)}%
          </span>
        </div>
      </div>
      
    </div>
  );
});

export default AimingInterface; 