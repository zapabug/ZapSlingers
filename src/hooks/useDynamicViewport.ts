import { useRef, useEffect, useState, useCallback } from 'react';
import Matter from 'matter-js';

// --- Constants ---
const ZOOM_LERP_FACTOR = 0.08; // Controls how smoothly the camera transitions (lower = smoother)
const MAX_VIEW_FACTOR = 1.5;   // Maximum view size multiplier (how much it can zoom out)
const VIEWPORT_PADDING = 200;  // Padding around objects when projectiles expand the view
const RESTING_VIEW_SCREEN_PADDING = 50; // Ensures fixedGameView is visible with this much padding at rest

// Props for the dynamic viewport hook that manages camera and scaling
interface UseDynamicViewportProps {
    engine: Matter.Engine | null; // Matter.js physics engine instance
    bodies: Matter.Body[]; // Array of Matter.js bodies (projectiles) to be tracked for zoom-out
    player1Ship: Matter.Body | null | undefined;
    player2Ship: Matter.Body | null | undefined;
    activePlayerIndex: 0 | 1 | null;
    virtualWidth: number; // Base width of the virtual game space
    virtualHeight: number; // Base height of the virtual game space
    designAspectRatio: number; // Target aspect ratio for the game view
    canvasSize: { width: number; height: number }; // Current dimensions of the canvas element
    // gameViewWidthFactor and gameViewHeightFactor are less directly used now but kept for potential fallback/initial state
    gameViewWidthFactor: number; 
    gameViewHeightFactor: number;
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
    player1Ship,
    player2Ship,
    activePlayerIndex,
    virtualWidth,
    virtualHeight,
    designAspectRatio, 
    canvasSize,
    gameViewWidthFactor,
    gameViewHeightFactor,
}: UseDynamicViewportProps): DynamicViewportResult => {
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
        if (!engine || !canvasSize.width || !canvasSize.height) {
            // Set to a default full view if critical elements are missing
            targetCenterXRef.current = virtualWidth / 2;
            targetCenterYRef.current = virtualHeight / 2;
            targetVirtualWidthRef.current = virtualWidth;
            targetVirtualHeightRef.current = virtualHeight;
            return;
        }

        const fixedGameViewWidth = virtualWidth * gameViewWidthFactor;
        const fixedGameViewHeight = virtualHeight * gameViewHeightFactor;
        const fixedViewMinX = (virtualWidth - fixedGameViewWidth) / 2;
        const fixedViewMaxX = fixedViewMinX + fixedGameViewWidth;
        const fixedViewMinY = (virtualHeight - fixedGameViewHeight) / 2;
        const fixedViewMaxY = fixedViewMinY + fixedGameViewHeight;

        targetCenterXRef.current = (fixedViewMinX + fixedViewMaxX) / 2; // Center remains on the fixed game view
        targetCenterYRef.current = (fixedViewMinY + fixedViewMaxY) / 2;

        let desiredContentWidth, desiredContentHeight;

        if (activeShipPos && otherShipPos) {
            // Scenario 1: Both active and other ships are known and have positions
            viewCenterX = (activeShipPos.x + otherShipPos.x) / 2;
            viewCenterY = (activeShipPos.y + otherShipPos.y) / 2;

            const minX = Math.min(activeShipPos.x, otherShipPos.x);
            const maxX = Math.max(activeShipPos.x, otherShipPos.x);
            const minY = Math.min(activeShipPos.y, otherShipPos.y);
            const maxY = Math.max(activeShipPos.y, otherShipPos.y);

            targetWidth = (maxX - minX) + 2 * SHIP_VIEW_PADDING;
            targetHeight = (maxY - minY) + 2 * SHIP_VIEW_PADDING;
        } else if (activeShipPos) {
            // Scenario 2: Only the active ship is known/has position
            viewCenterX = activeShipPos.x;
            viewCenterY = activeShipPos.y;
            targetWidth = MIN_VIEW_WIDTH_FALLBACK;
            targetHeight = MIN_VIEW_HEIGHT_FALLBACK;
        } else if (p1Pos && p2Pos) {
            // Scenario 3: Active player unknown, but both ships have positions (e.g., between turns, or cinematic)
            viewCenterX = (p1Pos.x + p2Pos.x) / 2;
            viewCenterY = (p1Pos.y + p2Pos.y) / 2;

            const minX = Math.min(p1Pos.x, p2Pos.x);
            const maxX = Math.max(p1Pos.x, p2Pos.x);
            const minY = Math.min(p1Pos.y, p2Pos.y);
            const maxY = Math.max(p1Pos.y, p2Pos.y);
            
            targetWidth = (maxX - minX) + 2 * SHIP_VIEW_PADDING;
            targetHeight = (maxY - minY) + 2 * SHIP_VIEW_PADDING;
        }
        // Else: Fallback to initial full virtualWidth/Height if no ship data at all

        // --- Dynamic inclusion of projectiles ---
        // Filter for projectiles from the 'bodies' prop
        const activeProjectiles = bodies.filter(body => body.label.startsWith('projectile-'));

        if (activeProjectiles.length > 0) {
            let contentMinX = fixedViewMinX;
            let contentMaxX = fixedViewMaxX;
            let contentMinY = fixedViewMinY;
            let contentMaxY = fixedViewMaxY;

            activeProjectiles.forEach(proj => {
                contentMinX = Math.min(contentMinX, proj.bounds.min.x);
                contentMaxX = Math.max(contentMaxX, proj.bounds.max.x);
                contentMinY = Math.min(contentMinY, proj.bounds.min.y);
                contentMaxY = Math.max(contentMaxY, proj.bounds.max.y);
            });
            
            const projectilesAndFixedViewWidth = contentMaxX - contentMinX;
            const projectilesAndFixedViewHeight = contentMaxY - contentMinY;

            desiredContentWidth = projectilesAndFixedViewWidth + 2 * VIEWPORT_PADDING;
            desiredContentHeight = projectilesAndFixedViewHeight + 2 * VIEWPORT_PADDING;
        } else {
            // No projectiles: camera shows the fixedGameView + a screen padding
            desiredContentWidth = fixedGameViewWidth + 2 * RESTING_VIEW_SCREEN_PADDING;
            desiredContentHeight = fixedGameViewHeight + 2 * RESTING_VIEW_SCREEN_PADDING;
        }
        
        // Calculate target viewport (targetW, targetH) that contains desiredContentWidth/Height
        // and strictly adheres to designAspectRatio.
        let targetW, targetH;
        if (desiredContentWidth / desiredContentHeight > designAspectRatio) {
            // Desired content is wider than designAR (or has a larger aspect ratio).
            // Fit to desiredContentWidth, calculate height based on designAspectRatio.
            targetW = desiredContentWidth;
            targetH = desiredContentWidth / designAspectRatio;
        } else {
            // Desired content is taller or same AR as designAR (or has a smaller aspect ratio).
            // Fit to desiredContentHeight, calculate width based on designAspectRatio.
            targetH = desiredContentHeight;
            targetW = desiredContentHeight * designAspectRatio;
        }
        
        // Clamping by MAX_VIEW_FACTOR, preserving aspect ratio for targetW, targetH
        const maxAllowedW = virtualWidth * MAX_VIEW_FACTOR;
        const maxAllowedH = virtualHeight * MAX_VIEW_FACTOR;

        let scaleToFitMaxView = 1.0;
        if (targetW > maxAllowedW) {
            scaleToFitMaxView = Math.min(scaleToFitMaxView, maxAllowedW / targetW);
        }
        if (targetH > maxAllowedH) {
            scaleToFitMaxView = Math.min(scaleToFitMaxView, maxAllowedH / targetH);
        }

        // Apply the calculated scale (if any clamping is needed)
        targetW *= scaleToFitMaxView;
        targetH *= scaleToFitMaxView;
        
        targetVirtualWidthRef.current = targetW;
        targetVirtualHeightRef.current = targetH;

    }, [engine, bodies, virtualWidth, virtualHeight, designAspectRatio, gameViewWidthFactor, gameViewHeightFactor, VIEWPORT_PADDING]);

    useEffect(() => {
        let animationFrameId: number;
        const lerpAndUpdate = () => {
            currentVirtualWidthRef.current += (targetVirtualWidthRef.current - currentVirtualWidthRef.current) * ZOOM_LERP_FACTOR;
            currentVirtualHeightRef.current += (targetVirtualHeightRef.current - currentVirtualHeightRef.current) * ZOOM_LERP_FACTOR;
            currentCenterXRef.current += (targetCenterXRef.current - currentCenterXRef.current) * ZOOM_LERP_FACTOR;
            currentCenterYRef.current += (targetCenterYRef.current - currentCenterYRef.current) * ZOOM_LERP_FACTOR;

            if (canvasSize.width > 0 && canvasSize.height > 0 && currentVirtualWidthRef.current > 0 && currentVirtualHeightRef.current > 0) {
                const virtualViewAspectRatio = currentVirtualWidthRef.current / currentVirtualHeightRef.current;
                const canvasAspectRatio = canvasSize.width / canvasSize.height;

                let finalScale;
                if (virtualViewAspectRatio > canvasAspectRatio) {
                    // Virtual view is wider relative to its height than the canvas is. Fit to width.
                    finalScale = canvasSize.width / currentVirtualWidthRef.current;
                } else {
                    // Virtual view is taller relative to its width than the canvas is (or aspect ratios are equal). Fit to height.
                    finalScale = canvasSize.height / currentVirtualHeightRef.current;
                }
                
                // Actual dimensions on screen after scaling
                const viewWidthOnScreen = currentVirtualWidthRef.current * finalScale; 
                const viewHeightOnScreen = currentVirtualHeightRef.current * finalScale;

                // Offset to center the scaled content on the canvas,
                // and then adjust for the virtual camera's position relative to the top-left of its own view.
                const finalOffsetX = (canvasSize.width - viewWidthOnScreen) / 2 - (currentCenterXRef.current - currentVirtualWidthRef.current / 2) * finalScale;
                const finalOffsetY = (canvasSize.height - viewHeightOnScreen) / 2 - (currentCenterYRef.current - currentVirtualHeightRef.current / 2) * finalScale;
                
                setViewport({ scale: finalScale, offsetX: finalOffsetX, offsetY: finalOffsetY });
            } else {
                 setViewport({ scale: 1, offsetX: 0, offsetY: 0 }); // Default if canvas/virtual size is invalid
            }
            animationFrameId = requestAnimationFrame(lerpAndUpdate);
        };
        lerpAndUpdate();
        return () => cancelAnimationFrame(animationFrameId);
    }, [canvasSize, targetVirtualWidthRef, targetVirtualHeightRef, targetCenterXRef, targetCenterYRef]); // Basic dependencies, ZOOM_LERP_FACTOR is a const

    useEffect(() => {
        updateTargetViewport(); 
        const intervalId = setInterval(updateTargetViewport, 100);
        return () => clearInterval(intervalId);
    }, [updateTargetViewport]);

    return viewport;
}; 