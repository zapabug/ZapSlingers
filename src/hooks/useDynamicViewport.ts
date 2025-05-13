import { useRef, useEffect, useState, useCallback } from 'react';
import Matter from 'matter-js';

// --- Constants ---
const MAX_VIEW_FACTOR = 3.0;   // Temporarily increased: Maximum view size multiplier - Was 1.5
const VIEWPORT_PADDING = 400;  // Increased Padding: around objects when projectiles expand the view - Was 200

// Props for the dynamic viewport hook that manages camera and scaling
interface UseDynamicViewportProps {
    engine: Matter.Engine | null; // Matter.js physics engine instance
    bodies: Matter.Body[]; // Array of Matter.js bodies (ships, projectiles) to be tracked
    virtualWidth: number; // Base width of the virtual game space
    virtualHeight: number; // Base height of the virtual game space
    designAspectRatio: number; // Target aspect ratio for the game view
    canvasSize: { width: number; height: number }; // Current dimensions of the canvas element
    gameViewWidthFactor: number; // Factor to determine the width of the fixed game view
    gameViewHeightFactor: number; // Factor to determine the height of the fixed game view
}

// Result object containing viewport transformation values
interface DynamicViewportResult { 
    scale: number; // Current scale factor for rendering
    offsetX: number; // X-axis offset for camera positioning
    offsetY: number; // Y-axis offset for camera positioning
}

/**
 * Hook that manages dynamic viewport scaling and camera positioning.
 * It keeps the view centered on the main game area (defined by gameViewWidth/HeightFactor)
 * and zooms out dynamically to include active projectiles.
 */
export const useDynamicViewport = ({
    engine,
    bodies, // Restored
    virtualWidth,
    virtualHeight,
    designAspectRatio, 
    canvasSize,
    gameViewWidthFactor,
    gameViewHeightFactor,
}: UseDynamicViewportProps): DynamicViewportResult => {
    const ZOOM_LERP_FACTOR = 0.08; // Defined inside the hook

    // Initialize refs for current/target view to the fixed game area size and center
    const fixedInitialWidth = virtualWidth * gameViewWidthFactor;
    const fixedInitialHeight = virtualHeight * gameViewHeightFactor;
    const fixedCenterX = virtualWidth / 2;
    const fixedCenterY = virtualHeight / 2;

    const currentVirtualWidthRef = useRef(fixedInitialWidth);
    const currentVirtualHeightRef = useRef(fixedInitialHeight);
    const currentCenterXRef = useRef(fixedCenterX);
    const currentCenterYRef = useRef(fixedCenterY);
    
    const targetVirtualWidthRef = useRef(fixedInitialWidth);
    const targetVirtualHeightRef = useRef(fixedInitialHeight);
    const targetCenterXRef = useRef(fixedCenterX);
    const targetCenterYRef = useRef(fixedCenterY);

    const [viewport, setViewport] = useState<DynamicViewportResult>({ scale: 1, offsetX: 0, offsetY: 0 });

    const updateTargetViewport = useCallback(() => {
        if (!engine) return;

        // Calculate the dimensions and bounds of the fixed game view (inner dashed border)
        const fixedGameViewWidth = virtualWidth * gameViewWidthFactor;
        const fixedGameViewHeight = virtualHeight * gameViewHeightFactor;
        const fixedViewMinX = (virtualWidth - fixedGameViewWidth) / 2;
        const fixedViewMaxX = fixedViewMinX + fixedGameViewWidth;
        const fixedViewMinY = (virtualHeight - fixedGameViewHeight) / 2;
        const fixedViewMaxY = fixedViewMinY + fixedGameViewHeight;

        // The camera will always target the center of this fixed game view
        targetCenterXRef.current = (fixedViewMinX + fixedViewMaxX) / 2;
        targetCenterYRef.current = (fixedViewMinY + fixedViewMaxY) / 2;

        // Start with the bounds of the fixed game view
        let dynamicMinX = fixedViewMinX;
        let dynamicMaxX = fixedViewMaxX;
        let dynamicMinY = fixedViewMinY;
        let dynamicMaxY = fixedViewMaxY;

        const activeProjectiles = bodies.filter(body => body.label.startsWith('projectile-'));

        let requiredWidth;
        let requiredHeight;

        if (activeProjectiles.length > 0) {
            activeProjectiles.forEach(proj => {
                dynamicMinX = Math.min(dynamicMinX, proj.bounds.min.x);
                dynamicMaxX = Math.max(dynamicMaxX, proj.bounds.max.x);
                dynamicMinY = Math.min(dynamicMinY, proj.bounds.min.y);
                dynamicMaxY = Math.max(dynamicMaxY, proj.bounds.max.y);
            });
            // Calculate required dimensions to include projectiles, adding padding
            requiredWidth = (dynamicMaxX - dynamicMinX) + 2 * VIEWPORT_PADDING;
            requiredHeight = (dynamicMaxY - dynamicMinY) + 2 * VIEWPORT_PADDING;
        } else {
            // No projectiles, view is exactly the fixed game view (no padding)
            requiredWidth = fixedGameViewWidth;
            requiredHeight = fixedGameViewHeight;
        }
        
        // Adjust for aspect ratio
        if (requiredWidth / requiredHeight > designAspectRatio) {
            requiredHeight = requiredWidth / designAspectRatio;
        } else {
            requiredWidth = requiredHeight * designAspectRatio;
        }

        // Clamp zoom:
        // Ensure the view is at least as large as the fixed game view
        requiredWidth = Math.max(requiredWidth, fixedGameViewWidth);
        requiredHeight = Math.max(requiredHeight, fixedGameViewHeight);

        // Prevent zooming out too much (MAX_VIEW_FACTOR)
        requiredWidth = Math.min(requiredWidth, virtualWidth * MAX_VIEW_FACTOR);
        requiredHeight = Math.min(requiredHeight, virtualHeight * MAX_VIEW_FACTOR);
        
        // The MAX_ZOOM_FACTOR logic was here, but it's now implicitly handled by ensuring
        // the view is at least fixedGameViewWidth/Height.

        // Set target dimension refs
        targetVirtualWidthRef.current = requiredWidth;
        targetVirtualHeightRef.current = requiredHeight;

    }, [engine, bodies, virtualWidth, virtualHeight, designAspectRatio, gameViewWidthFactor, gameViewHeightFactor]); 

    useEffect(() => {
        let animationFrameId: number;
        const lerpAndUpdate = () => {
            // If the target is the fixed initial game view, snap to it.
            // Otherwise, lerp for smooth transitions when projectiles are active.
            if (
                targetVirtualWidthRef.current === fixedInitialWidth &&
                targetVirtualHeightRef.current === fixedInitialHeight
            ) {
                currentVirtualWidthRef.current = targetVirtualWidthRef.current;
                currentVirtualHeightRef.current = targetVirtualHeightRef.current;
                currentCenterXRef.current = targetCenterXRef.current;
                currentCenterYRef.current = targetCenterYRef.current;
            } else {
                currentVirtualWidthRef.current += (targetVirtualWidthRef.current - currentVirtualWidthRef.current) * ZOOM_LERP_FACTOR;
                currentVirtualHeightRef.current += (targetVirtualHeightRef.current - currentVirtualHeightRef.current) * ZOOM_LERP_FACTOR;
                currentCenterXRef.current += (targetCenterXRef.current - currentCenterXRef.current) * ZOOM_LERP_FACTOR;
                currentCenterYRef.current += (targetCenterYRef.current - currentCenterYRef.current) * ZOOM_LERP_FACTOR;
            }

            if (canvasSize.width > 0 && canvasSize.height > 0) {
                const scaleX = canvasSize.width / currentVirtualWidthRef.current; 
                const finalScale = scaleX; // Always fit width, force landscape
                const viewWidth = currentVirtualWidthRef.current * finalScale; 
                const viewHeight = currentVirtualHeightRef.current * finalScale;
                const finalOffsetX = (canvasSize.width - viewWidth) / 2 - (currentCenterXRef.current - currentVirtualWidthRef.current / 2) * finalScale;
                const finalOffsetY = (canvasSize.height - viewHeight) / 2 - (currentCenterYRef.current - currentVirtualHeightRef.current / 2) * finalScale;
                setViewport({ scale: finalScale, offsetX: finalOffsetX, offsetY: finalOffsetY });
            } else {
                 setViewport({ scale: 1, offsetX: 0, offsetY: 0 });
            }
            animationFrameId = requestAnimationFrame(lerpAndUpdate);
        };
        lerpAndUpdate();
        return () => cancelAnimationFrame(animationFrameId);
    }, [canvasSize, targetVirtualWidthRef, targetVirtualHeightRef, targetCenterXRef, targetCenterYRef, fixedInitialWidth, fixedInitialHeight, ZOOM_LERP_FACTOR]);

    useEffect(() => {
        updateTargetViewport(); 
        const intervalId = setInterval(updateTargetViewport, 50); // Decreased interval: Was 100ms
        return () => clearInterval(intervalId);
    }, [updateTargetViewport]);

    return viewport;
}; 