import React, { useState, useRef, useCallback, useEffect, forwardRef, useImperativeHandle } from 'react';
import OdometerDigit from './OdometerDigit';
import compassImageUrl from '../../assets/aiminterface.png';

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

  // RE-ADDING Helper to format angle for 3-digit display
  const formatAngleForDisplay = (angle: number): string[] => {
    const roundedAngle = Math.round(angle);
    const angleString = String(roundedAngle).padStart(3, '0');
    return [angleString[0], angleString[1], angleString[2]];
  };

  const displayedAngleDigits = formatAngleForDisplay(currentAngle);

  return (
    <div className={`flex flex-col items-center space-y-4 pointer-events-none`}>
      <div
        ref={compassRef}
        className={`w-[8.5rem] h-[8.5rem] bg-transparent rounded-full relative flex items-center justify-center touch-none ${isGameAreaDragging ? 'opacity-45' : 'opacity-100'} pointer-events-none`}
      >
        <img 
          src={compassImageUrl}
          alt="Aiming Compass"
          className="w-full h-full"
          style={compassRotationStyle}
        />
        {/* Angle display - Digits directly on compass area, each with its own background */}
        <div 
          className="absolute flex items-center justify-center select-none"
        >
          {/* This inner div is for grouping and applying flex to digits - reduced py */}
          <div className="flex items-center justify-center px-1 py-0"> 
            {displayedAngleDigits.map((digitChar, index) => {
              const digitBlockStyle: React.CSSProperties = {
                backgroundColor: '#b87333',
                borderColor: '#804A1C',
                borderWidth: '1px',
                borderStyle: 'solid',
                margin: '0 2px',
                borderRadius: '2px',
                textShadow: '1px 1px 1px rgba(0,0,0,0.5)',
              };

              return (
                <OdometerDigit
                  key={index}
                  targetDigit={parseInt(digitChar, 10)}
                  className="font-segment16c text-yellow-50 text-lg font-bold w-4 text-center py-0"
                  blockStyle={digitBlockStyle}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div 
        ref={powerBarRef} 
        className="w-full h-5 bg-gray-800 rounded-lg cursor-pointer relative overflow-hidden mt-1 mb-0 pointer-events-auto"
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
            currentPower < 34 ? 'bg-green-600' :
            currentPower < 67 ? 'bg-orange-500' :
            'bg-red-600'
          }`}
          style={{ width: `${currentPower}%` }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span 
            className="font-segment16c text-xs font-bold text-white select-none rounded-md px-1 shadow-sm"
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