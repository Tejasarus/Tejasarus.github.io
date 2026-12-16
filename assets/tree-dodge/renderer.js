'use strict';

function createTreeDodgeRenderer(canvas, onAssetsReady) {
  const gl = canvas.getContext('webgl');
  if (!gl) throw new Error('WebGL is unavailable.');

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec3 position;
    attribute vec3 normal;
    uniform vec3 offset;
    uniform vec3 scale;
    uniform vec3 camera;
    uniform vec2 tilt;
    uniform vec2 focal;
    varying mediump vec3 surfaceNormal;
    varying mediump float distanceFromCamera;
    varying mediump vec3 viewVector;

    void main() {
      vec3 point = position * scale + offset - camera;
      float height = point.y * tilt.x + point.z * tilt.y;
      float depth = point.z * tilt.x - point.y * tilt.y;
      // Perspective projection with a 0.3 near plane and 1000 far plane.
      gl_Position = vec4(point.x * focal.x, height * focal.y,
                        depth * 1.0006 - 0.60018, depth);
      surfaceNormal = normal / scale;
      distanceFromCamera = depth;
      viewVector = -point;
    }
  `));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform vec3 color;
    uniform float gloss;
    varying mediump vec3 surfaceNormal;
    varying mediump float distanceFromCamera;
    varying mediump vec3 viewVector;

    void main() {
      vec3 unitNormal = normalize(surfaceNormal);
      vec3 lightDirection = normalize(vec3(0.321, 0.766, -0.557));
      float light = max(dot(unitNormal, lightDirection), 0.0);
      vec3 halfVector = normalize(lightDirection + normalize(viewVector));
      float highlight = gloss * pow(max(dot(unitNormal, halfVector), 0.0), 22.0);
      vec3 shaded = (color * 0.94 + 0.025) * (0.56 + 0.44 * light) + vec3(highlight * 0.5);
      vec3 horizon = vec3(0.30, 0.64, 0.85);
      float haze = smoothstep(30.0, 230.0, distanceFromCamera);
      gl_FragColor = vec4(mix(shaded, horizon, haze), 1.0);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const position = gl.getAttribLocation(program, 'position');
  const normal = gl.getAttribLocation(program, 'normal');
  const uniforms = {};
  for (const name of ['offset', 'scale', 'camera', 'tilt', 'focal', 'color', 'gloss']) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  function mesh(vertices, indices) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    if (!indices) return { buffer, count: vertices.length / 6 };
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return { buffer, indexBuffer, count: indices.length };
  }

  function quad(vertices, corners, faceNormal) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const point = corners[i];
      vertices.push(...point, ...(faceNormal || point));
    }
  }

  const groundVertices = [];
  quad(groundVertices, [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], [0, 1, 0]);
  const groundMesh = mesh(groundVertices);

  const cubeVertices = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const faceNormal = [0, 0, 0];
      faceNormal[axis] = sign;
      const corners = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([u, v]) => {
        const point = [];
        point[axis] = sign / 2;
        point[(axis + 1) % 3] = u;
        point[(axis + 2) % 3] = v;
        return point;
      });
      quad(cubeVertices, corners, faceNormal);
    }
  }
  const cubeMesh = mesh(cubeVertices);

  function spherePoint(row, column) {
    const latitude = row * Math.PI / 16;
    const longitude = column * Math.PI / 12;
    return [
      Math.cos(longitude) * Math.sin(latitude) / 2,
      Math.cos(latitude) / 2,
      Math.sin(longitude) * Math.sin(latitude) / 2
    ];
  }

  const sphereVertices = [];
  for (let row = 0; row < 16; row++) {
    for (let column = 0; column < 24; column++) {
      quad(sphereVertices, [
        spherePoint(row, column), spherePoint(row + 1, column),
        spherePoint(row + 1, column + 1), spherePoint(row, column + 1)
      ]);
    }
  }
  const sphereMesh = mesh(sphereVertices);

  function draw(model, object, at = object.position) {
    gl.bindBuffer(gl.ARRAY_BUFFER, model.buffer);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
    gl.uniform3fv(uniforms.offset, at);
    gl.uniform3fv(uniforms.scale, object.scale);
    gl.uniform3fv(uniforms.color, object.color);
    gl.uniform1f(uniforms.gloss, object.gloss || 0);
    if (model.indexBuffer) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.indexBuffer);
      gl.drawElements(gl.TRIANGLES, model.count, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, model.count);
    }
  }

  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(normal);

  const scene = treeDodgeScene;
  const pitch = scene.camera.pitch * Math.PI / 180;
  const focalLength = 1 / Math.tan(scene.camera.fieldOfView * Math.PI / 360);
  gl.uniform3fv(uniforms.camera, scene.camera.position);
  gl.uniform2f(uniforms.tilt, Math.cos(pitch), Math.sin(pitch));
  gl.clearColor(0.30, 0.64, 0.85, 1);

  const originalMeshes = Object.fromEntries(Object.entries(treeDodgeMeshes).map(
    ([name, data]) => [name, mesh(data.vertices, data.indices)]
  ));

  function drawTree(type, x, z) {
    const tree = scene.trees[type];
    // The source vertices are offset from the prefab origin. Center the trunk on the collision point.
    const at = [x - 7.72 * tree.scale[0], 0, z - 7.61 * tree.scale[2]];
    draw(originalMeshes[tree.wood], { scale: tree.scale, color: scene.wood }, at);
    draw(originalMeshes[tree.leaves], { scale: tree.scale, color: scene.leaves }, at);
  }

  const skyProgram = gl.createProgram();
  gl.attachShader(skyProgram, compile(gl.VERTEX_SHADER, `
    attribute vec2 screenPoint;
    varying mediump vec2 ray;
    void main() {
      ray = screenPoint;
      gl_Position = vec4(screenPoint, 0.0, 1.0);
    }
  `));
  gl.attachShader(skyProgram, compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying mediump vec2 ray;
    uniform vec2 tilt;
    uniform vec2 focal;
    uniform samplerCube sky;
    void main() {
      vec2 point = ray / focal;
      vec3 direction = vec3(point.x, point.y * tilt.x - tilt.y, point.y * tilt.y + tilt.x);
      gl_FragColor = textureCube(sky, direction);
    }
  `));
  gl.linkProgram(skyProgram);
  if (!gl.getProgramParameter(skyProgram, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(skyProgram));
  }
  const skyPoint = gl.getAttribLocation(skyProgram, 'screenPoint');
  const skyTilt = gl.getUniformLocation(skyProgram, 'tilt');
  const skyFocal = gl.getUniformLocation(skyProgram, 'focal');
  const skyGeometry = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyGeometry);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const skyTexture = gl.createTexture();
  const faces = ['right', 'left', 'up', 'down', 'front', 'back'];
  let skyReady = false;
  Promise.all(faces.map(face => new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = reject;
    picture.src = 'assets/tree-dodge/sky-' + face + '.png';
  }))).then(pictures => {
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyTexture);
    pictures.forEach((picture, i) => {
      // Expand the smaller down face so all cubemap faces have the same dimensions.
      const faceCanvas = document.createElement('canvas');
      faceCanvas.width = faceCanvas.height = 256;
      faceCanvas.getContext('2d').drawImage(picture, 0, 0, 256, 256);
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, faceCanvas);
    });
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    skyReady = true;
    onAssetsReady();
  }).catch(error => console.error('Unable to load the original Tree Dodge skybox.', error));

  function drawSky(aspectFocal) {
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(skyProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyGeometry);
    gl.enableVertexAttribArray(skyPoint);
    gl.vertexAttribPointer(skyPoint, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(skyTilt, Math.cos(pitch), Math.sin(pitch));
    gl.uniform2f(skyFocal, aspectFocal, focalLength);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, skyTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(skyPoint);
    gl.enable(gl.DEPTH_TEST);
  }

  return (playerX, obstacles, elapsed) => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
    const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const aspectFocal = focalLength * height / width;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (skyReady) drawSky(aspectFocal);
    gl.useProgram(program);
    gl.enableVertexAttribArray(position);
    gl.enableVertexAttribArray(normal);
    gl.uniform2f(uniforms.focal, aspectFocal, focalLength);
    draw(groundMesh, scene.ground);
    for (const wall of scene.walls) draw(cubeMesh, wall);
    for (let i = 0; i < 18; i++) {
      const z = scene.player.position[2] + 8 + (i * 15 + 270 - (elapsed * 29) % 270) % 270;
      const x = 51 + (i * 7 % 11);
      drawTree('background', -x, z);
      drawTree('background', x, z + 7);
    }

    for (const obstacle of obstacles) {
      drawTree('obstacle', obstacle.x, obstacle.z);
    }

    const [, playerY, playerZ] = scene.player.position;
    const [chassisX, chassisY, chassisZ] = scene.chassis.position;
    const [gunX, gunY, gunZ] = scene.gun.position;
    draw(cubeMesh, scene.chassis, [playerX + chassisX, chassisY, chassisZ]);
    draw(sphereMesh, scene.player, [playerX, playerY, playerZ]);
    draw(cubeMesh, scene.gun, [playerX + gunX, gunY, gunZ]);
  };
}
