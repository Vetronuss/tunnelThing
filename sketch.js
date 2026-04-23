// --- SHADERS ---

// Vertex shader: Maps perfectly to the exact size of the screen
const vertShader = `
precision highp float;
attribute vec3 aPosition;

varying vec2 vTexCoord;

void main() {
    vTexCoord = aPosition.xy * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 1.0);
}
`;

// Fragment shader: Infinite procedural 3D noise tunnel
const fragShader = `
precision highp float;

varying vec2 vTexCoord;

uniform vec2 u_resolution;
uniform float u_time;

const float TUNNEL_SIZE  = 0.5; 
const float TUNNEL_SPEED = -3.9; 

// --- PROCEDURAL 3D NOISE FUNCTIONS ---
// Generates random hash values
vec3 hash(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
             dot(p, vec3(269.5, 183.3, 246.1)),
             dot(p, vec3(113.5, 271.9, 124.6)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

// 3D Perlin Noise
float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);

    return mix(mix(mix(dot(hash(i + vec3(0.0,0.0,0.0)), f - vec3(0.0,0.0,0.0)), 
                       dot(hash(i + vec3(1.0,0.0,0.0)), f - vec3(1.0,0.0,0.0)), u.x),
                   mix(dot(hash(i + vec3(0.0,1.0,0.0)), f - vec3(0.0,1.0,0.0)), 
                       dot(hash(i + vec3(1.0,1.0,0.0)), f - vec3(1.0,1.0,0.0)), u.x), u.y),
               mix(mix(dot(hash(i + vec3(0.0,0.0,1.0)), f - vec3(0.0,0.0,1.0)), 
                       dot(hash(i + vec3(1.0,0.0,1.0)), f - vec3(1.0,0.0,1.0)), u.x),
                   mix(dot(hash(i + vec3(0.0,1.0,1.0)), f - vec3(0.0,1.0,1.0)), 
                       dot(hash(i + vec3(1.0,1.0,1.0)), f - vec3(1.0,1.0,1.0)), u.x), u.y), u.z);
}

// Fractal Brownian Motion (Layers of noise for cloud detail)
float fbm(vec3 p) {
    float f = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
        f += amp * noise(p);
        p *= 2.0;
        amp *= 0.5;
    }
    return f;
}

void main() {
    // Center coordinates and fix aspect ratio
    vec2 p = -1.0 + 2.0 * vTexCoord;
    p.x *= u_resolution.x / u_resolution.y;

    float a = atan(p.y, p.x);
    float r = length(p);

    // --- INFINITE CYLINDER MAPPING ---
    // Instead of a 2D texture, we map the space into a 3D cylinder.
    // X and Y bend into a circle (seamless), Z shoots down the depth.
    vec3 pos = vec3(
        cos(a) * 1.5, // 1.5 adjusts how tight the clouds wrap around
        sin(a) * 1.5, 
        (TUNNEL_SIZE / r) - u_time * TUNNEL_SPEED // Depth mapping
    );

    // Generate the noise value (returns approx -1.0 to 1.0)
    float n = fbm(pos);
    
    // Map noise to 0.0 -> 1.0 range and add contrast
    n = n * 0.5 + 0.5;
    n = pow(n, 1.2); 

    // --- COLOR PALETTE ---
    vec3 deepBlue = vec3(0.0, 0.05, 0.4);
    vec3 brightBlue = vec3(0.0, 0.4, 1.0);
    vec3 cyan = vec3(0.7, 0.9, 1.0);

    vec3 color = vec3(0.0);
    
    // Smoothly mix the blue palette based on cloud density
    if (n < 0.5) {
        color = mix(deepBlue, brightBlue, n * 2.0);
    } else {
        color = mix(brightBlue, cyan, (n - 0.5) * 2.0);
    }

    // --- GLOWING CENTER ---
    // Exponential spike of light at the dead center
    float centerGlow = 0.06 / (r + 0.01); 
    color += vec3(centerGlow);

    // Vignette to darken outer edges slightly and focus the eye
    color *= smoothstep(2.0, 0.15, r);

    gl_FragColor = vec4(color, 1.0);
}
`;


// --- P5.JS SETUP ---

let tunnelShader;

function setup() {
  // Strip default HTML margins/scrollbars
  document.body.style.margin = '0';
  document.body.style.padding = '0';
  document.body.style.overflow = 'hidden';
  
  let canvas = createCanvas(windowWidth, windowHeight, WEBGL);
  canvas.style('display', 'block'); 
  
  tunnelShader = createShader(vertShader, fragShader);
  noStroke();
}

function draw() {
  shader(tunnelShader);
  
  // Pass dynamic values to the shader
  tunnelShader.setUniform('u_resolution', [width, height]);
  tunnelShader.setUniform('u_time', millis() / 1000.0);
  
  // Draw full screen quad
  quad(-1, -1, 1, -1, 1, 1, -1, 1);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}