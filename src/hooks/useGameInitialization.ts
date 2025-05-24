import { useState, useEffect, useRef, useCallback } from 'react';
import Matter from 'matter-js';
import { GameSettingsProfile } from '../config/gameSettings'; // Import the settings profile type

// Destructure Matter.js modules for convenience
const { Bodies } = Matter;

// Constants removed - now passed via settings object

// --- Helper Function ---
const calculateDistance = (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

// --- Interface for the returned data ---
export interface InitialGamePositions {
  ships: [{ x: number; y: number }, { x: number; y: number }];
  planets: Matter.Body[];
}

// --- Interface for the hook's return value ---
export interface UseGameInitializationReturn {
    levelData: InitialGamePositions | null;
    regenerateLevel: () => void; // Function to trigger regeneration
}

// --- Mulberry32 PRNG ---
function mulberry32(a: number) {
    return function() {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
}

// --- Exportable Generation Function (Now accepts settings) ---
export const generateInitialPositions = (settings: GameSettingsProfile, seed: string): InitialGamePositions => {
    let seedAsNumber = 0;
    for (let i = 0; i < seed.length; i++) {
        seedAsNumber = (seedAsNumber + seed.charCodeAt(i) * (i + 1)) % 2**32;
    }
    const random = mulberry32(seedAsNumber);
    console.log(`[generateInitialPositions] Generating with settings and effective seed: "${seed}" (numeric: ${seedAsNumber})`);

    // Destructure all required settings for use in this hook
    const {
        VIRTUAL_WIDTH, VIRTUAL_HEIGHT, SHIP_RADIUS, NUM_PLANETS,
        PLANET_MIN_RADIUS, PLANET_MAX_RADIUS,
        MIN_SHIP_SEPARATION_FACTOR, MIN_PLANET_SHIP_DISTANCE, MIN_PLANET_PLANET_DISTANCE,
        SHIP_ZONE_WIDTH_FACTOR, PLANET_SPAWN_AREA_FACTOR,
        NUM_SLINGGERS,
        SLINGGER_MAX_RADIUS,
        GAME_VIEW_WIDTH_FACTOR, GAME_VIEW_HEIGHT_FACTOR,
        SLINGGER_CORNER_OFFSET_X, SLINGGER_CORNER_OFFSET_Y
    } = settings;

    // --- Calculate Initial View Bounds and Center ---
    const initialViewWidth = VIRTUAL_WIDTH * GAME_VIEW_WIDTH_FACTOR;
    const initialViewHeight = VIRTUAL_HEIGHT * GAME_VIEW_HEIGHT_FACTOR;
    const initialViewMinX = (VIRTUAL_WIDTH - initialViewWidth) / 2;
    const initialViewMaxX = initialViewMinX + initialViewWidth;
    const initialViewMinY = (VIRTUAL_HEIGHT - initialViewHeight) / 2;
    const initialViewMaxY = initialViewMinY + initialViewHeight;
    // REMOVED - Not used in edge placement
    // const viewCenterX = VIRTUAL_WIDTH / 2;
    // const viewCenterY = VIRTUAL_HEIGHT / 2;

    // --- Calculate Ship Spawn Zones ---
    const shipZoneWidth = initialViewWidth * SHIP_ZONE_WIDTH_FACTOR;
    const shipPadding = SHIP_RADIUS + 20; // Keep local or move padding to settings?
    
    // Left Zone X bounds
    const ship1MinX = initialViewMinX + shipPadding;
    const ship1MaxX = initialViewMinX + shipZoneWidth - shipPadding;
    // Right Zone X bounds
    const ship2MinX = initialViewMaxX - shipZoneWidth + shipPadding;
    const ship2MaxX = initialViewMaxX - shipPadding;

    // Y bounds for ships
    const shipMinY = initialViewMinY + shipPadding;
    const shipMaxY = initialViewMaxY - shipPadding;
    
    // --- Place ships RANDOMLY ensuring minimum separation ---
    let ship1Pos: { x: number, y: number };
    let ship2Pos: { x: number, y: number };
    const minSeparationSq = Math.pow(initialViewWidth * MIN_SHIP_SEPARATION_FACTOR, 2);
    let attemptsShips = 0;
    const maxAttemptsShips = 200; // Keep local or move to settings?

    do {
        // Random X and Y for Ship 1
        const x1 = random() * (ship1MaxX - ship1MinX) + ship1MinX;
        const y1 = random() * (shipMaxY - shipMinY) + shipMinY;
        ship1Pos = { x: x1, y: y1 };

        // Random X and Y for Ship 2
        const x2 = random() * (ship2MaxX - ship2MinX) + ship2MinX;
        const y2 = random() * (shipMaxY - shipMinY) + shipMinY;
        ship2Pos = { x: x2, y: y2 };

        attemptsShips++;

        // Check distance
        const dx = ship2Pos.x - ship1Pos.x;
        const dy = ship2Pos.y - ship1Pos.y;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minSeparationSq) {
            break;
        }

    } while (attemptsShips < maxAttemptsShips);

    if (attemptsShips >= maxAttemptsShips) {
        console.warn(`Could not place ships with minimum separation after ${maxAttemptsShips} attempts, using last attempt.`);
    }

    const ships: [{ x: number; y: number }, { x: number; y: number }] = [ ship1Pos, ship2Pos ];

    // --- Calculate Planet Spawn Area (for normal planets) ---
    const planetSpawnAreaWidth = initialViewWidth * PLANET_SPAWN_AREA_FACTOR;
    const planetSpawnAreaHeight = initialViewHeight * PLANET_SPAWN_AREA_FACTOR;
    const planetSpawnMinX = initialViewMinX + (initialViewWidth - planetSpawnAreaWidth) / 2;
    const planetSpawnMaxX = planetSpawnMinX + planetSpawnAreaWidth;
    const planetSpawnMinY = initialViewMinY + (initialViewHeight - planetSpawnAreaHeight) / 1.5;
    const planetSpawnMaxY = planetSpawnMinY + planetSpawnAreaHeight;

    // --- Generate Planets (Normal + Orange) ---
    const planets: Matter.Body[] = [];
    let attemptsPlanets = 0;
    const maxAttemptsPlanets = 750;
    let normalPlanetsPlaced = 0;
    let orangePlanetsPlaced = 0;
    const totalPlanetsToPlace = NUM_PLANETS + NUM_SLINGGERS;

    let normalPlanetImageCounter = 0; // Counter for cycling planet images

    while (planets.length < totalPlanetsToPlace && attemptsPlanets < maxAttemptsPlanets) {
        attemptsPlanets++;
        
        const isOrangeCandidate = orangePlanetsPlaced < NUM_SLINGGERS;
        const isNormalCandidate = normalPlanetsPlaced < NUM_PLANETS;
        // Prioritize slingger placement if still needed
        const attemptIsOrange = isOrangeCandidate; 
        
        const radiusForAttempt = attemptIsOrange ? 
            random() * (SLINGGER_MAX_RADIUS - Math.min(PLANET_MIN_RADIUS, SLINGGER_MAX_RADIUS)) + Math.min(PLANET_MIN_RADIUS, SLINGGER_MAX_RADIUS) :
            random() * (PLANET_MAX_RADIUS - PLANET_MIN_RADIUS) + PLANET_MIN_RADIUS;
        
        let x: number = 0; 
        let y: number = 0; 
        let placedSuccessfully = false;
        let isOrangePlanetForThisAttempt = false;
        
        if (attemptIsOrange) {
            isOrangePlanetForThisAttempt = true; // Tentatively true

            const gameViewWidth = VIRTUAL_WIDTH * GAME_VIEW_WIDTH_FACTOR;
            const gameViewHeight = VIRTUAL_HEIGHT * GAME_VIEW_HEIGHT_FACTOR;
            const gameViewMinX = (VIRTUAL_WIDTH - gameViewWidth) / 2;
            const gameViewMaxX = gameViewMinX + gameViewWidth;
            const gameViewMinY = (VIRTUAL_HEIGHT - gameViewHeight) / 2;
            const gameViewMaxY = gameViewMinY + gameViewHeight;

            // Use the new offset settings, defaulting to 0 if not provided
            const offsetX = SLINGGER_CORNER_OFFSET_X || 0;
            const offsetY = SLINGGER_CORNER_OFFSET_Y || 0;

            // Determine Slinger corner targets based on Blue Ship's Y position
            const blueShipMidPointY = shipMinY + (shipMaxY - shipMinY) / 2;
            let slinger0Target: { x: number, y: number, cornerName: string };
            let slinger1Target: { x: number, y: number, cornerName: string };

            if (ships[0].y < blueShipMidPointY) { // Blue ship in upper half
                console.log("[InitDebug] Blue ship in upper half. Slingers: BL, TR");
                slinger0Target = { 
                    x: gameViewMinX - radiusForAttempt - offsetX, // Apply offset
                    y: gameViewMaxY + radiusForAttempt + offsetY, // Apply offset
                    cornerName: "Bottom-Left"
                };
                slinger1Target = { 
                    x: gameViewMaxX + radiusForAttempt + offsetX, // Apply offset
                    y: gameViewMinY - radiusForAttempt - offsetY, // Apply offset
                    cornerName: "Top-Right"
                };
            } else { // Blue ship in lower half
                console.log("[InitDebug] Blue ship in lower half. Slingers: TL, BR");
                slinger0Target = { 
                    x: gameViewMinX - radiusForAttempt - offsetX, // Apply offset
                    y: gameViewMinY - radiusForAttempt - offsetY, // Apply offset
                    cornerName: "Top-Left"
                };
                slinger1Target = { 
                    x: gameViewMaxX + radiusForAttempt + offsetX, // Apply offset
                    y: gameViewMaxY + radiusForAttempt + offsetY, // Apply offset
                    cornerName: "Bottom-Right"
                };
            }

            let candidateX = 0;
            let candidateY = 0;
            let targetCornerName = "";
            let useCornerPlacement = false;

            if (orangePlanetsPlaced === 0 && NUM_SLINGGERS >= 1) {
                candidateX = slinger0Target.x;
                candidateY = slinger0Target.y;
                targetCornerName = slinger0Target.cornerName;
                useCornerPlacement = true;
            } else if (orangePlanetsPlaced === 1 && NUM_SLINGGERS >= 2) {
                candidateX = slinger1Target.x;
                candidateY = slinger1Target.y;
                targetCornerName = slinger1Target.cornerName;
                useCornerPlacement = true;
            }

            if (useCornerPlacement) {
                // Collision check for this candidate corner position
                let collision = false;
                console.log(`[InitDebug] Attempting Slinger ${orangePlanetsPlaced + 1} at dynamic corner (${targetCornerName}): X=${candidateX.toFixed(2)}, Y=${candidateY.toFixed(2)}, R=${radiusForAttempt.toFixed(2)}`);
                for (const p of planets) {
                    const dist = calculateDistance({ x: candidateX, y: candidateY }, p.position);
                    const requiredDist = radiusForAttempt + (p.plugin?.Zapslingers?.radius || PLANET_MIN_RADIUS) + MIN_PLANET_PLANET_DISTANCE;
                    if (dist < requiredDist) {
                        console.log(`[InitDebug] Slinger corner collision with planet ${p.id} (label: ${p.label}): dist=${dist.toFixed(2)}, required=${requiredDist.toFixed(2)}`);
                        collision = true;
                        break;
                    }
                }
                if (!collision) {
                    for (const s of ships) {
                        const dist = calculateDistance({ x: candidateX, y: candidateY }, s);
                        const requiredDist = radiusForAttempt + SHIP_RADIUS + MIN_PLANET_SHIP_DISTANCE;
                        if (dist < requiredDist) {
                            console.log(`[InitDebug] Slinger corner collision with ship: dist=${dist.toFixed(2)}, required=${requiredDist.toFixed(2)}`);
                            collision = true;
                            break;
                        }
                    }
                }
                if (!collision) {
                    x = candidateX;
                    y = candidateY;
                    placedSuccessfully = true;
                    console.log(`[InitDebug] Slinger ${orangePlanetsPlaced + 1} PLACED at corner.`);
                } else {
                    isOrangePlanetForThisAttempt = false; // Failed to place orange at corner due to collision
                    console.log(`[InitDebug] Slinger ${orangePlanetsPlaced + 1} FAILED corner placement due to collision. Will retry placement phase.`);
                                               // The loop will try again, potentially as normal or another orange attempt
                }
            } else {
                 // Not placing at a corner (e.g., NUM_SLINGGERS = 0, or >2 slingers requested and we are past the 2nd)
                 // or NUM_SLINGGERS = 1 and we already placed it.
                 // In this case, this attempt is not for a *corner* orange planet.
                 // It might become a normal planet or a randomly placed orange planet if that logic existed.
                 // For now, if it's an orange candidate but not fitting corner logic, treat as non-orange for THIS PLACEMENT pass.
                isOrangePlanetForThisAttempt = false;
                console.log(`[InitDebug] Slinger attempt ${orangePlanetsPlaced + 1} not using corner placement this pass.`);
            }
        }
        
        // If not successfully placed as an orange planet at a corner, try placing as a normal planet
        if (!placedSuccessfully && isNormalCandidate) {
            isOrangePlanetForThisAttempt = false; // Ensure it's marked as normal for the following placement logic
            let normalAttempts = 0;
            const maxNormalAttempts = 20; // Try a few times to find a spot for a normal planet
            let collision = false; // Declare collision here
            do {
                collision = false; // Reset for each attempt
                let currentSpawnMinX, currentSpawnMaxX, currentSpawnMinY, currentSpawnMaxY;

                if (normalPlanetsPlaced < 3) {
                    // First 3 normal planets use the restricted spawn area
                    currentSpawnMinX = planetSpawnMinX;
                    currentSpawnMaxX = planetSpawnMaxX;
                    currentSpawnMinY = planetSpawnMinY;
                    currentSpawnMaxY = planetSpawnMaxY;
                } else {
                    // 4th normal planet onwards can spawn anywhere in VIRTUAL_WIDTH/HEIGHT
                    currentSpawnMinX = radiusForAttempt; // Min X, accounting for radius
                    currentSpawnMaxX = VIRTUAL_WIDTH - radiusForAttempt; // Max X, accounting for radius
                    currentSpawnMinY = radiusForAttempt; // Min Y, accounting for radius
                    currentSpawnMaxY = VIRTUAL_HEIGHT - radiusForAttempt; // Max Y, accounting for radius
                }

                // Check if the spawn area is valid (e.g., planet not too large for the area)
                if (currentSpawnMinX >= currentSpawnMaxX || currentSpawnMinY >= currentSpawnMaxY) {
                    normalAttempts = maxNormalAttempts; // Force exit if no valid spawn area
                    continue;
                }

                x = random() * (currentSpawnMaxX - currentSpawnMinX) + currentSpawnMinX;
                y = random() * (currentSpawnMaxY - currentSpawnMinY) + currentSpawnMinY;
                
                for (const p of planets) {
                    const dist = calculateDistance({ x: x, y: y }, p.position);
                    if (dist < radiusForAttempt + (p.plugin?.Zapslingers?.radius || PLANET_MIN_RADIUS) + MIN_PLANET_PLANET_DISTANCE) {
                        collision = true;
                        break;
                    }
                }
                if (!collision) {
                    for (const s of ships) {
                        const dist = calculateDistance({ x: x, y: y }, s);
                        if (dist < radiusForAttempt + SHIP_RADIUS + MIN_PLANET_SHIP_DISTANCE) {
                            collision = true;
                            break;
                        }
                    }
                }
                if (!collision) {
                    placedSuccessfully = true;
                    break;
                }
                normalAttempts++;
            } while (collision && normalAttempts < maxNormalAttempts);

            if (!collision) {
                placedSuccessfully = true;
                // console.log(`[InitDebug] Normal Planet ${normalPlanetsPlaced + 1} PLACED at X=${x.toFixed(2)}, Y=${y.toFixed(2)}, R=${radiusForAttempt.toFixed(2)}`);
            } else {
                // console.log(`[InitDebug] Normal Planet ${normalPlanetsPlaced + 1} FAILED placement.`);
            }
        }

        if (placedSuccessfully) {
            const planetLabel = isOrangePlanetForThisAttempt ? 'slingger-planet' : `planet-${normalPlanetsPlaced}`;
            const planetBody = Bodies.circle(x, y, radiusForAttempt, {
                isStatic: true,
                friction: 0.5,
                restitution: 0.5,
                label: planetLabel,
                plugin: {
                    Zapslingers: {
                        radius: radiusForAttempt,
                        type: isOrangePlanetForThisAttempt ? 'slingger' : 'normal',
                        // Assign imageIndex only for normal planets
                        ...( !isOrangePlanetForThisAttempt && { imageIndex: normalPlanetImageCounter % 4 })
                    }
                }
            });

            planets.push(planetBody);

            if (isOrangePlanetForThisAttempt) {
                orangePlanetsPlaced++;
            } else {
                normalPlanetsPlaced++;
                if (!isOrangePlanetForThisAttempt) { // Only increment image counter for actual normal planets
                    normalPlanetImageCounter++;
                }
            }
        }
    } // End while loop for placing planets

    if (planets.length < totalPlanetsToPlace) {
        console.warn(`[generateInitialPositions] Could only place ${planets.length}/${totalPlanetsToPlace} total planets after ${maxAttemptsPlanets} attempts.`);
    }

    console.log("[generateInitialPositions] Level generation complete.");
    return { ships, planets };
};

// --- Exportable Hook ---
export const useGameInitialization = (settings: GameSettingsProfile, baseSeed: string, currentRound: number): UseGameInitializationReturn => {
    const [levelData, setLevelData] = useState<InitialGamePositions | null>(null);
    // Use a ref to ensure that the settings object for generateInitialPositions 
    // is stable across re-renders unless it actually changes.
    const settingsRef = useRef(settings);
    useEffect(() => {
        settingsRef.current = settings;
    }, [settings]);

    // Memoize the function to generate level data based on seed and round
    const generateForCurrentRound = useCallback(() => {
        // Create a round-specific seed by combining the baseSeed and currentRound
        const roundSpecificSeed = `${baseSeed}-round-${currentRound}`;
        console.log(`[useGameInitialization] Generating level for round ${currentRound} with seed: "${roundSpecificSeed}" (base: "${baseSeed}")`);
        return generateInitialPositions(settingsRef.current, roundSpecificSeed);
    }, [baseSeed, currentRound, settingsRef]); // settingsRef is stable, generateInitialPositions is pure

    useEffect(() => {
        console.log(`[useGameInitialization] Initializing or currentRound/baseSeed changed. Round: ${currentRound}, BaseSeed: "${baseSeed}"`);
        setLevelData(generateForCurrentRound());
    }, [baseSeed, currentRound, generateForCurrentRound]); // Dependency on the memoized generation function

    const regenerateLevel = useCallback(() => {
        console.log(`[useGameInitialization] regenerateLevel called for round ${currentRound}.`);
        // The generateForCurrentRound function will use the current value of `currentRound`
        // from its own closure when it was defined, or if currentRound is a direct dep here, it will re-create it.
        // So, when setCurrentRound updates in useGameLogic, this effect runs, re-runs generateForCurrentRound which uses new round.
        setLevelData(generateForCurrentRound()); 
    }, [currentRound, generateForCurrentRound]);

    return { levelData, regenerateLevel };
}; 