import * as THREE from 'three';

export const BUILDING_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDirWorld;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDirWorld = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const BUILDING_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDirWorld;

  uniform sampler2D uCrossInteriorTex0;
  uniform sampler2D uCrossInteriorTex1;
  uniform sampler2D uCrossInteriorTex2;
  uniform sampler2D uCrossInteriorTex3;
  uniform sampler2D uCrossInteriorTex4;
  uniform sampler2D uCrossInteriorTex5;
  uniform float uAtlasAvailability[6];
  uniform float uInteriorReady;
  uniform vec2 uWindowGrid;
  uniform float uWindowFill;
  uniform float uBuildingSeed;
  uniform vec3 uBrickColorA;
  uniform vec3 uBrickColorB;
  uniform vec3 uMortarColor;
  uniform float uBrickDensity;
  uniform float uRoomDepth;
  uniform float uCameraDistance;
  uniform float uCloseUpMaxDist;
  uniform float uCloseUpFade;
  uniform float uItem1Depth;
  uniform float uItem1PosX;
  uniform float uItem1PosY;
  uniform float uItem1Scale;
  uniform float uItem2Depth;
  uniform float uItem2PosX;
  uniform float uItem2PosY;
  uniform float uItem2Scale;
  uniform float uItem3Depth;
  uniform float uItem3PosX;
  uniform float uItem3PosY;
  uniform float uItem3Scale;
  uniform float uItem4Depth;
  uniform float uItem4PosX;
  uniform float uItem4PosY;
  uniform float uItem4Scale;
  uniform float uFresnelPower;
  uniform float uFresnelStrength;
  uniform vec3 uSkyReflectColor;
  uniform samplerCube uEnvMap;
  uniform float uEnvReady;
  uniform float uFrameThickness;
  uniform vec3 uFrameColor;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Build the same right/up/forward coordinate frame that the reference
  // Watching_windows demo uses for every facade.  The important detail is
  // that the horizontal axis is derived from the OUTWARD face normal, rather
  // than inventing one canonical axis and mirroring it later.
  //
  // For a vertical face: right = up x forward.  This gives the four building
  // sides these frames:
  //   +Z: right +X, up +Y, forward +Z
  //   -Z: right -X, up +Y, forward -Z
  //   +X: right -Z, up +Y, forward +X
  //   -X: right +Z, up +Y, forward -X
  void getBuildingFaceFrame(
    vec3 worldNormal,
    out vec3 faceRight,
    out vec3 faceUp,
    out vec3 faceFwd
  ) {
    vec3 n = normalize(worldNormal);
    if (abs(n.x) >= abs(n.z) && abs(n.x) >= abs(n.y)) {
      faceFwd = vec3(sign(n.x), 0.0, 0.0);
      faceUp = vec3(0.0, 1.0, 0.0);
    } else if (abs(n.z) >= abs(n.x) && abs(n.z) >= abs(n.y)) {
      faceFwd = vec3(0.0, 0.0, sign(n.z));
      faceUp = vec3(0.0, 1.0, 0.0);
    } else if (n.y > 0.0) {
      faceFwd = vec3(0.0, 1.0, 0.0);
      faceUp = vec3(0.0, 0.0, 1.0);
    } else {
      faceFwd = vec3(0.0, -1.0, 0.0);
      faceUp = vec3(0.0, 0.0, -1.0);
    }
    faceRight = normalize(cross(faceUp, faceFwd));
  }

  vec2 getBuildingSurfaceCoords(vec3 worldPos, vec3 worldNormal) {
    vec3 faceRight;
    vec3 faceUp;
    vec3 faceFwd;
    getBuildingFaceFrame(worldNormal, faceRight, faceUp, faceFwd);
    return vec2(dot(worldPos, faceRight), dot(worldPos, faceUp));
  }

  vec3 evalProceduralBrick(vec2 surfCoord, float seed) {
    vec2 brickUV = surfCoord * vec2(uBrickDensity * 0.5, uBrickDensity)
      + vec2(seed * 13.7, seed * 7.3);
    float row = floor(brickUV.y);
    float stagger = mod(row, 2.0) * 0.5;
    float col = floor(brickUV.x + stagger);
    vec2 cellFract = vec2(fract(brickUV.x + stagger), fract(brickUV.y));
    float brickRand = hash12(vec2(col, row) + seed * 19.1);
    float bldgTint = hash12(vec2(seed, 3.1));
    vec3 baseBrick = mix(uBrickColorA, uBrickColorB, brickRand);
    baseBrick *= mix(0.85, 1.15, bldgTint);
    baseBrick *= 0.90 + 0.20 * hash12(vec2(col * 1.7, row * 2.3));
    float mortarX = smoothstep(0.0, 0.04, cellFract.x)
      * smoothstep(0.0, 0.04, 1.0 - cellFract.x);
    float mortarY = smoothstep(0.0, 0.06, cellFract.y)
      * smoothstep(0.0, 0.06, 1.0 - cellFract.y);
    return mix(uMortarColor, baseBrick, mortarX * mortarY);
  }

  vec3 evalProceduralWindow(vec2 winLocalUV, vec2 cellId, float seed) {
    vec2 rnd = hash22(cellId + vec2(seed * 11.3, seed * 5.7));
    vec3 warmRoom = vec3(0.95, 0.78, 0.52);
    vec3 coolRoom = vec3(0.24, 0.34, 0.48);
    vec3 darkRoom = vec3(0.08, 0.10, 0.14);
    vec3 roomCol = mix(coolRoom, warmRoom, rnd.x);
    roomCol = mix(darkRoom, roomCol, smoothstep(0.15, 0.85, rnd.y));
    if (rnd.x > 0.62) {
      roomCol *= 0.85 + 0.15 * sin(winLocalUV.y * 42.0 + rnd.y * 6.28);
    }
    return roomCol * mix(0.75, 1.08, winLocalUV.y);
  }

  vec4 sampleInterior(vec2 uv, float atlasIndex) {
    if (atlasIndex < 0.5 && uAtlasAvailability[0] > 0.5) return texture2D(uCrossInteriorTex0, uv);
    if (atlasIndex < 1.5 && uAtlasAvailability[1] > 0.5) return texture2D(uCrossInteriorTex1, uv);
    if (atlasIndex < 2.5 && uAtlasAvailability[2] > 0.5) return texture2D(uCrossInteriorTex2, uv);
    if (atlasIndex < 3.5 && uAtlasAvailability[3] > 0.5) return texture2D(uCrossInteriorTex3, uv);
    if (atlasIndex < 4.5 && uAtlasAvailability[4] > 0.5) return texture2D(uCrossInteriorTex4, uv);
    if (uAtlasAvailability[5] > 0.5) return texture2D(uCrossInteriorTex5, uv);
    if (uAtlasAvailability[0] > 0.5) return texture2D(uCrossInteriorTex0, uv);
    if (uAtlasAvailability[1] > 0.5) return texture2D(uCrossInteriorTex1, uv);
    if (uAtlasAvailability[2] > 0.5) return texture2D(uCrossInteriorTex2, uv);
    if (uAtlasAvailability[3] > 0.5) return texture2D(uCrossInteriorTex3, uv);
    if (uAtlasAvailability[4] > 0.5) return texture2D(uCrossInteriorTex4, uv);
    return vec4(0.0);
  }

  vec2 mapCubeDirTo2DHorizontalCross(vec3 dir) {
    vec3 absDir = abs(dir);
    vec2 localUV = vec2(0.0);
    vec2 cellOffset = vec2(0.0);
    float r3 = 1.0 / 3.0;
    if (absDir.x >= absDir.y && absDir.x >= absDir.z) {
      if (dir.x > 0.0) {
        localUV = vec2(-dir.z, dir.y) / absDir.x;
        cellOffset = vec2(0.0, r3);
      } else {
        localUV = vec2(dir.z, dir.y) / absDir.x;
        cellOffset = vec2(2.0 * r3, r3);
      }
    } else if (absDir.y >= absDir.x && absDir.y >= absDir.z) {
      if (dir.y > 0.0) {
        localUV = vec2(dir.x, -dir.z) / absDir.y;
        cellOffset = vec2(r3, 2.0 * r3);
      } else {
        localUV = vec2(dir.x, dir.z) / absDir.y;
        cellOffset = vec2(r3, 0.0);
      }
    } else {
      localUV = vec2(dir.x, dir.y) / absDir.z;
      cellOffset = vec2(r3, r3);
    }
    localUV = clamp(localUV * 0.5 + 0.5, 0.008, 0.992);
    return localUV * r3 + cellOffset;
  }

  // Reference anti-slide projection: symmetric unit room (walls/floor/ceiling at +/-0.5),
  // back wall clamped at z=-0.5, first-hit plane intersection (no depth-stretched box)
  vec3 intersectRoomBox(vec2 entryXY, vec3 rayDir) {
    vec3 invDir = 1.0 / (rayDir + sign(rayDir) * 1e-5);
    vec3 viewSign = sign(invDir);
    vec3 tTarget = (viewSign * 0.5 - vec3(entryXY, 0.0)) * invDir;
    tTarget.z = -0.5 * invDir.z; // back wall boundary limit
    float tHit = max(min(tTarget.x, min(tTarget.y, tTarget.z)), 0.0);
    return vec3(entryXY, 0.0) + rayDir * tHit;
  }

  // Returns rgb + alpha (0 = no hit) so items can be layered by depth.
  vec4 sampleSlot(
    vec2 entryXY,
    vec3 rayDir,
    float depth,
    float posX,
    float posY,
    float scale,
    float atlasIndex,
    vec2 tileOffset
  ) {
    float safeZ = abs(rayDir.z) < 1e-4
      ? (rayDir.z >= 0.0 ? 1e-4 : -1e-4)
      : rayDir.z;
    float t = -abs(depth) / safeZ;
    if (t <= 0.0) return vec4(0.0);
    vec2 hitXY = entryXY + rayDir.xy * t;
    vec2 localItem = (hitXY - vec2(posX, posY)) / max(scale, 0.05);
    if (abs(localItem.x) > 0.5 || abs(localItem.y) > 0.5) return vec4(0.0);
    vec2 itemUV = clamp(localItem + 0.5, 0.015, 0.985);
    vec2 uv = itemUV * (1.0 / 3.0) + tileOffset;
    vec4 texCol = sampleInterior(uv, atlasIndex);
    if (texCol.a > 0.05) return vec4(texCol.rgb, 1.0);
    return vec4(0.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDirWorld);
    float camDist = length(cameraPosition - vWorldPos);
    vec2 surfCoord = getBuildingSurfaceCoords(vWorldPos, N);
    vec2 gridCoord = surfCoord * max(uWindowGrid, vec2(0.1));
    vec2 cellId = floor(gridCoord);
    vec2 cellUV = fract(gridCoord);
    float halfWin = clamp(uWindowFill * 0.5, 0.05, 0.48);
    vec2 deltaFromCenter = abs(cellUV - 0.5);
    bool inWindow = deltaFromCenter.x < halfWin && deltaFromCenter.y < halfWin;

    if (!inWindow) {
      vec3 brickCol = evalProceduralBrick(surfCoord, uBuildingSeed);
      gl_FragColor = vec4(brickCol, 1.0);
    } else {
      vec2 winLocalUV = (cellUV - (0.5 - halfWin)) / (halfWin * 2.0);
      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      // Glass: 0 reflectivity perpendicular to the facade, rising toward 1
      // at steep (grazing) angles.
      float fresnel = clamp(
        pow(1.0 - ndotv, max(uFresnelPower, 0.1)) * uFresnelStrength,
        0.0,
        1.0
      );
      float edgeDist = min(
        min(winLocalUV.x, 1.0 - winLocalUV.x),
        min(winLocalUV.y, 1.0 - winLocalUV.y)
      );
      float frameMask = uFrameThickness > 0.0
        ? 1.0 - step(uFrameThickness, edgeDist)
        : 0.0;
      float closeFactor = 1.0 - smoothstep(
        max(uCloseUpMaxDist - max(uCloseUpFade, 0.001), 0.0),
        max(uCloseUpMaxDist, 0.001),
        camDist
      );
      if (uInteriorReady < 0.5) closeFactor = 0.0;
      vec3 simpleWinCol = evalProceduralWindow(winLocalUV, cellId, uBuildingSeed);
      vec3 finalCol = simpleWinCol;

      if (closeFactor > 0.001) {
        float atlasIndex = floor(
          hash12(cellId + vec2(uBuildingSeed * 3.7, uBuildingSeed * 9.1)) * 6.0
        );
        // Use the exact face-local coordinate frame used by the
        // Watching_windows reference.  Do not mirror a canonical frame with
        // hSign: that makes the parallax ray and the window-cell orientation
        // disagree on opposite building faces.
        vec3 faceRight;
        vec3 faceUp;
        vec3 faceFwd;
        getBuildingFaceFrame(N, faceRight, faceUp, faceFwd);

        vec2 entryXY = (winLocalUV - 0.5) * uCameraDistance;
        vec3 viewLocal = vec3(
          dot(V, faceRight),
          dot(V, faceUp),
          dot(V, faceFwd)
        );
        vec3 rayDir = -viewLocal;
        rayDir.z *= max(uRoomDepth, 0.05);
        vec3 closeCol = vec3(0.0);
        float r3 = 1.0 / 3.0;

        // Sample all four corner items; the depth slider also drives layer
        // order — items are composited farthest-to-nearest so nearer items
        // stack on top of further ones.
        vec4 slots[4];
        float depths[4];
        bool used[4];
        depths[0] = uItem1Depth;
        depths[1] = uItem2Depth;
        depths[2] = uItem3Depth;
        depths[3] = uItem4Depth;
        used[0] = false;
        used[1] = false;
        used[2] = false;
        used[3] = false;
        slots[0] = sampleSlot(entryXY, rayDir, uItem1Depth, uItem1PosX, uItem1PosY, uItem1Scale, atlasIndex, vec2(0.0, 0.0));
        slots[1] = sampleSlot(entryXY, rayDir, uItem2Depth, uItem2PosX, uItem2PosY, uItem2Scale, atlasIndex, vec2(0.0, 2.0 * r3));
        slots[2] = sampleSlot(entryXY, rayDir, uItem3Depth, uItem3PosX, uItem3PosY, uItem3Scale, atlasIndex, vec2(2.0 * r3, 0.0));
        slots[3] = sampleSlot(entryXY, rayDir, uItem4Depth, uItem4PosX, uItem4PosY, uItem4Scale, atlasIndex, vec2(2.0 * r3, 2.0 * r3));

        // Room interior is the background layer.
        vec3 boxHit = intersectRoomBox(entryXY, rayDir);
        vec2 crossUV = mapCubeDirTo2DHorizontalCross(boxHit);
        closeCol = sampleInterior(crossUV, atlasIndex).rgb;

        // Composite items back-to-front (larger depth = further away = drawn first).
        for (int k = 0; k < 4; k++) {
          int best = -1;
          float bestD = -1.0;
          for (int i = 0; i < 4; i++) {
            if (!used[i] && slots[i].a > 0.5 && depths[i] > bestD) {
              bestD = depths[i];
              best = i;
            }
          }
          if (best < 0) break;
          used[best] = true;
          closeCol = mix(closeCol, slots[best].rgb, slots[best].a);
        }
        finalCol = mix(simpleWinCol, closeCol, closeFactor);
      }

      vec3 reflectDir = reflect(-V, N);
      vec3 reflectCol = uEnvReady > 0.5
        ? textureCube(uEnvMap, reflectDir).rgb
        : uSkyReflectColor;
      finalCol = mix(finalCol, reflectCol, fresnel);
      finalCol = mix(finalCol, uFrameColor, frameMask);
      float lighting = 0.78 + 0.22 * max(dot(N, normalize(vec3(0.4, 0.8, 0.5))), 0.0);
      gl_FragColor = vec4(finalCol * lighting, 1.0);
    }

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;