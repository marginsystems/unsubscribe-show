import * as T from "three";
// With a pixel budget the lens turns light: packed 32-bit colour, no depth
// texture, a mirror at half the width and height and a mirror camera that cuts
// at the floor by itself, so no material needs a second, clipped shader.
export function optics(canvas, scene, camera, { height = 0, pixels = 0 } = {}) {
  const light = pixels > 0;
  const renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: "high-performance",
    alpha: false,
    depth: !light,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  const gl = renderer.getContext();
  const supports4x = [gl.RGBA16F, gl.DEPTH_COMPONENT24].every((format) =>
    gl
      .getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)
      .includes(4),
  );
  const samples = supports4x ? 4 : 0;
  const scale = supports4x || light ? 1 : 2;
  const packed =
    light &&
    gl.getExtension("EXT_color_buffer_float") !== null &&
    gl
      .getInternalformatParameter(
        gl.RENDERBUFFER,
        gl.R11F_G11F_B10F,
        gl.SAMPLES,
      )
      .includes(4);
  const colour = packed
    ? { type: T.UnsignedInt101111Type, format: T.RGBFormat }
    : { type: T.HalfFloatType };
  // Sixteen-bit colour takes twice the room, so it gets fewer pixels.
  let budget = packed ? pixels : pixels * 0.6;
  const mirror = new T.PerspectiveCamera(),
    reflection = new T.WebGLRenderTarget(1, 1, {
      samples,
      ...colour,
    });

  reflection.resolveDepthBuffer = false;
  const target = new T.WebGLRenderTarget(1, 1, {
    samples,
    ...colour,
    depthTexture: light ? null : new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  if (light) target.resolveDepthBuffer = false;
  const post = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    clipPlanes: { value: new T.Vector2() },
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    speed: { value: 0 },
    focus: { value: 0.27 },
    opening: { value: 1 },
  };
  const grade = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 vUv;
 uniform sampler2D frame${light ? "" : ",depth"};
 uniform vec2 pixel,clipPlanes;
 uniform float speed,focus,opening;
 vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 vec2 p=vUv-.5;
 float r=dot(p,p);
 vec2 q=.5+p*(.962+.076*r);
 ${
   light
     ? "float farBlur=0.,nearBlur=0.;"
     : `float z=texture2D(depth,q).x;
 float d=clipPlanes.x*clipPlanes.y/mix(clipPlanes.y,clipPlanes.x,z);
 float farBlur=smoothstep(focus*1.6,focus*6.,d);
 float nearBlur=1.-smoothstep(focus*.26,focus*.74,d);`
 }
 float blur=(farBlur*(.72+opening*1.52)+nearBlur*2.5+smoothstep(.16,.47,r)*1.85)*pixel.y*1080.;
 vec3 c=texture2D(frame,q).rgb*2.;
 if(blur>.18||speed>.1){
 for(int i=0;i<10;i++){
 float f=float(i)+.5;
 vec2 off=vec2(cos(f*2.4),sin(f*2.4))*(sqrt(.1*f)*blur/1080.);
 c+=texture2D(frame,q+off+p*r*speed*(f-5.)*.012).rgb;
 }
 c/=12.;
 }else c*=.5;
 c=film(c*vec3(.97,.97,1.01));
 c=mix(vec3(dot(c,vec3(.213,.715,.072))),c,1.08);
 c*=1.-.47*smoothstep(.055,.55,r);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 ${light ? "gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;" : ""}
 }`,
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), grade));
  function resize(
    width = canvas.clientWidth,
    height = canvas.clientHeight,
    dpr = devicePixelRatio,
  ) {
    if (light) dpr = Math.min(dpr, Math.sqrt(budget / (width * height || 1)));
    const w = Math.max(1, Math.round(width * dpr)),
      h = Math.max(1, Math.round(height * dpr));
    renderer.setSize(w, h, false);
    target.setSize(w * scale, h * scale);
    if (light) reflection.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    else reflection.setSize(w * scale, h * scale);
    uniforms.pixel.value.set(1 / w, 1 / h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  // Fewer pixels for a device that cannot keep up.
  function lighter() {
    if (!light || budget < pixels * 0.45) return;
    budget *= 0.75;
    resize();
  }
  // Draw a corner only: enough to build every pipeline and upload every picture.
  function peep(on) {
    for (const t of [target, reflection]) {
      t.scissorTest = on;
      t.scissor.set(0, 0, on ? 16 : t.width, on ? 16 : t.height);
    }
    renderer.setScissor(0, 0, 16, 16);
    renderer.setScissorTest(on);
  }
  const dir = new T.Vector3();
  const floor = new T.Plane(),
    cut = new T.Vector4(),
    corner = new T.Vector4();
  // Tilt the near plane of the mirror camera onto the floor (Lengyel, 2005).
  function cutAtFloor() {
    mirror.updateMatrixWorld(true);
    floor.normal.set(0, 1, 0);
    floor.constant = -height;
    floor.applyMatrix4(mirror.matrixWorldInverse);
    const { x, y, z } = floor.normal,
      p = mirror.projectionMatrix.elements;
    cut.set(x, y, z, floor.constant);
    corner.set(
      (Math.sign(x) + p[8]) / p[0],
      (Math.sign(y) + p[9]) / p[5],
      -1,
      (1 + p[10]) / p[14],
    );
    cut.multiplyScalar(2 / cut.dot(corner));
    p[2] = cut.x;
    p[6] = cut.y;
    p[10] = cut.z + 1;
    p[14] = cut.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  }
  function draw(ground, focus = 0.27, opening = 0, speed = 0) {
    uniforms.clipPlanes.value.set(camera.near, camera.far);
    uniforms.focus.value = focus;
    uniforms.opening.value = opening;
    uniforms.speed.value = speed;
    camera.updateProjectionMatrix();
    camera.updateWorldMatrix(true, false);
    mirror.copy(camera, false);
    camera.getWorldPosition(mirror.position);
    mirror.position.y = 2 * height - mirror.position.y;
    camera.getWorldDirection(dir);
    dir.y *= -1;
    mirror.up.setFromMatrixColumn(camera.matrixWorld, 1);
    mirror.up.x *= -1;
    mirror.up.z *= -1;
    mirror.lookAt(dir.add(mirror.position));
    if (light) {
      // Layer 1 holds what is too fine to show in the marble.
      mirror.layers.set(0);
      cutAtFloor();
    }
    const visible = ground.visible,
      previous = renderer.getRenderTarget();
    const clips = renderer.clippingPlanes;
    try {
      ground.visible = false;
      if (!light)
        renderer.clippingPlanes = [
          ...clips,
          new T.Plane(new T.Vector3(0, 1, 0), -height),
        ];
      renderer.setRenderTarget(reflection);
      renderer.render(scene, mirror);
      ground.visible = visible;
      renderer.clippingPlanes = clips;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(post, screen);
    } finally {
      ground.visible = visible;
      renderer.clippingPlanes = clips;
      renderer.setRenderTarget(previous);
    }
  }
  function dispose() {
    target.dispose();
    reflection.dispose();
    post.children[0].geometry.dispose();
    grade.dispose();
    renderer.dispose();
  }
  return { renderer, draw, reflection, target, resize, lighter, peep, dispose };
}
