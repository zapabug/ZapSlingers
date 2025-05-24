import React, { useState, useEffect } from 'react';

interface GameInfoOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onToggleFullscreen?: () => void; // Optional prop for fullscreen toggle
}

const GameInfoOverlay: React.FC<GameInfoOverlayProps> = ({ isOpen, onClose, onToggleFullscreen }) => {
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4 backdrop-blur-sm"
      onClick={onClose} // Close on backdrop click
    >
      <div 
        className="bg-gray-800 text-white p-6 md:p-8 rounded-lg shadow-2xl max-w-lg w-full relative border border-gray-700 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside modal content
      >
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-white text-2xl leading-none"
          aria-label="Close"
        >
          &times;
        </button>

        <h2 className="text-2xl md:text-3xl font-bold mb-6 text-center text-purple-400">Game Information</h2>

        <div className="space-y-6 mb-8">
          <div>
            <h3 className="text-xl font-semibold mb-2 text-yellow-400">How to Play</h3>
            <p className="text-gray-300 leading-relaxed">
              Welcome to Zapslingers! The objective is to defeat your opponent by reducing their ship's HP to zero. 
              Use the controls to aim your cannon and adjust firing power. 
              Each player takes turns firing. Special abilities can be used to gain an advantage. 
              The first player to win the required number of rounds wins the match!
            </p>
          </div>

          <div>
            <h3 className="text-xl font-semibold mb-3 text-yellow-400">Abilities</h3>
            <ul className="space-y-3 text-gray-300">
              <li>
                <strong className="text-green-400">ZapSplits:</strong> Fires a projectile that splits into multiple smaller shots mid-air, covering a wider area.
              </li>
              <li>
                <strong className="text-blue-400">Seeker:</strong> Fires a projectile that is subtly drawn towards the opponent's ship, helping to correct near misses.
              </li>
              <li>
                <strong className="text-pink-400">Gyro:</strong> Fires a projectile with altered gravitational properties, allowing for shots that can curve unexpectedly around obstacles.
              </li>
            </ul>
          </div>
        </div>

        {onToggleFullscreen && (
          <div className="mt-6 border-t border-gray-700 pt-6 flex justify-center">
            <button
              onClick={onToggleFullscreen}
              className="px-6 py-3 rounded font-semibold text-white text-base transition-colors bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 shadow-lg"
            >
              {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default GameInfoOverlay; 