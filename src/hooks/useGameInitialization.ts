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
        
        // Determine if trying to place orange this attempt
        const isOrangeCandidate = orangePlanetsPlaced < NUM_SLINGGERS; // Changed from NUM_SLINGGER_PLANETS
        const isNormalCandidate = normalPlanetsPlaced < NUM_PLANETS;
        const attemptIsOrange = isOrangeCandidate && (!isNormalCandidate || Math.random() < 0.5);
        
        // Determine radius based on type
        const maxRadius = attemptIsOrange ? SLINGGER_MAX_RADIUS : PLANET_MAX_RADIUS;
        const minRadiusForAttempt = Math.min(PLANET_MIN_RADIUS, maxRadius);
        const radius = Math.random() * (maxRadius - minRadiusForAttempt) + minRadiusForAttempt;
        
        let x: number = 0; 
        let y: number = 0; 
        let placedSuccessfully = false;
        let isOrange = false; // Will be set true if orange placement succeeds
        
        // Try placing Orange (SLINGER) first if decided
        if (attemptIsOrange) {
            const gameViewWidth = VIRTUAL_WIDTH * GAME_VIEW_WIDTH_FACTOR;
            const gameViewHeight = VIRTUAL_HEIGHT * GAME_VIEW_HEIGHT_FACTOR;
            const gameViewMinX = (VIRTUAL_WIDTH - gameViewWidth) / 2;
            const gameViewMaxX = gameViewMinX + gameViewWidth;
            const gameViewMinY = (VIRTUAL_HEIGHT - gameViewHeight) / 2;
            const gameViewMaxY = gameViewMinY + gameViewHeight;

            const slingerRadius = radius; // Radius for the current Slinger candidate
            const placementOffset = slingerRadius + (SLINGGER_PLACEMENT_OFFSET || 15);
            
            let cornerToPlaceSlingerAt: number = -1;
            let fallbackToRandomDiagonal = false;

            if (NUM_SLINGGERS === 2) {
                const ship1Pos = ships[0];
                const ship2Pos = ships[1];
                const yTolerance = SHIP_RADIUS * 1.5; // Example tolerance
                const minDistFromShips = 600;

                // Determine preferred diagonal pair based on ship Y positions
                // Pair A: TL (0) & BR (3). Pair B: TR (1) & BL (2).
                const preferredCorners = (ship1Pos.y < ship2Pos.y) ? [1, 2] : [0, 3]; // TR & BL or TL & BR

                const checkPairValidity = (pair: [number, number]): boolean => {
                    const pos1 = {
                        x: pair[0] === 0 || pair[0] === 2 ? gameViewMinX - placementOffset : gameViewMaxX + placementOffset,
                        y: pair[0] === 0 || pair[0] === 1 ? gameViewMinY - placementOffset : gameViewMaxY + placementOffset
                    };
                    const pos2 = {
                        x: pair[1] === 0 || pair[1] === 2 ? gameViewMinX - placementOffset : gameViewMaxX + placementOffset,
                        y: pair[1] === 0 || pair[1] === 1 ? gameViewMinY - placementOffset : gameViewMaxY + placementOffset
                    };

                    if (isSlingerYAxisConflict(pos1.y, ship1Pos, ship2Pos, yTolerance) ||
                        isSlingerYAxisConflict(pos2.y, ship1Pos, ship2Pos, yTolerance)) {
                        console.log(`[SlingerDebug] Pair ${pair.join('&')} failed Y-axis check.`);
                        return false;
                    }
                    if (NUM_PLANETS > 2) {
                        if (isSlingerTooCloseToShips(pos1, ship1Pos, ship2Pos, minDistFromShips) ||
                            isSlingerTooCloseToShips(pos2, ship1Pos, ship2Pos, minDistFromShips)) {
                            console.log(`[SlingerDebug] Pair ${pair.join('&')} failed distance check (NUM_PLANETS > 2).`);
                            return false;
                        }
                    }
                    return true; // Pair is valid
                };

                if (checkPairValidity(preferredCorners as [number, number])) {
                    if (orangePlanetsPlaced === 0) cornerToPlaceSlingerAt = preferredCorners[0];
                    else cornerToPlaceSlingerAt = preferredCorners[1];
                } else {
                    // Preferred pair failed, try the other diagonal pair
                    const otherCorners = (preferredCorners[0] === 0) ? [1, 2] : [0, 3];
                    if (checkPairValidity(otherCorners as [number, number])) {
                        console.log('[SlingerDebug] Preferred pair failed, using other valid pair: ' + otherCorners.join('&'));
                        if (orangePlanetsPlaced === 0) cornerToPlaceSlingerAt = otherCorners[0];
                        else cornerToPlaceSlingerAt = otherCorners[1];
                    } else {
                        console.warn("[SlingerDebug] Both diagonal pairs failed constraints. Reverting to simple random diagonal placement.");
                        fallbackToRandomDiagonal = true;
                    }
                }
                
                // If a valid pair was chosen (not falling back), and it's the first slinger,
                // store its corner so the second slinger can be its diagonal partner from that *same chosen pair*.
                if (!fallbackToRandomDiagonal && orangePlanetsPlaced === 0) {
                    firstSlingerInitialCorner = cornerToPlaceSlingerAt; 
                } else if (!fallbackToRandomDiagonal && orangePlanetsPlaced === 1) {
                    // If a valid pair was chosen and this is the second slinger,
                    // cornerToPlaceSlingerAt is already correctly set to be the partner of firstSlingerInitialCorner
                    // from within the checkPairValidity logic section.
                    // No explicit action needed here to change cornerToPlaceSlingerAt further for this case.
                }

            }
            
            // Fallback or other NUM_SLINGGERS cases
            if (fallbackToRandomDiagonal || NUM_SLINGGERS !== 2) {
                 if (NUM_SLINGGERS === 2 && orangePlanetsPlaced === 0) { // First of two for fallback
                    cornerToPlaceSlingerAt = Math.floor(Math.random() * 4);
                    firstSlingerInitialCorner = cornerToPlaceSlingerAt;
                } else if (NUM_SLINGGERS === 2 && orangePlanetsPlaced === 1) { // Second of two for fallback
                    cornerToPlaceSlingerAt = 3 - firstSlingerInitialCorner;
                } else if (NUM_SLINGGERS === 4) {
                    cornerToPlaceSlingerAt = orangePlanetsPlaced;
                } else if (NUM_SLINGGERS === 1) {
                    cornerToPlaceSlingerAt = Math.floor(Math.random() * 4);
                } else {
                    cornerToPlaceSlingerAt = orangePlanetsPlaced % 4;
                    if (NUM_SLINGGERS === 3) {
                        console.warn("[SlingerDebug] NUM_SLINGGERS is 3. Placing at corners 0, 1, 2 sequentially.");
                    }
                }
            }

            // Determine target x, y based on the chosen cornerToPlaceSlingerAt
            // This switch statement MUST use the final cornerToPlaceSlingerAt
            switch (cornerToPlaceSlingerAt) {
                case 0: // Top-Left of gameView
                    x = gameViewMinX - placementOffset;
                    y = gameViewMinY - placementOffset;
                    break;
                case 1: // Top-Right of gameView
                    x = gameViewMaxX + placementOffset;
                    y = gameViewMinY - placementOffset;
                    break;
                case 2: // Bottom-Left of gameView
                    x = gameViewMinX - placementOffset;
                    y = gameViewMaxY + placementOffset;
                    break;
                case 3: // Bottom-Right of gameView
                    x = gameViewMaxX + placementOffset;
                    y = gameViewMaxY + placementOffset;
                    break;
                default: // Should ideally not happen with the logic above
                    console.error("[SlingerPlacement] Invalid corner index determined: ", cornerToPlaceSlingerAt);
                    x = VIRTUAL_WIDTH / 2; y = VIRTUAL_HEIGHT / 2; // Fallback to center
            }

            // SLINGERs "can overlap", so we skip collision checks for them.
            // Directly create and add the SLINGER planet.
            const newPlanet = Bodies.circle(x, y, radius, {
                isStatic: true,
                label: 'slingger-planet',
                friction: 0.05, // Example friction
                restitution: 0.5, // Example restitution
                plugin: {
                    Zapslingers: { radius: radius }
                }
            });
            planets.push(newPlanet);
            orangePlanetsPlaced++;
            placedSuccessfully = true;
            isOrange = true;
            console.log(`[SlingerDebug] Placed SLINGER ${orangePlanetsPlaced} at corner ${cornerToPlaceSlingerAt}, Pos: (${x.toFixed(0)}, ${y.toFixed(0)}), Radius: ${radius.toFixed(0)}`);
        }
        
        // If not an orange (SLINGER) or orange placement failed (should not happen with new logic)
        if (!isOrange) {
            // --- Placement for NORMAL planets ---
            let normalAttempts = 0;
            const maxNormalAttempts = 50; // Max attempts to find a spot for a normal planet
            let foundNormalSpot = false;

            do {
                normalAttempts++;
                x = Math.random() * (planetSpawnMaxX - planetSpawnMinX) + planetSpawnMinX;
                y = Math.random() * (planetSpawnMaxY - planetSpawnMinY) + planetSpawnMinY;

                // Use the isOverlapping function correctly
                if (!isOverlapping({ x, y }, radius, ships, planets)) {
                    const newPlanet = Bodies.circle(x, y, radius, {
                        isStatic: true,
                        label: 'planet',
                        friction: 0.05, // Example friction
                        restitution: 0.5, // Example restitution
                        plugin: {
                            Zapslingers: { radius: radius }
                        }
                    });
                    planets.push(newPlanet);
                    normalPlanetsPlaced++;
                    placedSuccessfully = true;
                    foundNormalSpot = true;
                    break; // Found a spot
                }
            } while (normalAttempts < maxNormalAttempts);
            
            if (!foundNormalSpot) {
                console.warn(`[PlanetPlacement] Could not place normal planet after ${maxNormalAttempts} attempts.`);
            }
        }

        if (!placedSuccessfully) continue;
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