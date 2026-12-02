import assetsData from "@/config/assets";
import * as THREE from 'three';
import type { GameConfig } from '@/game/types.ts';
import { BUILDING_FRAGMENT_SHADER, BUILDING_VERTEX_SHADER } from '@/game/building-shaders.ts';
const INTERIOR_ATLAS_URLS = [assetsData.interior_variation_atlas, assetsData.IMAGE_IWAJ, assetsData.IMAGE_KDDZ, assetsData.IMAGE_KLDD, assetsData.IMAGE_ESVI, assetsData.IMAGE_LNYQ];
const activeMaterials = new Set<THREE.ShaderMaterial>();
const atlasAvailability = new Float32Array(INTERIOR_ATLAS_URLS.length);
let interiorAtlases: THREE.Texture[] | null = null;
let atlasLoadCount = 0;
let successfulAtlasCount = 0;
let environmentTexture: THREE.CubeTexture | null = null;
function syncAtlasState() {
  const ready = atlasLoadCount === INTERIOR_ATLAS_URLS.length && successfulAtlasCount > 0;
  for (const material of activeMaterials) {
    const available = material.uniforms.uAtlasAvailability.value as Float32Array;
    available.set(atlasAvailability);
    material.uniforms.uInteriorReady.value = ready ? 1 : 0;
  }
}
function loadInteriorAtlases() {
  if (interiorAtlases) return interiorAtlases;
  const loader = new THREE.TextureLoader();
  interiorAtlases = INTERIOR_ATLAS_URLS.map((url, index) => {
    const texture = loader.load(url, () => {
      atlasAvailability[index] = 1;
      successfulAtlasCount += 1;
      atlasLoadCount += 1;
      syncAtlasState();
    }, undefined, error => {
      console.log(`[Aippy] Interior atlas ${index + 1} failed to load:`, error);
      atlasAvailability[index] = 0;
      atlasLoadCount += 1;
      syncAtlasState();
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = 2;
    return texture;
  });
  return interiorAtlases;
}
export function setBuildingEnvironment(texture: THREE.CubeTexture | null) {
  environmentTexture = texture;
  for (const material of activeMaterials) {
    material.uniforms.uEnvMap.value = texture;
    material.uniforms.uEnvReady.value = texture ? 1 : 0;
  }
}
export function updateBuildingMaterial(material: THREE.ShaderMaterial, config: GameConfig) {
  material.uniforms.uRoomDepth.value = config.roomDepth;
  material.uniforms.uItem1Depth.value = config.corner1Depth;
  material.uniforms.uItem1PosX.value = config.corner1X;
  material.uniforms.uItem1PosY.value = config.corner1Y;
  material.uniforms.uItem1Scale.value = config.corner1Scale;
  material.uniforms.uItem2Depth.value = config.corner2Depth;
  material.uniforms.uItem2PosX.value = config.corner2X;
  material.uniforms.uItem2PosY.value = config.corner2Y;
  material.uniforms.uItem2Scale.value = config.corner2Scale;
  material.uniforms.uItem3Depth.value = config.corner3Depth;
  material.uniforms.uItem3PosX.value = config.corner3X;
  material.uniforms.uItem3PosY.value = config.corner3Y;
  material.uniforms.uItem3Scale.value = config.corner3Scale;
  material.uniforms.uItem4Depth.value = config.corner4Depth;
  material.uniforms.uItem4PosX.value = config.corner4X;
  material.uniforms.uItem4PosY.value = config.corner4Y;
  material.uniforms.uItem4Scale.value = config.corner4Scale;
}
export function createBuildingMaterial(config: GameConfig) {
  const atlases = loadInteriorAtlases();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCrossInteriorTex0: {
        value: atlases[0]
      },
      uCrossInteriorTex1: {
        value: atlases[1]
      },
      uCrossInteriorTex2: {
        value: atlases[2]
      },
      uCrossInteriorTex3: {
        value: atlases[3]
      },
      uCrossInteriorTex4: {
        value: atlases[4]
      },
      uCrossInteriorTex5: {
        value: atlases[5]
      },
      uAtlasAvailability: {
        value: new Float32Array(atlasAvailability)
      },
      uInteriorReady: {
        value: atlasLoadCount === INTERIOR_ATLAS_URLS.length && successfulAtlasCount > 0 ? 1 : 0
      },
      uWindowGrid: {
        value: new THREE.Vector2(0.34, 0.48)
      },
      uWindowFill: {
        value: 0.7
      },
      uBuildingSeed: {
        value: Math.random() * 1000
      },
      uBrickColorA: {
        value: new THREE.Color('#b66d4e')
      },
      uBrickColorB: {
        value: new THREE.Color('#925741')
      },
      uMortarColor: {
        value: new THREE.Color('#d7c9b2')
      },
      uBrickDensity: {
        value: 1.7
      },
      uRoomDepth: {
        value: config.roomDepth
      },
      uCameraDistance: {
        value: 0.72
      },
      uCloseUpMaxDist: {
        value: 12.5
      },
      uCloseUpFade: {
        value: 4.0
      },
      uItem1Depth: {
        value: config.corner1Depth
      },
      uItem1PosX: {
        value: config.corner1X
      },
      uItem1PosY: {
        value: config.corner1Y
      },
      uItem1Scale: {
        value: config.corner1Scale
      },
      uItem2Depth: {
        value: config.corner2Depth
      },
      uItem2PosX: {
        value: config.corner2X
      },
      uItem2PosY: {
        value: config.corner2Y
      },
      uItem2Scale: {
        value: config.corner2Scale
      },
      uItem3Depth: {
        value: config.corner3Depth
      },
      uItem3PosX: {
        value: config.corner3X
      },
      uItem3PosY: {
        value: config.corner3Y
      },
      uItem3Scale: {
        value: config.corner3Scale
      },
      uItem4Depth: {
        value: config.corner4Depth
      },
      uItem4PosX: {
        value: config.corner4X
      },
      uItem4PosY: {
        value: config.corner4Y
      },
      uItem4Scale: {
        value: config.corner4Scale
      },
      uFresnelPower: {
        value: 4.0
      },
      uFresnelStrength: {
        value: 0.9
      },
      uEnvMap: {
        value: environmentTexture
      },
      uEnvReady: {
        value: environmentTexture ? 1 : 0
      },
      uSkyReflectColor: {
        value: new THREE.Color('#a6ccf4')
      },
      uFrameThickness: {
        value: 0.035
      },
      uFrameColor: {
        value: new THREE.Color('#242a32')
      }
    },
    vertexShader: BUILDING_VERTEX_SHADER,
    fragmentShader: BUILDING_FRAGMENT_SHADER
  });
  activeMaterials.add(material);
  material.addEventListener('dispose', () => activeMaterials.delete(material));
  updateBuildingMaterial(material, config);
  return material;
}