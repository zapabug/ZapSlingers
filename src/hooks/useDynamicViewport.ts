import { useRef, useEffect, useState, useCallback } from 'react';
import Matter from 'matter-js';

// --- Constants ---
const MAX_VIEW_FACTOR = 2.75;   // Temporarily increased: Maximum view size multiplier - Was 1.5
const VIEWPORT_PADDING = 250;  // User updated: around objects when projectiles expand the view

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
    bodies,
    virtualWidth,
    virtualHeight,
    designAspectRatio,
    canvasSize,
    gameViewWidthFactor,
    gameViewHeightFactor,
}: UseDynamicViewportProps): DynamicViewportResult => {
    const ZOOM_LERP_FACTOR = 0.8;

    const fixedBaseGameViewHeight = virtualHeight * gameViewHeightFactor;
    // Calculate a base game view width using the designAspectRatio and the fixedBaseGameViewHeight
    // This ensures the initial game view respects the design aspect ratio.
    const fixedBaseGameViewWidth = fixedBaseGameViewHeight * designAspectRatio; 

    const currentVirtualWidthRef = useRef(fixedBaseGameViewWidth);
    const currentVirtualHeightRef = useRef(fixedBaseGameViewHeight);
    // Center of the overall virtual world, not necessarily the game view center initially.
    const currentCenterXRef = useRef(virtualWidth / 2);
    const currentCenterYRef = useRef(virtualHeight / 2);
    
    const targetVirtualWidthRef = useRef(fixedBaseGameViewWidth);
    const targetVirtualHeightRef = useRef(fixedBaseGameViewHeight);
    const targetCenterXRef = useRef(virtualWidth / 2);
    const targetCenterYRef = useRef(virtualHeight / 2);

    const [viewport, setViewport] = useState<DynamicViewportResult>({ scale: 1, offsetX: 0, offsetY: 0 });

    const updateTargetViewport = useCallback(() => {
        if (!engine || canvasSize.width === 0 || canvasSize.height === 0) return;

        // Default to fixed game view center and dimensions initially
        let currentTargetCenterX = (virtualWidth - (virtualWidth * gameViewWidthFactor)) / 2 + (virtualWidth * gameViewWidthFactor) / 2;
        let currentTargetCenterY = (virtualHeight - fixedBaseGameViewHeight) / 2 + fixedBaseGameViewHeight / 2;
        
        const activeProjectiles = bodies.filter(body => body.label.startsWith('projectile-'));

        let finalRequiredWidth;
        let finalRequiredHeight;

        if (activeProjectiles.length > 0) {
            // Start with the bounds of the fixedBaseGameView
            let dynamicMinX = currentTargetCenterX - fixedBaseGameViewWidth / 2;
            let dynamicMaxX = currentTargetCenterX + fixedBaseGameViewWidth / 2;
            let dynamicMinY = currentTargetCenterY - fixedBaseGameViewHeight / 2;
            let dynamicMaxY = currentTargetCenterY + fixedBaseGameViewHeight / 2;

            // Expand these bounds to include all active projectiles
            activeProjectiles.forEach(proj => {
                dynamicMinX = Math.min(dynamicMinX, proj.bounds.min.x);
                dynamicMaxX = Math.max(dynamicMaxX, proj.bounds.max.x);
                dynamicMinY = Math.min(dynamicMinY, proj.bounds.min.y);
                dynamicMaxY = Math.max(dynamicMaxY, proj.bounds.max.y);
            });
            
            // Add padding to the combined bounds
            finalRequiredWidth = (dynamicMaxX - dynamicMinX) + 2 * VIEWPORT_PADDING;
            finalRequiredHeight = (dynamicMaxY - dynamicMinY) + 2 * VIEWPORT_PADDING;

            // Update target center to the center of the new dynamic (and padded) bounds
            currentTargetCenterX = dynamicMinX + (finalRequiredWidth - 2 * VIEWPORT_PADDING) / 2;
            currentTargetCenterY = dynamicMinY + (finalRequiredHeight - 2 * VIEWPORT_PADDING) / 2;

            // Adjust final dimensions to maintain designAspectRatio
            if (finalRequiredWidth / finalRequiredHeight > designAspectRatio) {
                finalRequiredHeight = finalRequiredWidth / designAspectRatio;
            } else {
                finalRequiredWidth = finalRequiredHeight * designAspectRatio;
            }
        } else {
            // No projectiles, view is the fixed base game view
            finalRequiredWidth = fixedBaseGameViewWidth;
            finalRequiredHeight = fixedBaseGameViewHeight;
            // currentTargetCenterX and currentTargetCenterY are already set to the fixed view center
        }
        
        // Prevent zooming out too much (MAX_VIEW_FACTOR relative to virtual world size)
        finalRequiredWidth = Math.min(finalRequiredWidth, virtualWidth * MAX_VIEW_FACTOR);
        finalRequiredHeight = Math.min(finalRequiredHeight, virtualHeight * MAX_VIEW_FACTOR);
        
        targetVirtualWidthRef.current = finalRequiredWidth;
        targetVirtualHeightRef.current = finalRequiredHeight;
        targetCenterXRef.current = currentTargetCenterX;
        targetCenterYRef.current = currentTargetCenterY;

    }, [engine, canvasSize.width, canvasSize.height, virtualHeight, virtualWidth, gameViewWidthFactor, bodies, fixedBaseGameViewWidth, fixedBaseGameViewHeight, designAspectRatio]);

    useEffect(() => {
        let animationFrameId: number;
        const lerpAndUpdate = () => {
            // Lerp center and height as before
            currentVirtualWidthRef.current += (targetVirtualWidthRef.current - currentVirtualWidthRef.current) * ZOOM_LERP_FACTOR;
            currentVirtualHeightRef.current += (targetVirtualHeightRef.current - currentVirtualHeightRef.current) * ZOOM_LERP_FACTOR;
            currentCenterXRef.current += (targetCenterXRef.current - currentCenterXRef.current) * ZOOM_LERP_FACTOR;
            currentCenterYRef.current += (targetCenterYRef.current - currentCenterYRef.current) * ZOOM_LERP_FACTOR;

            // Lerp width towards its target (it was calculated to be consistent with targetHeight and screenAR)
            // currentVirtualWidthRef.current += (targetVirtualWidthRef.current - currentVirtualWidthRef.current) * ZOOM_LERP_FACTOR;  // This line was present, now covered by restored order

            // IMPORTANT: After lerping, force current virtual width to maintain screen aspect ratio relative to current virtual height.
            // This ensures that the dimensions used for scaling will always match the screen aspect ratio,
            // preventing pillar/letterboxing caused by lerp-induced temporary AR mismatches.
            if (canvasSize.width > 0 && canvasSize.height > 0 && currentVirtualWidthRef.current > 0 && currentVirtualHeightRef.current > 0) {
                // Since currentVirtualWidth/Height are now forced to screenAspectRatio, scaleX and scaleY should be equal.
                // We can use scaleY (as height was the primary non-adjusted lerped dimension before AR correction).
                const scaleX = canvasSize.width / currentVirtualWidthRef.current;  // Restored
                const scaleY = canvasSize.height / currentVirtualHeightRef.current; // Restored
                
                // Use the minimum scale to ensure the entire target virtual area fits on screen (Restored)
                const finalScale = Math.min(scaleX, scaleY); // Restored
                
                const finalOffsetX = (canvasSize.width / 2) - (currentCenterXRef.current * finalScale);
                const finalOffsetY = (canvasSize.height / 2) - (currentCenterYRef.current * finalScale);

                setViewport({ scale: finalScale, offsetX: finalOffsetX, offsetY: finalOffsetY });
            } else {
                 setViewport({ scale: 1, offsetX: 0, offsetY: 0 });
            }
            animationFrameId = requestAnimationFrame(lerpAndUpdate);
        };
        lerpAndUpdate();
        return () => cancelAnimationFrame(animationFrameId);
    }, [canvasSize, ZOOM_LERP_FACTOR]); // Removed direct dep on target refs, they influence current refs via lerp

    useEffect(() => {
        updateTargetViewport(); 
        const intervalId = setInterval(updateTargetViewport, 30);
        return () => clearInterval(intervalId);
    }, [updateTargetViewport]);

    return viewport;
}; 