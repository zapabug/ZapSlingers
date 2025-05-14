import React, { useRef, useEffect, useState } from 'react';
import Matter from 'matter-js';
import { ProjectileBody } from '../../hooks/useShotTracers';
import { MatterPhysicsHandles } from '../../hooks/useMatterPhysics';
import { useDynamicViewport } from '../../hooks/useDynamicViewport';
import { UseGameLogicReturn } from '../../hooks/useGameLogic';
import type { GameSettingsProfile } from '../../config/gameSettings';
import { getAssetPath } from '../../utils/assetPath';

// Define props for the GameRenderer component
interface GameRendererProps {
  physicsHandles: MatterPhysicsHandles | null;
  shotTracerHandlers: UseGameLogicReturn['shotTracerHandlers'];
  settings: GameSettingsProfile;
  aimStates: [{ angle: number; power: number }, { angle: number; power: number }];
  currentPlayerIndex: number;
  // Add a prop to pass planet image indices if needed, or derive from body
}

// Drawing Helpers
const drawBackground = (ctx: CanvasRenderingContext2D, img: HTMLImageElement | null) => {
    const canvas = ctx.canvas;
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    if (img && img.naturalWidth && img.naturalHeight) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = canvasWidth / canvasHeight;

        let drawWidth = canvasWidth;
        let drawHeight = canvasHeight;

        if (imgRatio > canvasRatio) {
            // Image is wider than canvas aspect ratio -> fit height, crop width
            drawHeight = canvasHeight;
            drawWidth = drawHeight * imgRatio;
        } else {
            // Image is taller than canvas aspect ratio (or same) -> fit width, crop height
            drawWidth = canvasWidth;
            drawHeight = drawWidth / imgRatio;
        }

        // Draw the image to cover the *actual* canvas, centered
        // Note: We draw relative to the current transform, so 0,0 is the top-left
        // IF the viewport transform wasn't applied before calling this.
        // HOWEVER, the viewport transform *IS* applied before this.
        // So we need to draw relative to the *transformed* origin.
        // The easiest way is to draw relative to the canvas dimensions
        // *before* the viewport transform, assuming the transform centers the view.

        // Let's adjust based on the viewport translation applied before this function
        // The viewport centers on (0,0) of the virtual world, mapping it to canvas center.
        // So, drawing at (0,0) in canvas coords requires drawing at
        // (-canvasWidth/2 / scale, -canvasHeight/2 / scale) in world coords after scaling.
        // OR, simpler: draw directly in canvas coords before restoring the ctx state.
        // BUT this func IS called *after* save/translate/scale.

        // Let's draw relative to the canvas *viewport*, not the virtual world coordinates
        // used by other elements. We need to draw covering canvasWidth/Height
        // starting from (0,0) *in the canvas coordinate system*.
        // Since the context is already translated and scaled, drawing at 0,0
        // will be off-center relative to the canvas itself.
        // We need to undo the translation *for the background*.

        // Get current transform (includes viewport scale and offset)
        const transform = ctx.getTransform();
        // Invert the transform to map canvas coords back to the 'world' coords
        // expected by drawImage after the transform is applied
        const pt = new DOMPoint(0, 0).matrixTransform(transform.inverse());
        const scaledPt = new DOMPoint(canvasWidth, canvasHeight).matrixTransform(transform.inverse());

        const drawX = pt.x;
        const drawY = pt.y;
        const effectiveDrawWidth = scaledPt.x - pt.x;
        const effectiveDrawHeight = scaledPt.y - pt.y;


        // Calculate scale to cover the effective drawing area
        const effectiveRatio = effectiveDrawWidth / effectiveDrawHeight;
        let finalDrawWidth, finalDrawHeight, finalDrawX, finalDrawY;

        if (imgRatio > effectiveRatio) {
            // Fit height, crop width (relative to effective area)
            finalDrawHeight = effectiveDrawHeight;
            finalDrawWidth = finalDrawHeight * imgRatio;
            finalDrawX = drawX + (effectiveDrawWidth - finalDrawWidth) / 2;
            finalDrawY = drawY;
        } else {
            // Fit width, crop height (relative to effective area)
            finalDrawWidth = effectiveDrawWidth;
            finalDrawHeight = finalDrawWidth / imgRatio;
            finalDrawX = drawX;
            finalDrawY = drawY + (effectiveDrawHeight - finalDrawHeight) / 2;
        }


        ctx.drawImage(img, finalDrawX, finalDrawY, finalDrawWidth, finalDrawHeight);

    } else {
         // Fallback: Fill the visible area with a solid color
         // Use the inverse transform logic similar to above to find the corners
        const transform = ctx.getTransform();
        const pt00 = new DOMPoint(0, 0).matrixTransform(transform.inverse());
        const ptWH = new DOMPoint(canvasWidth, canvasHeight).matrixTransform(transform.inverse());
        ctx.fillStyle = '#000020';
        ctx.fillRect(pt00.x, pt00.y, ptWH.x - pt00.x, ptWH.y - pt00.y);
    }
};
const drawBorder = (ctx: CanvasRenderingContext2D, scale: number, settings: GameSettingsProfile) => {
    ctx.strokeStyle = 'rgba(207, 145, 30, 0.76)';
    ctx.lineWidth = 2 / scale;
    const borderX = -settings.VIRTUAL_WIDTH / 2;
    const borderY = -settings.VIRTUAL_HEIGHT;
    const borderWidth = settings.VIRTUAL_WIDTH * 2;
    const borderHeight = settings.VIRTUAL_HEIGHT * 3;
    ctx.strokeRect(borderX, borderY, borderWidth, borderHeight);
 };
const drawInnerBorder = (ctx: CanvasRenderingContext2D, scale: number, settings: GameSettingsProfile) => {
    // Calculate dimensions and position for the inner border (gameView)
    const innerWidth = settings.VIRTUAL_WIDTH * settings.GAME_VIEW_WIDTH_FACTOR;
    const innerHeight = settings.VIRTUAL_HEIGHT * settings.GAME_VIEW_HEIGHT_FACTOR;

    // Calculate top-left for the inner border to be centered within VIRTUAL_WIDTH/HEIGHT
    // This matches the gameViewMinX/Y calculation in useGameInitialization
    const innerX = (settings.VIRTUAL_WIDTH - innerWidth) / 2;
    const innerY = (settings.VIRTUAL_HEIGHT - innerHeight) / 2;

    ctx.strokeStyle = 'rgba(220, 165, 40, 0.7)'; // A slightly different gold/brown
    ctx.lineWidth = 1.5 / scale; // Can be same or different
    ctx.strokeRect(innerX, innerY, innerWidth, innerHeight);
};
const drawPlanet = (
    ctx: CanvasRenderingContext2D,
    body: Matter.Body,
    settings: GameSettingsProfile,
    planetImages: (HTMLImageElement | null)[],
    slingerImage: HTMLImageElement | null
) => {
    const { x, y } = body.position;
    const physicsRadius = body.plugin?.Zapslingers?.radius || settings.PLANET_MIN_RADIUS;
    
    // Make visual radius 2px larger than physics radius to match collision detection
    const visualRadius = physicsRadius + 2;

    let imageToDraw: HTMLImageElement | null = null;
    let isSlinger = false;

    if (body.label === 'slingger-planet' && slingerImage) {
        imageToDraw = slingerImage;
        isSlinger = true;
    } else if (body.label.startsWith('planet-')) {
        // Assuming planet label is like 'planet-0', 'planet-1', etc.
        // Or, better: body.plugin.Zapslingers.imageIndex
        const imageIndex = body.plugin?.Zapslingers?.imageIndex;
        if (typeof imageIndex === 'number' && planetImages[imageIndex]) {
            imageToDraw = planetImages[imageIndex];
        }
    }

    if (imageToDraw && imageToDraw.complete && imageToDraw.naturalWidth !== 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, visualRadius, 0, Math.PI * 2);
        ctx.clip(); // Clip to the circle
        ctx.drawImage(
            imageToDraw,
            x - visualRadius,
            y - visualRadius,
            visualRadius * 2,
            visualRadius * 2
        );
        ctx.restore();

        // If it's a slinger, still draw the equilibrium ring
        if (isSlinger) {
            const {
                GRAVITY_CONSTANT,
                VIRTUAL_WIDTH,
                SLINGGER_ATTRACTION_FACTOR,
                SLINGGER_REPULSION_AOE_FACTOR
            } = settings;

            if (GRAVITY_CONSTANT > 0 && SLINGGER_ATTRACTION_FACTOR > 0 && SLINGGER_REPULSION_AOE_FACTOR > 0) {
                const R_slingger = physicsRadius; // Use physics radius for calculation
                const d_eq = R_slingger * SLINGGER_REPULSION_AOE_FACTOR;
                if (d_eq > 0 && d_eq < VIRTUAL_WIDTH * 2) {
                    ctx.beginPath();
                    ctx.arc(x, y, d_eq, 0, 2 * Math.PI);
                    ctx.strokeStyle = 'rgba(255, 165, 0, 0.6)';
                    ctx.lineWidth = 2 / ctx.getTransform().a;
                    ctx.setLineDash([8, 4]);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            }
        }
    } else {
        if (body.label.startsWith('planet-') && !imageToDraw) {
            console.log(`[GameRenderer] Fallback: No image for planet ${body.label}, imageIndex: ${body.plugin?.Zapslingers?.imageIndex}`);
        }
        // Fallback to gradient drawing if image not loaded or invalid
        // (Keeping original gradient logic for fallback)
        let gradient: CanvasGradient;
        if (body.label === 'slingger-planet') {
            const baseOrange = '#D97706';
            const brightOrange = '#F59E0B';
            const veryBrightOrange = '#FCD34D';
            const maxRadius = 250;
            const brightnessFactor = Math.min(1, Math.max(0, physicsRadius / maxRadius));
            const centerColor = brightnessFactor < 0.5 ? brightOrange : veryBrightOrange;
            gradient = ctx.createRadialGradient(x, y, visualRadius * 0.1, x, y, visualRadius);
            gradient.addColorStop(0, centerColor);
            gradient.addColorStop(0.7, brightOrange);
            gradient.addColorStop(1, baseOrange);
        } else {
            const centerGray = '#A0A0A0';
            const edgeGray = '#606060';
            gradient = ctx.createRadialGradient(x, y, visualRadius * 0.2, x, y, visualRadius);
            gradient.addColorStop(0, centerGray);
            gradient.addColorStop(1, edgeGray);
        }
        ctx.beginPath();
        ctx.arc(x, y, visualRadius, 0, 2 * Math.PI);
        ctx.fillStyle = gradient;
        ctx.fill();

        // --- Draw Equilibrium Ring for SLINGGER Planets (if fallback gradient is used) ---
        if (body.label === 'slingger-planet') {
             const {
                GRAVITY_CONSTANT,
                VIRTUAL_WIDTH,
                SLINGGER_ATTRACTION_FACTOR,
                SLINGGER_REPULSION_AOE_FACTOR
            } = settings;
             if (GRAVITY_CONSTANT > 0 && SLINGGER_ATTRACTION_FACTOR > 0 && SLINGGER_REPULSION_AOE_FACTOR > 0) {
                const R_slingger = physicsRadius; // Use physics radius for calculation
                const d_eq = R_slingger * SLINGGER_REPULSION_AOE_FACTOR;
                if (d_eq > 0 && d_eq < VIRTUAL_WIDTH * 2) {
                    ctx.beginPath();
                    ctx.arc(x, y, d_eq, 0, 2 * Math.PI);
                    ctx.strokeStyle = 'rgba(255, 165, 0, 0.6)';
                    ctx.lineWidth = 2 / ctx.getTransform().a;
                    ctx.setLineDash([8, 4]);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            }
        }
        // --- End Equilibrium Ring ---
    }
};
const drawShip = (
    ctx: CanvasRenderingContext2D, 
    body: Matter.Body, 
    currentBlueShipImg: HTMLImageElement | null,
    currentRedShipImg: HTMLImageElement | null,
    settings: GameSettingsProfile
) => {
    const playerIndex = parseInt(body.label.split('-')[1], 10);
    const shipImage = playerIndex === 0 ? currentBlueShipImg : currentRedShipImg;

    if (!shipImage || shipImage.width === 0) { // Check width to prevent division by zero
        return; 
    }

    // Calculate desired draw size based on SHIP_RADIUS
    const targetDiameter = settings.SHIP_RADIUS * 2;
    const aspectRatio = shipImage.height / shipImage.width;
    const drawWidth = targetDiameter;
    const drawHeight = targetDiameter * aspectRatio;

    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    // Change offset: Rotate based on physics angle, assuming sprite faces UP by default (+90 deg offset)
    ctx.rotate(body.angle + Math.PI / 2); 
    
    // Draw the image centered, scaled to the calculated size
    ctx.drawImage(
        shipImage, 
        -drawWidth / 2, 
        -drawHeight / 2,
        drawWidth,
        drawHeight
    );
    
    ctx.restore();
 };
const drawProjectile = (ctx: CanvasRenderingContext2D, body: Matter.Body & ProjectileBody, settings: GameSettingsProfile) => {
    ctx.beginPath();
    ctx.arc(body.position.x, body.position.y, settings.STANDARD_PROJECTILE_RADIUS, 0, 2 * Math.PI);
    const ownerIndex = body.custom?.firedByPlayerIndex ?? 0;
    ctx.fillStyle = ownerIndex === 0 ? '#add8e6' : '#ffcccb';
    ctx.fill();
 };
const drawHistoricalTrace = (ctx: CanvasRenderingContext2D, trace: Matter.Vector[]) => {
    if (trace.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(trace[0].x, trace[0].y);
    for (let i = 1; i < trace.length; i++) {
      ctx.lineTo(trace[i].x, trace[i].y);
    }
    ctx.strokeStyle = '#C0C0C0'; 
    ctx.lineWidth = 2; 
    ctx.setLineDash([8, 4]); 
    ctx.stroke();
    ctx.setLineDash([]); 
 };

// --- GameRenderer Component (Standard Function) ---
const GameRenderer: React.FC<GameRendererProps> = ({ physicsHandles, shotTracerHandlers, settings, aimStates, currentPlayerIndex }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [blueShipImg, setBlueShipImg] = useState<HTMLImageElement | null>(null);
  const [redShipImg, setRedShipImg] = useState<HTMLImageElement | null>(null);
  const [backgroundImg, setBackgroundImg] = useState<HTMLImageElement | null>(null);
  const [planetImages, setPlanetImages] = useState<(HTMLImageElement | null)[]>([]);
  const [slingerImage, setSlingerImage] = useState<HTMLImageElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const { lastShotTraces } = shotTracerHandlers;

  const allBodies = physicsHandles ? physicsHandles.getAllBodies() : [];
  const viewport = useDynamicViewport({
    engine: physicsHandles?.engine || null,
    bodies: allBodies, // Pass all bodies for dynamic zooming
    virtualWidth: settings.VIRTUAL_WIDTH,
    virtualHeight: settings.VIRTUAL_HEIGHT,
    designAspectRatio: settings.VIRTUAL_WIDTH / settings.VIRTUAL_HEIGHT, // Or a dedicated setting if aspect ratio differs
    canvasSize,
    gameViewWidthFactor: settings.GAME_VIEW_WIDTH_FACTOR,
    gameViewHeightFactor: settings.GAME_VIEW_HEIGHT_FACTOR,
  });

  const latestTracesRef = useRef(lastShotTraces);
  useEffect(() => {
    latestTracesRef.current = lastShotTraces;
  }, [lastShotTraces]);

  // Re-implement Resize Handling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Use ResizeObserver for modern browsers
    const resizeObserver = new ResizeObserver(entries => {
        for (const entry of entries) {
            const { width, height } = entry.contentRect;
            console.log(`[GameRenderer ResizeObserver] Canvas resized to: ${width}x${height}`);
            setCanvasSize({ width, height });
            // Also update canvas element dimensions directly
            // This is crucial for the drawing context resolution
            canvas.width = width;
            canvas.height = height;
        }
    });

    resizeObserver.observe(canvas);

    // Initial size check
    const initialWidth = canvas.clientWidth;
    const initialHeight = canvas.clientHeight;
    if (initialWidth > 0 && initialHeight > 0) {
        console.log(`[GameRenderer Resize] Setting initial canvas size: ${initialWidth}x${initialHeight}`);
        setCanvasSize({ width: initialWidth, height: initialHeight });
        canvas.width = initialWidth;
        canvas.height = initialHeight;
    }

    return () => {
        resizeObserver.disconnect();
    };
}, []); // Run only once on mount

  // Load images
  useEffect(() => {
    const blueImg = new Image();
    blueImg.src = getAssetPath('/assets/spaceship_small_blue.png');
    blueImg.onload = () => setBlueShipImg(blueImg);

    const redImg = new Image();
    redImg.src = getAssetPath('/assets/spaceship_small_red.png');
    redImg.onload = () => setRedShipImg(redImg);

    const background = new Image();
    background.src = getAssetPath('/assets/backdrop.png');
    background.onload = () => setBackgroundImg(background);

    // Load planet images
    const pImages: (HTMLImageElement | null)[] = [];
    const planetImagePaths = [
        getAssetPath('/assets/planet1.png'),
        getAssetPath('/assets/planet2.png'),
        getAssetPath('/assets/planet3.png'),
        getAssetPath('/assets/planet4.png'),
    ];
    let loadedPlanetImages = 0;
    planetImagePaths.forEach((path, index) => {
        const img = new Image();
        img.src = path;
        pImages[index] = img; // Store immediately to keep order
        img.onload = () => {
            loadedPlanetImages++;
            if (loadedPlanetImages === planetImagePaths.length) {
                setPlanetImages([...pImages]); // Set state once all are loaded (or attempted)
            }
        };
        img.onerror = () => { // Handle error: image might not load
            loadedPlanetImages++;
             pImages[index] = null; // Mark as null if error
            if (loadedPlanetImages === planetImagePaths.length) {
                setPlanetImages([...pImages]);
            }
        };
    });

    // Load slinger image
    const slingerImg = new Image();
    slingerImg.src = getAssetPath('/assets/slinger.png');
    slingerImg.onload = () => setSlingerImage(slingerImg);
    slingerImg.onerror = () => setSlingerImage(null);

  }, []); // Empty dependency array to run once on mount

  // Log currentPlayerIndex to satisfy linter (temporary)
  useEffect(() => {
    console.log('[GameRenderer] Current Player Index:', currentPlayerIndex);
  }, [currentPlayerIndex]);

  // --- Render Loop ---
  useEffect(() => {
    let animationFrameId: number;
    const renderLoop = () => {
        const canvas = canvasRef.current;
        const engine = physicsHandles?.engine; // Keep optional chaining
        const bodiesGetter = physicsHandles?.getAllBodies; // Keep optional chaining

        if (!canvas || !engine || !bodiesGetter) {
            animationFrameId = requestAnimationFrame(renderLoop);
            return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            animationFrameId = requestAnimationFrame(renderLoop);
            return;
        }

        // Reset the current transformation matrix to identity
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Log values just before transform
        console.log(`[Renderer] Canvas: ${canvas.width.toFixed(2)}x${canvas.height.toFixed(2)}`);
        console.log(`[Renderer] Applying Viewport: scale=${viewport.scale.toFixed(4)}, offsetX=${viewport.offsetX.toFixed(2)}, offsetY=${viewport.offsetY.toFixed(2)}`);

        ctx.translate(viewport.offsetX, viewport.offsetY);
        ctx.scale(viewport.scale, viewport.scale);

        // Draw Background and Border first
        if (backgroundImg) {
            drawBackground(ctx, backgroundImg);
        }
        drawBorder(ctx, viewport.scale, settings);
        drawInnerBorder(ctx, viewport.scale, settings);

        // TEST: Draw a bright green rectangle at virtual (0,0) with a larger size, ON TOP -- REMOVED
        // ctx.fillStyle = 'lime';
        // ctx.fillRect(0, 0, 100 / viewport.scale, 100 / viewport.scale); 

        // Get bodies and remove conditional logging
        const bodies = bodiesGetter();

        // Iterate and draw
        bodies.forEach((body: Matter.Body) => {
            if (body.label.startsWith('planet-') || body.label === 'slingger-planet') {
                 drawPlanet(ctx, body, settings, planetImages, slingerImage);
            } else if (body.label.startsWith('ship-')) {
                if (blueShipImg && redShipImg) {
                    drawShip(ctx, body, blueShipImg, redShipImg, settings); 
                }
                
                // Aiming indicator based on settings.SHIP_RADIUS and aim power
                const playerIndex = parseInt(body.label.split('-')[1], 10) as 0 | 1;
                const currentPower = aimStates[playerIndex]?.power || 0; // Get power for this ship
                const minIndicatorLength = settings.SHIP_RADIUS * 0.5; 
                const maxIndicatorLength = settings.SHIP_RADIUS * 2.5; 
                const aimLength = minIndicatorLength + (maxIndicatorLength - minIndicatorLength) * (currentPower / 100);
                
                // Use the RAW physics angle for the indicator direction
                const angle = body.angle;
                // Increase startOffset to create a gap between ship and line start
                const startOffset = settings.SHIP_RADIUS * 1.;
                const centerOffsetX = Math.cos(angle) * startOffset;
                const centerOffsetY = Math.sin(angle) * startOffset;
                const startX = body.position.x + centerOffsetX;
                const startY = body.position.y + centerOffsetY;
                const endX = startX + Math.cos(angle) * aimLength; 
                const endY = startY + Math.sin(angle) * aimLength;
                ctx.beginPath();
                ctx.moveTo(startX, startY);
                ctx.lineTo(endX, endY);
                ctx.strokeStyle = 'rgba(251, 126, 17, 0.86)';
                ctx.lineWidth = 2 / viewport.scale;
                // Invert dash pattern (gap longer than dash) and scale
                ctx.setLineDash([8 / viewport.scale, 3 / viewport.scale]);
                ctx.stroke();
                // Reset line dash for other drawing operations
                ctx.setLineDash([]);
            } else if (body.label.startsWith('projectile-')) {
                drawProjectile(ctx, body as Matter.Body & ProjectileBody, settings);
            }
        });

        // Draw Historical Traces (Corrected iteration)
        const currentTraces = latestTracesRef.current;
        currentTraces[0].forEach((trace: Matter.Vector[]) => drawHistoricalTrace(ctx, trace)); // Player 0 traces
        currentTraces[1].forEach((trace: Matter.Vector[]) => drawHistoricalTrace(ctx, trace)); // Player 1 traces

        ctx.restore(); 
        animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [viewport, physicsHandles, backgroundImg, blueShipImg, redShipImg, settings, aimStates, planetImages, slingerImage]); 

  // Log relevant settings for debugging
  // console.log('[GameRenderer] Settings:', {
  //     SHIP_RADIUS: settings.SHIP_RADIUS,
  //     STANDARD_PROJECTILE_RADIUS: settings.STANDARD_PROJECTILE_RADIUS,
  //     splitter_FRAGMENT_RADIUS: settings.splitter_FRAGMENT_RADIUS,
  //     // Add other settings as needed for debugging
  // });

  return (
      <canvas 
          ref={canvasRef} 
          className="w-full h-full block bg-black"
      />
  );
};

export default GameRenderer;