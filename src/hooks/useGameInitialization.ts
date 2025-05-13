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

// --- Exportable Generation Function (Now accepts settings) ---
export const generateInitialPositions = (settings: GameSettingsProfile): InitialGamePositions => {
    console.log("[generateInitialPositions] Generating new level layout with provided settings...");

    // Destructure all required settings for use in this hook
    const {
        VIRTUAL_WIDTH, VIRTUAL_HEIGHT, SHIP_RADIUS, NUM_PLANETS,
        PLANET_MIN_RADIUS, PLANET_MAX_RADIUS,
        MIN_SHIP_SEPARATION_FACTOR, MIN_PLANET_SHIP_DISTANCE, MIN_PLANET_PLANET_DISTANCE,
        SHIP_ZONE_WIDTH_FACTOR, PLANET_SPAWN_AREA_FACTOR,
        NUM_SLINGGERS,
        SLINGGER_MAX_RADIUS,
        SLINGGER_PLACEMENT_OFFSET,
        GAME_VIEW_WIDTH_FACTOR, GAME_VIEW_HEIGHT_FACTOR
    } = settings;

    // --- isOverlapping Helper Function (defined inside generateInitialPositions to have access to settings) ---
    const isOverlapping = (
        candidatePosition: { x: number; y: number },
        candidateRadius: number,
        currentShips: Array<{ x: number; y: number }>,
        currentPlanets: Matter.Body[],
    ): boolean => {
        // Check collision with ships
        for (const ship of currentShips) {
            if (calculateDistance(candidatePosition, ship) < candidateRadius + SHIP_RADIUS + MIN_PLANET_SHIP_DISTANCE) {
                return true;
            }
        }
        // Check collision with other planets
        for (const existingPlanet of currentPlanets) {
            const existingRadius = existingPlanet.plugin?.Zapslingers?.radius || PLANET_MIN_RADIUS;
            if (calculateDistance(candidatePosition, existingPlanet.position) < candidateRadius + existingRadius + MIN_PLANET_PLANET_DISTANCE) {
                return true;
            }
        }
        return false;
    };

    // --- Helper: Check Y-axis conflict for Slinger ---
    const isSlingerYAxisConflict = (
        slingerY: number,
        s1Pos: { y: number },
        s2Pos: { y: number },
        yTolerance: number
    ): boolean => {
        if (Math.abs(slingerY - s1Pos.y) < yTolerance || Math.abs(slingerY - s2Pos.y) < yTolerance) {
            return true;
        }
        return false;
    };

    // --- Helper: Check distance conflict for Slinger ---
    const isSlingerTooCloseToShips = (
        slingerPos: { x: number; y: number },
        s1Pos: { x: number; y: number },
        s2Pos: { x: number; y: number },
        minDist: number
    ): boolean => {
        if (calculateDistance(slingerPos, s1Pos) < minDist || calculateDistance(slingerPos, s2Pos) < minDist) {
            return true;
        }
        return false;
    };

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
        const x1 = Math.random() * (ship1MaxX - ship1MinX) + ship1MinX;
        const y1 = Math.random() * (shipMaxY - shipMinY) + shipMinY;
        ship1Pos = { x: x1, y: y1 };

        // Random X and Y for Ship 2
        const x2 = Math.random() * (ship2MaxX - ship2MinX) + ship2MinX;
        const y2 = Math.random() * (shipMaxY - shipMinY) + shipMinY;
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
    const planetSpawnMinY = initialViewMinY + (initialViewHeight - planetSpawnAreaHeight) / 2;
    const planetSpawnMaxY = planetSpawnMinY + planetSpawnAreaHeight;

    // --- Generate Planets (Normal + Orange) ---
    const planets: Matter.Body[] = [];
    let attemptsPlanets = 0;
    const maxAttemptsPlanets = 750;
    let normalPlanetsPlaced = 0;
    let orangePlanetsPlaced = 0;
    const totalPlanetsToPlace = NUM_PLANETS + NUM_SLINGGERS;

    let firstSlingerInitialCorner: number = -1; // To store the corner of the first Slinger

    while (planets.length < totalPlanetsToPlace && attemptsPlanets < maxAttemptsPlanets) {
        attemptsPlanets++;
        
        // Determine the INTENDED type for THIS iteration
        const isOrangeCandidateThisIteration = orangePlanetsPlaced < NUM_SLINGGERS;
        const isNormalCandidateThisIteration = normalPlanetsPlaced < NUM_PLANETS;
        // Decide if this iteration will ATTEMPT to place an orange planet
        const attemptToPlaceOrangeThisIteration = isOrangeCandidateThisIteration && (!isNormalCandidateThisIteration || Math.random() < 0.5);
        
        const radius = attemptToPlaceOrangeThisIteration ? 
                       (Math.random() * (SLINGGER_MAX_RADIUS - PLANET_MIN_RADIUS) + PLANET_MIN_RADIUS) :
                       (Math.random() * (PLANET_MAX_RADIUS - PLANET_MIN_RADIUS) + PLANET_MIN_RADIUS);
        
        let x: number = 0; 
        let y: number = 0; 
        let placedSuccessfully = false;
        let isActuallyPlacedAsOrange = false; // Tracks if the placed planet is truly an orange Slinger
        
        if (attemptToPlaceOrangeThisIteration) {
            // --- Attempt to place a SLINGER planet in an outer corner ---
            let orangeAttempts = 0;
            
            const gameViewWidth = VIRTUAL_WIDTH * GAME_VIEW_WIDTH_FACTOR;
            const gameViewHeight = VIRTUAL_HEIGHT * GAME_VIEW_HEIGHT_FACTOR;
            const gameViewMinX = (VIRTUAL_WIDTH - gameViewWidth) / 2;
            const gameViewMaxX = gameViewMinX + gameViewWidth;
            const gameViewMinY = (VIRTUAL_HEIGHT - gameViewHeight) / 2;
            const gameViewMaxY = gameViewMinY + gameViewHeight;
            const extraPadding = Math.max(gameViewWidth, gameViewHeight) * 0.05; // 5% of the larger dimension

            // Correctly populate usedCorners based on already placed SLINGER planets
            const usedCorners = new Set<number>();
            planets.forEach(planet => {
                if (planet.label === 'slinger-planet') { // Ensure correct label 'slinger-planet'
                    const pos = planet.position;
                    if (pos.x < gameViewMinX && pos.y < gameViewMinY) usedCorners.add(0); // Top-left
                    else if (pos.x > gameViewMaxX && pos.y < gameViewMinY) usedCorners.add(1); // Top-right
                    else if (pos.x < gameViewMinX && pos.y > gameViewMaxY) usedCorners.add(2); // Bottom-left
                    else if (pos.x > gameViewMaxX && pos.y > gameViewMaxY) usedCorners.add(3); // Bottom-right
                }
            });

            // Restore correct chosenCorner logic
            let chosenCorner: number;
            if (orangePlanetsPlaced === 0) { // This is the first SLINGER to be successfully placed in this generation run
                const availableCorners = [0, 1, 2, 3].filter(c => !usedCorners.has(c));
                if (availableCorners.length === 0) { // Should not happen if NUM_SLINGERS <= 4 and logic is correct
                    console.warn("[SlingerPlacement] No available corners for the first Slinger!");
                    // Fallback to any corner if all somehow marked used - this is defensive.
                    chosenCorner = Math.floor(Math.random() * 4);
                } else {
                    chosenCorner = availableCorners[Math.floor(Math.random() * availableCorners.length)];
                }
            } else { // This is for subsequent SLINGERs (e.g., the second if NUM_SLINGERS=2)
                if (usedCorners.size > 0) {
                    const firstSlingerCorner = Array.from(usedCorners)[0]; // Assumes previous Slinger was placed
                    chosenCorner = 3 - firstSlingerCorner; // Diagonal opposite
                    if (usedCorners.has(chosenCorner)) { // If diagonal is somehow already taken
                        console.warn("[SlingerPlacement] Diagonal corner for Slinger already used. Finding alternative.");
                        const availableCorners = [0, 1, 2, 3].filter(c => !usedCorners.has(c));
                        if (availableCorners.length > 0) {
                            chosenCorner = availableCorners[Math.floor(Math.random() * availableCorners.length)];
                        } else {
                            console.error("[SlingerPlacement] No available corners left for Slinger placement!");
                            continue; // Skip this Slinger if no corners left
                        }
                    }
                } else {
                    console.warn("[SlingerPlacement] Subsequent Slinger, but no used corners. Picking random available.");
                    const availableCorners = [0, 1, 2, 3].filter(c => !usedCorners.has(c));
                    if (availableCorners.length === 0) { 
                        console.error("[SlingerPlacement] No available corners for subsequent Slinger!");
                        continue; 
                    } // Skip if no corners
                    chosenCorner = availableCorners[Math.floor(Math.random() * availableCorners.length)];
                }
            }

            do { // Slinger attempt loop
                let candidateX = 0, candidateY = 0, validSpawnZone = true, failureReason = "";
                let min_cx=0, max_cx=0, min_cy=0, max_cy=0;
                // ... (switch(chosenCorner) to set min_cx, max_cx, min_cy, max_cy - THIS IS THE CORE LOGIC FOR OUTER PLACEMENT) ...
                // For example, case 0:
                // min_cx = radius + SLINGGER_BORDER_PADDING; max_cx = gameViewMinX - extraPadding - radius;
                // min_cy = radius + SLINGGER_BORDER_PADDING; max_cy = gameViewMinY - extraPadding - radius;
                // (This logic for all 4 corners needs to be preserved EXACTLY from the original file)
                 switch(chosenCorner) {
                    case 0: min_cx = radius + SLINGGER_BORDER_PADDING; max_cx = gameViewMinX - extraPadding - radius; min_cy = radius + SLINGGER_BORDER_PADDING; max_cy = gameViewMinY - extraPadding - radius; break;
                    case 1: min_cx = gameViewMaxX + extraPadding + radius; max_cx = VIRTUAL_WIDTH - (radius + SLINGGER_BORDER_PADDING); min_cy = radius + SLINGGER_BORDER_PADDING; max_cy = gameViewMinY - extraPadding - radius; break;
                    case 2: min_cx = radius + SLINGGER_BORDER_PADDING; max_cx = gameViewMinX - extraPadding - radius; min_cy = gameViewMaxY + extraPadding + radius; max_cy = VIRTUAL_HEIGHT - (radius + SLINGGER_BORDER_PADDING); break;
                    case 3: min_cx = gameViewMaxX + extraPadding + radius; max_cx = VIRTUAL_WIDTH - (radius + SLINGGER_BORDER_PADDING); min_cy = gameViewMaxY + extraPadding + radius; max_cy = VIRTUAL_HEIGHT - (radius + SLINGGER_BORDER_PADDING); break;
                    default: validSpawnZone = false; failureReason = "invalid_chosen_corner"; break;
                }


                if (!validSpawnZone || max_cx < min_cx || max_cy < min_cy) {
                    orangeAttempts++; if (!failureReason) failureReason = "invalid_spawn_zone_dimensions";
                    // console.log(`[SlingerDebug] Attempt ${orangeAttempts}: Corner ${chosenCorner}, Radius ${radius.toFixed(0)}, Reason: ${failureReason}. MinCX ${min_cx?.toFixed(0)}, MaxCX ${max_cx?.toFixed(0)}, MinCY ${min_cy?.toFixed(0)}, MaxCY ${max_cy?.toFixed(0)}`);
                    continue;
                }
                candidateX = Math.random() * (max_cx - min_cx) + min_cx;
                candidateY = Math.random() * (max_cy - min_cy) + min_cy;
                const candidatePos = { x: candidateX, y: candidateY }; let collision = false;
                // ... (collision checks with ships and other planets) ...
                 const Y_AXIS_TOLERANCE = SHIP_RADIUS;
                if (Math.abs(candidateY - ships[0].y) < Y_AXIS_TOLERANCE || Math.abs(candidateY - ships[1].y) < Y_AXIS_TOLERANCE) { collision = true; failureReason = "y_axis_ship_conflict"; }
                if (!collision) for (const ship of ships) { if (calculateDistance(candidatePos, ship) < radius + SHIP_RADIUS + MIN_PLANET_SHIP_DISTANCE) { collision = true; failureReason = "ship_distance_conflict"; break; } }
                if (!collision) for (const existingPlanet of planets) { const existingRadius = existingPlanet.plugin?.Zapslingers?.radius || PLANET_MIN_RADIUS; if (calculateDistance(candidatePos, existingPlanet.position) < radius + existingRadius + MIN_PLANET_PLANET_DISTANCE) { collision = true; failureReason = "planet_distance_conflict"; break; } }


                if (collision) { orangeAttempts++; /* console.log SlingerDebug */ continue; }
                
                x = candidateX; y = candidateY;
                isActuallyPlacedAsOrange = true; // Successfully placed as Slinger
                placedSuccessfully = true;     // General success flag
                break; 
            } while (orangeAttempts < 50);
            // --- END OF EXISTING SLINGER PLACEMENT LOGIC ---

            if (!placedSuccessfully) {
                console.log(`[SlingerPlacement] Failed to place designated SLINGER ${orangePlanetsPlaced + 1} in outer zones after 50 attempts. It will NOT be placed as a normal planet.`);
                // This Slinger could not be placed in its designated area.
                // We 'continue' to the next iteration of the main 'while' loop,
                // effectively skipping the placement of THIS Slinger.
                // NUM_SLINGGERS will still expect this Slinger, so totalPlanetsToPlace might not be met
                // if too many Slingers fail. This might be acceptable or require further logic.
                continue; 
            }
        } else if (isNormalCandidateThisIteration) {
            // --- Attempt to place a NORMAL planet in the central spawn area ---
            let normalAttempts = 0;
            do {
                const candidateX = Math.random() * (planetSpawnMaxX - planetSpawnMinX) + planetSpawnMinX;
                const candidateY = Math.random() * (planetSpawnMaxY - planetSpawnMinY) + planetSpawnMinY;
                const candidatePos = { x: candidateX, y: candidateY };
                let collision = false;
                // ... (collision checks for normal planets) ...
                 for (const ship of ships) { if (calculateDistance(candidatePos, ship) < radius + SHIP_RADIUS + MIN_PLANET_SHIP_DISTANCE) { collision = true; break; } }
                if (collision) { normalAttempts++; continue; }
                for (const existingPlanet of planets) { const existingRadius = existingPlanet.plugin?.Zapslingers?.radius || PLANET_MIN_RADIUS; if (calculateDistance(candidatePos, existingPlanet.position) < radius + existingRadius + MIN_PLANET_PLANET_DISTANCE) { collision = true; break; } }


                if (collision) { normalAttempts++; continue; }

                x = candidateX; y = candidateY;
                isActuallyPlacedAsOrange = false; // Explicitly not a Slinger
                placedSuccessfully = true;
                break;
            } while (normalAttempts < 50);
        }

        // If no spot found in this iteration (either Slinger failed and we continued, or normal failed)
        if (!placedSuccessfully) {
            // This console log might be redundant if Slinger failure already logged and continued.
            // console.log(`[PlanetPlacement] Failed to place any planet in attempt ${attemptsPlanets}.`);
            continue;
        }

        // Create planet body
        let planetBody: Matter.Body;
        if (isActuallyPlacedAsOrange) { // This flag is true only if Slinger placement was successful
            planetBody = Bodies.circle(x, y, radius, {
                isStatic: true,
                label: 'slinger-planet', // Correct label for actual SLINGERS
                friction: 0.5,
                restitution: 0.5,
                plugin: { Zapslingers: { radius: radius } }
            });
            orangePlanetsPlaced++;
            console.log(`Placed SLINGER Planet ${orangePlanetsPlaced}/${NUM_SLINGGERS} at (${x.toFixed(0)}, ${y.toFixed(0)})`);
        } else { // Placed as a normal planet
            const grayValue = Math.floor(Math.random() * (160 - 80 + 1)) + 80;
            const grayHex = grayValue.toString(16).padStart(2, '0');
            const grayColor = `#${grayHex}${grayHex}${grayHex}`;
            planetBody = Bodies.circle(x, y, radius, {
                isStatic: true,
                label: 'planet', // Correct label for normal planets
                friction: 0.5,
                restitution: 0.5,
                render: { fillStyle: grayColor },
                plugin: { Zapslingers: { radius: radius } }
            });
            normalPlanetsPlaced++;
             // console.log(`Placed NORMAL Planet ${normalPlanetsPlaced}/${NUM_PLANETS} at (${x.toFixed(0)}, ${y.toFixed(0)})`);
        }
        planets.push(planetBody);
    }

    if (planets.length < totalPlanetsToPlace) {
        console.warn(`[generateInitialPositions] Could only place ${planets.length}/${totalPlanetsToPlace} total planets after ${maxAttemptsPlanets} attempts.`);
    }

    console.log("[generateInitialPositions] Level generation complete.");
    return { ships, planets };
};

// --- The Hook (Now returns level data and a regeneration function) ---
export const useGameInitialization = (settings: GameSettingsProfile): UseGameInitializationReturn => {
    const [levelData, setLevelData] = useState<InitialGamePositions | null>(null);
    const settingsRef = useRef(settings);

    // Update settings ref when settings change
    useEffect(() => {
        settingsRef.current = settings;
    }, [settings]);

    const regenerateLevel = useCallback(() => {
        if (!settingsRef.current) {
            console.error("[useGameInitialization] Settings are required for level generation");
            return;
        }
        const newLevelData = generateInitialPositions(settingsRef.current);
        setLevelData(newLevelData);
    }, []);

    // Initial level generation
    useEffect(() => {
        if (!settingsRef.current) {
            console.error("[useGameInitialization] Settings are required for initial level generation");
            return;
        }
        regenerateLevel();
    }, [regenerateLevel]);

    return {
        levelData,
        regenerateLevel,
    };
}; 