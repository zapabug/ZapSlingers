import { useRef, useEffect, useState, useCallback } from 'react';
import Matter from 'matter-js';

// --- Constants ---
const ZOOM_LERP_FACTOR = 0.08; // Controls how smoothly the camera transitions (lower = smoother)
const MAX_VIEW_FACTOR = 1.5;   // Maximum view size multiplier (how much it can zoom out)
const VIEWPORT_PADDING = 200;  // Padding around objects when projectiles expand the view - Increased from 100
const SHIP_VIEW_PADDING = 250; // Padding around ships when they are the primary focus
const MIN_VIEW_WIDTH_FALLBACK = 800; // Minimum viewport width when focusing on a single ship or fallback
const MIN_VIEW_HEIGHT_FALLBACK = 600; // Minimum viewport height for single ship or fallback
const ABSOLUTE_MIN_VIEW_WIDTH = 500; // Absolute minimum viewport width to prevent over-zooming
const ABSOLUTE_MIN_VIEW_HEIGHT = 350; // Absolute minimum viewport height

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

        const p1Pos = player1Ship?.position;
        const p2Pos = player2Ship?.position;
        let activeShipBody: Matter.Body | null | undefined = null;
        let otherShipBody: Matter.Body | null | undefined = null;

        if (activePlayerIndex === 0) {
            activeShipBody = player1Ship;
            otherShipBody = player2Ship;
        } else if (activePlayerIndex === 1) {
            activeShipBody = player2Ship;
            otherShipBody = player1Ship;
        }
        
        const activeShipPos = activeShipBody?.position;
        const otherShipPos = otherShipBody?.position;

        let viewCenterX = virtualWidth / 2;
        let viewCenterY = virtualHeight / 2;
        let targetWidth = virtualWidth;
        let targetHeight = virtualHeight;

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
            let currentViewMinX = viewCenterX - targetWidth / 2;
            let currentViewMaxX = viewCenterX + targetWidth / 2;
            let currentViewMinY = viewCenterY - targetHeight / 2;
            let currentViewMaxY = viewCenterY + targetHeight / 2;

            activeProjectiles.forEach(proj => {
                currentViewMinX = Math.min(currentViewMinX, proj.bounds.min.x);
                currentViewMaxX = Math.max(currentViewMaxX, proj.bounds.max.x);
                currentViewMinY = Math.min(currentViewMinY, proj.bounds.min.y);
                currentViewMaxY = Math.max(currentViewMaxY, proj.bounds.max.y);
            });
            
            // Update center and dimensions if projectiles expanded the view
            // Add VIEWPORT_PADDING (for projectiles) not SHIP_VIEW_PADDING here
            targetWidth = (currentViewMaxX - currentViewMinX) + 2 * VIEWPORT_PADDING;
            targetHeight = (currentViewMaxY - currentViewMinY) + 2 * VIEWPORT_PADDING;
            viewCenterX = (currentViewMinX + currentViewMaxX) / 2;
            viewCenterY = (currentViewMinY + currentViewMaxY) / 2;
        }
        // --- End projectile inclusion ---

        // Aspect Ratio Correction
        if (targetWidth / targetHeight > designAspectRatio) {
            targetHeight = targetWidth / designAspectRatio;
        } else {
            targetWidth = targetHeight * designAspectRatio;
        }

        // Clamping (min/max zoom)
        targetWidth = Math.max(targetWidth, ABSOLUTE_MIN_VIEW_WIDTH);
        targetHeight = Math.max(targetHeight, ABSOLUTE_MIN_VIEW_HEIGHT);
        
        targetWidth = Math.min(targetWidth, virtualWidth * MAX_VIEW_FACTOR);
        targetHeight = Math.min(targetHeight, virtualHeight * MAX_VIEW_FACTOR);
        
        // Final assignment to target refs
        targetCenterXRef.current = viewCenterX;
        targetCenterYRef.current = viewCenterY;
        targetVirtualWidthRef.current = targetWidth;
        targetVirtualHeightRef.current = targetHeight;

    }, [
        engine, bodies, player1Ship, player2Ship, activePlayerIndex, 
        virtualWidth, virtualHeight, designAspectRatio, canvasSize,
        gameViewWidthFactor, gameViewHeightFactor // Kept in case of future use in fallback
    ]); 

    useEffect(() => {
        let animationFrameId: number;
        const lerpAndUpdate = () => {
            currentVirtualWidthRef.current += (targetVirtualWidthRef.current - currentVirtualWidthRef.current) * ZOOM_LERP_FACTOR;
            currentVirtualHeightRef.current += (targetVirtualHeightRef.current - currentVirtualHeightRef.current) * ZOOM_LERP_FACTOR;
            currentCenterXRef.current += (targetCenterXRef.current - currentCenterXRef.current) * ZOOM_LERP_FACTOR;
            currentCenterYRef.current += (targetCenterYRef.current - currentCenterYRef.current) * ZOOM_LERP_FACTOR;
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
    }, [canvasSize, targetVirtualWidthRef, targetVirtualHeightRef, targetCenterXRef, targetCenterYRef]); 

    useEffect(() => {
        updateTargetViewport(); 
        const intervalId = setInterval(updateTargetViewport, 100);
        return () => clearInterval(intervalId);
    }, [updateTargetViewport]);

    return viewport;
}; 