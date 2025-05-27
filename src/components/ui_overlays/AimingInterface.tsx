import React, { useState, useRef, useCallback, useEffect } from 'react';

interface AimingInterfaceProps {
  onAimChange: (aim: { angle: number; power: number }) => void;
  currentAngle: number;
  currentPower: number;
  onAimStart?: () => void;
  onAimEnd?: () => void;
  isAimingActive?: boolean;
}

const AimingInterface: React.FC<AimingInterfaceProps> = ({ 
  onAimChange, 
  currentAngle,
  currentPower,
  onAimStart,
  onAimEnd,
  isAimingActive
}) => {
  const compassRef = useRef<HTMLDivElement>(null);
  const [isDraggingInternally, setIsDraggingInternally] = useState(false);

  const isEffectivelyDragging = isAimingActive || isDraggingInternally;

  type DragEvent = globalThis.MouseEvent | globalThis.TouchEvent;

  const calculateAngle = (x: number, y: number, centerX: number, centerY: number): number => {
    const deltaX = x - centerX;
    const deltaY = y - centerY;
    const angleRad = Math.atan2(deltaY, deltaX);
    let angleDeg = angleRad * (180 / Math.PI);
    angleDeg = (angleDeg + 360) % 360;
    return angleDeg;
  };

  const handleDragStart = useCallback((event: React.MouseEvent | React.TouchEvent) => {
    setIsDraggingInternally(true);
    onAimStart?.();
    event.preventDefault();
    event.stopPropagation();
  }, [onAimStart]);

  const handleWindowDragMove = useCallback((event: DragEvent) => {
    if (!isEffectivelyDragging || !compassRef.current) return;

    const rect = compassRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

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

  }, [isEffectivelyDragging, onAimChange, currentPower]);

  const handleWindowDragEnd = useCallback(() => {
    if (!isEffectivelyDragging) return;
    setIsDraggingInternally(false);
    onAimEnd?.();
  }, [isEffectivelyDragging, onAimEnd]);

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
    if (isEffectivelyDragging) {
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
  }, [isEffectivelyDragging, handleWindowDragMove, handleWindowDragEnd]);

  const compassRotationStyle = {
    transform: `rotate(${currentAngle + 90}deg)`
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div
        ref={compassRef}
        className="w-32 h-32 bg-transparent rounded-full relative cursor-grab flex items-center justify-center touch-none"
        onMouseDown={handleDragStart}
        onTouchStart={handleDragStart}
      >
        <img 
          src="/assets/aiminterface.png" 
          alt="Aiming Compass"
          className="w-full h-full"
          style={compassRotationStyle}
        />
        <div 
          className="absolute text-black text-xl font-bold pointer-events-none select-none"
          style={{ textShadow: '5px 5px 5px rgba(245, 241, 241, 0.7)' }}
        >
          {Math.round(currentAngle)}°
        </div>
      </div>

      <div 
        ref={powerBarRef} 
        className="w-full h-5 bg-gray-800/70 rounded-lg cursor-pointer relative overflow-hidden mt-1 mb-0"
        onMouseDown={(e) => { 
          onAimStart?.(); 
          handlePowerInteraction(e); 
        }}
        onTouchStart={(e) => { 
          onAimStart?.(); 
          handlePowerInteraction(e); 
        }}
        onMouseUp={onAimEnd}
        onTouchEnd={onAimEnd}
        onMouseMove={(e) => { 
          if (e.buttons === 1) handlePowerInteraction(e); 
        }}
        onTouchMove={handlePowerInteraction}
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
          <span className="text-xs font-bold text-white pointer-events-none select-none">
            {Math.round(currentPower)}%
          </span>
        </div>
      </div>
      
    </div>
  );
};

export default AimingInterface; 