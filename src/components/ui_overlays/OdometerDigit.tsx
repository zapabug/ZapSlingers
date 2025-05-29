import React, { useState, useEffect, useRef } from 'react';

interface OdometerDigitProps {
  targetDigit: number; // The digit to roll to (0-9)
  className?: string; // For applying common styles like font, color, etc. Should include text-lg for 'em' unit.
  blockStyle?: React.CSSProperties; // For the copper background block style (including borders)
}

// const DIGIT_HEIGHT_EM = 1.1; // Previous value
const DIGIT_HEIGHT_EM = 1.3; // Adjusted to better match text-lg line-height (approx 28px / 18px font-size)
const NUMBERS = '0123456789';

const OdometerDigit: React.FC<OdometerDigitProps> = ({ targetDigit, className, blockStyle }) => {
  const [currentAnimatedDigit, setCurrentAnimatedDigit] = useState(targetDigit);
  const previousTargetDigitRef = useRef(targetDigit);

  useEffect(() => {
    // TODO: Add a subtle "overshoot and settle back" or a spring animation later if desired,
    // for now, direct CSS transition handles the roll.
    setCurrentAnimatedDigit(targetDigit);
    previousTargetDigitRef.current = targetDigit;
  }, [targetDigit]);

  const yOffset = -currentAnimatedDigit * DIGIT_HEIGHT_EM;

  return (
    // Outermost container: applies the blockStyle (e.g., copper plate with border)
    // and className (which provides text-lg for 'em' unit context, and w-4, text-center etc.)
    <div style={blockStyle} className={className}>
      {/* Viewport: This div defines the actual window. No border itself. */}
      {/* Its height is based on 'em' units from the parent's className (text-lg). */}
      <div
        style={{
          height: `${DIGIT_HEIGHT_EM}em`,
          lineHeight: `${DIGIT_HEIGHT_EM}em`, // Helps align text if it were static
          position: 'relative',
          overflow: 'hidden',
          // width: '100%', // Takes width from parent (w-4 from className)
        }}
      >
        {/* Sliding strip */}
        <div
          style={{
            transform: `translateY(${yOffset}em)`,
            transition: 'transform 0.3s ease-out', // CSS handles the smooth roll
            // width: '100%',
          }}
        >
          {NUMBERS.split('').map((numStr, i) => (
            // Digit cell: Font styles applied via inherited className.
            // flex items-center justify-center ensures the digit is centered in its cell.
            // Cell height must match viewport height.
            <div
              key={i}
              className={`${className} flex items-center justify-center`} // Re-apply className for text-center and other styles if not inherited effectively
              style={{
                height: `${DIGIT_HEIGHT_EM}em`,
                lineHeight: `${DIGIT_HEIGHT_EM}em`, // Explicitly set for each cell
                // width: '100%', // Takes width from parent
                // For debugging alignment:
                // backgroundColor: i === currentAnimatedDigit ? 'rgba(0,255,0,0.1)' : (i === previousTargetDigitRef.current ? 'rgba(255,0,0,0.1)' : undefined),
              }}
            >
              {numStr}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default OdometerDigit; 