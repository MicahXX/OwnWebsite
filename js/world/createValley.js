import { createCableRoute } from "./cableRoute.js?v=23";
import {
    buildHut, buildLetters, buildPylons, buildScreens, buildStations, buildSummitCross, buildVillage, paintTerrain, plantForest,
} from "./structures.js?v=23";
import { Terrain } from "./Terrain.js?v=23";
import { VoxelWorld } from "./VoxelWorld.js?v=23";

/** Generates the whole valley: terrain, buildings, forest and light. */
export function createValley() {
    const terrain = new Terrain();
    const world = new VoxelWorld();
    const route = createCableRoute(terrain);

    paintTerrain(world, terrain);
    buildLetters(world);
    const chimneys = [...buildVillage(world), buildHut(world, terrain)];
    buildStations(world, terrain);
    buildPylons(world, terrain, route.pylons);
    buildScreens(world, terrain);
    buildSummitCross(world, terrain);
    plantForest(world, terrain);

    world.snapshot();
    world.relight();
    return { world, terrain, route, chimneys };
}
