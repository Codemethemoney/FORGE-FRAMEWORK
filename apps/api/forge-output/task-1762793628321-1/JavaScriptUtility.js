/**
 * @fileoverview Advanced Particle System Animation Engine
 * A functional JavaScript utility for creating and managing particle systems with physics simulation
 */

// Type definitions for better code documentation
/**
 * @typedef {Object} Vector2D
 * @property {number} x - X coordinate
 * @property {number} y - Y coordinate
 */

/**
 * @typedef {Object} Particle
 * @property {Vector2D} position - Current position
 * @property {Vector2D} velocity - Current velocity
 * @property {Vector2D} acceleration - Current acceleration
 * @property {number} mass - Particle mass
 * @property {number} life - Remaining life (0-1)
 * @property {number} maxLife - Maximum life duration
 * @property {number} size - Particle size
 * @property {string} color - Particle color
 * @property {number} alpha - Transparency (0-1)
 */

// Core Vector2D utility functions
const Vector2D = {
  /**
   * Creates a new 2D vector
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   * @returns {Vector2D} New vector
   */
  create: (x = 0, y = 0) => ({ x, y }),

  /**
   * Adds two vectors
   * @param {Vector2D} a - First vector
   * @param {Vector2D} b - Second vector
   * @returns {Vector2D} Result vector
   */
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),

  /**
   * Subtracts vector b from vector a
   * @param {Vector2D} a - First vector
   * @param {Vector2D} b - Second vector
   * @returns {Vector2D} Result vector
   */
  subtract: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),

  /**
   * Multiplies vector by scalar
   * @param {Vector2D} v - Vector to multiply
   * @param {number} scalar - Scalar value
   * @returns {Vector2D} Result vector
   */
  multiply: (v, scalar) => ({ x: v.x * scalar, y: v.y * scalar }),

  /**
   * Calculates vector magnitude
   * @param {Vector2D} v - Input vector
   * @returns {number} Magnitude
   */
  magnitude: (v) => Math.sqrt(v.x * v.x + v.y * v.y),

  /**
   * Normalizes vector to unit length
   * @param {Vector2D} v - Input vector
   * @returns {Vector2D} Normalized vector
   */
  normalize: (v) => {
    const mag = Vector2D.magnitude(v);
    return mag === 0 ? Vector2D.create() : Vector2D.multiply(v, 1 / mag);
  },

  /**
   * Calculates distance between two points
   * @param {Vector2D} a - First point
   * @param {Vector2D} b - Second point
   * @returns {number} Distance
   */
  distance: (a, b) => Vector2D.magnitude(Vector2D.subtract(a, b)),

  /**
   * Linearly interpolates between two vectors
   * @param {Vector2D} a - Start vector
   * @param {Vector2D} b - End vector
   * @param {number} t - Interpolation factor (0-1)
   * @returns {Vector2D} Interpolated vector
   */
  lerp: (a, b, t) => Vector2D.add(a, Vector2D.multiply(Vector2D.subtract(b, a), t))
};

// Utility functions for randomization and interpolation
const Utils = {
  /**
   * Generates random number between min and max
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Random number
   */
  random: (min, max) => Math.random() * (max - min) + min,

  /**
   * Generates random integer between min and max (inclusive)
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Random integer
   */
  randomInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,

  /**
   * Clamps value between min and max
   * @param {number} value - Value to clamp
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Clamped value
   */
  clamp: (value, min, max) => Math.min(Math.max(value, min), max),

  /**
   * Maps value from one range to another
   * @param {number} value - Input value
   * @param {number} inMin - Input range minimum
   * @param {number} inMax - Input range maximum
   * @param {number} outMin - Output range minimum
   * @param {number} outMax - Output range maximum
   * @returns {number} Mapped value
   */
  map: (value, inMin, inMax, outMin, outMax) => 
    ((value - inMin) / (inMax - inMin)) * (outMax - outMin) + outMin,

  /**
   * Interpolates between colors
   * @param {string} color1 - Start color (hex)
   * @param {string} color2 - End color (hex)
   * @param {number} t - Interpolation factor (0-1)
   * @returns {string} Interpolated color
   */
  lerpColor: (color1, color2, t) => {
    const hex1 = color1.replace('#', '');
    const hex2 = color2.replace('#', '');
    
    const r1 = parseInt(hex1.substr(0, 2), 16);
    const g1 = parseInt(hex1.substr(2, 2), 16);
    const b1 = parseInt(hex1.substr(4, 2), 16);
    
    const r2 = parseInt(hex2.substr(0, 2), 16);
    const g2 = parseInt(hex2.substr(2, 2), 16);
    const b2 = parseInt(hex2.substr(4, 2), 16);
    
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const b = Math.round(b1 + (b2 - b1) * t);
    
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
};

// Force functions for particle physics
const Forces = {
  /**
   * Creates gravity force
   * @param {number} strength - Gravity strength
   * @returns {Function} Force function
   */
  gravity: (strength = 9.81) => (particle) => 
    Vector2D.create(0, strength * particle.mass),

  /**
   * Creates wind force
   * @param {Vector2D} direction - Wind direction and strength
   * @returns {Function} Force function
   */
  wind: (direction) => () => direction,

  /**
   * Creates friction force
   * @param {number} coefficient - Friction coefficient
   * @returns {Function} Force function
   */
  friction: (coefficient = 0.01) => (particle) => 
    Vector2D.multiply(particle.velocity, -coefficient),

  /**
   * Creates attraction force towards a point
   * @param {Vector2D} point - Attraction point
   * @param {number} strength - Attraction strength
   * @returns {Function} Force function
   */
  attraction: (point, strength = 100) => (particle) => {
    const direction = Vector2D.subtract(point, particle.position);
    const distance = Math.max(Vector2D.magnitude(direction), 1);
    const force = strength / (distance * distance);
    return Vector2D.multiply(Vector2D.normalize(direction), force);
  }
};

// Particle factory functions
const ParticleFactory = {
  /**
   * Creates a basic particle
   * @param {Vector2D} position - Initial position
   * @param {Object} options - Particle options
   * @returns {Particle} New particle
   */
  create: (position, options = {}) => ({
    position: { ...position },
    velocity: options.velocity || Vector2D.create(),
    acceleration: options.acceleration || Vector2D.create(),
    mass: options.mass || 1,
    life: 1,
    maxLife: options.maxLife || 1,
    size: options.size || 2,
    color: options.color || '#ffffff',
    alpha: options.alpha || 1
  }),

  /**
   * Creates a spark particle with random properties
   * @param {Vector2D} position - Initial position
   * @returns {Particle} Spark particle
   */
  createSpark: (position) => ParticleFactory.create(position, {
    velocity: Vector2D.create(
      Utils.random(-50, 50),
      Utils.random(-100, -20)
    ),
    maxLife: Utils.random(0.5, 2),
    size: Utils.random(1, 3),
    color: Utils.random() > 0.5 ? '#ffaa00' : '#ff6600',
    mass: 0.5
  }),

  /**
   * Creates a smoke particle
   * @param {Vector2D} position - Initial position
   * @returns {Particle} Smoke particle
   */
  createSmoke: (position) => ParticleFactory.create(position, {
    velocity: Vector2D.create(
      Utils.random(-10, 10),
      Utils.random(-30, -10)
    ),
    maxLife: Utils.random(3, 5),
    size: Utils.random(5, 15),
    color: '#666666',
    mass: 0.1,
    alpha: 0.3
  }),

  /**
   * Creates a star particle
   * @param {Vector2D} position - Initial position
   * @returns {Particle} Star particle
   */
  createStar: (position) => ParticleFactory.create(position, {
    velocity: Vector2D.create(
      Utils.random(-20, 20),
      Utils.random(-40, 40)
    ),
    maxLife: Utils.random(2, 4),
    size: Utils.random(2, 4),
    color: '#ffff00',
    mass: 0.3
  })
};

// Main Particle System class
const ParticleSystem = (() => {
  /**
   * Creates a new particle system
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {Object} options - System options
   * @returns {Object} Particle system instance
   */
  const create = (canvas, options = {}) => {
    const ctx = canvas.getContext('2d');
    let particles = [];
    let forces = [];
    let emitters = [];
    let isRunning = false;
    let lastTime = 0;

    const config = {
      maxParticles: options.maxParticles || 1000,
      backgroundColor: options.backgroundColor || '#000000',
      ...options
    };

    /**
     * Updates particle physics
     * @param {Particle} particle - Particle to update
     * @param {number} deltaTime - Time step
     * @returns {Particle} Updated particle
     */
    const updateParticle = (particle, deltaTime) => {
      // Apply forces
      let totalForce = Vector2D.create();
      forces.forEach(force => {
        totalForce = Vector2D.add(totalForce, force(particle));
      });

      // Update acceleration (F = ma, so a = F/m)
      const acceleration = Vector2D.multiply(totalForce, 1 / particle.mass);
      
      // Update velocity and position using Verlet integration
      const newVelocity = Vector2D.add(particle.velocity, 
        Vector2D.multiply(acceleration, deltaTime));
      const newPosition = Vector2D.add(particle.position, 
        Vector2D.multiply(newVelocity, deltaTime));

      // Update life
      const newLife = particle.life - (deltaTime / particle.maxLife);
      
      // Update alpha based on life
      const alpha = Utils.clamp(newLife, 0, 1) * particle.alpha;

      return {
        ...particle,
        position: newPosition,
        velocity: newVelocity,
        acceleration,
        life: newLife,
        alpha
      };
    };

    /**
     * Renders a particle
     * @param {Particle} particle - Particle to render
     */
    const renderParticle = (particle) => {
      ctx.save();
      
      // Set alpha
      ctx.globalAlpha = particle.alpha;
      
      // Draw particle
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.position.x, particle.position.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      
      // Add glow effect for bright particles
      if (particle.color.includes('#ff') || particle.color.includes('#fff')) {
        ctx.shadowBlur = particle.size * 2;
        ctx.shadowColor = particle.color;
        ctx.beginPath();
        ctx.arc(particle.position.x, particle.position.y, particle.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      
      ctx.restore();
    };

    /**
     * Main update loop
     * @param {number} currentTime - Current timestamp
     */
    const update = (currentTime) => {
      if (!isRunning) return;

      const deltaTime = Math.min((currentTime - lastTime) / 1000, 1/30); // Cap at 30fps minimum
      lastTime = currentTime;

      // Clear canvas
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Update emitters
      emitters.forEach(emitter => emitter.update(deltaTime));

      // Update particles
      particles = particles
        .map(particle => updateParticle(particle, deltaTime))
        .filter(particle => particle.life > 0 && 
                particle.position.x > -50 && particle.position.x < canvas.width + 50 &&
                particle.position.y > -50 && particle.position.y < canvas.height + 50);

      // Limit particle count
      if (particles.length > config.maxParticles) {
        particles = particles.slice(-config.maxParticles);
      }

      // Render particles
      particles.forEach(renderParticle);

      // Continue animation
      requestAnimationFrame(update);
    };

    return {
      /**
       * Starts the particle system
       */
      start: () => {
        if (!isRunning) {
          isRunning = true;
          lastTime = performance.now();
          requestAnimationFrame(update);
        }
      },

      /**
       * Stops the particle system
       */
      stop: () => {
        isRunning = false;
      },

      /**
       * Adds particles to the system
       * @param {...Particle} newParticles - Particles to add
       */
      addParticles: (...newParticles) => {
        particles.push(...newParticles);
      },

      /**
       * Adds a force to the system
       * @param {Function} force - Force function
       */
      addForce: (force) => {
        forces.push(force);
      },

      /**
       * Removes a force from the system
       * @param {Function} force - Force function to remove
       */
      removeForce: (force) => {
        forces = forces.filter(f => f !== force);
      },

      /**
       * Adds an emitter to the system
       * @param {Object} emitter - Emitter object
       */
      addEmitter: (emitter) => {
        emitters.push(emitter);
      },

      /**
       * Clears all particles
       */
      clear: () => {
        particles = [];
      },

      // Getters
      get particles() { return [...particles]; },
      get isRunning() { return isRunning; },
      get particleCount() { return particles.length; }
    };
  };

  return { create };
})();

// Emitter factory for creating particle sources
const EmitterFactory = {
  /**
   * Creates a continuous emitter
   * @param {Vector2D} position - Emitter position
   * @param {Function} particleFactory - Function to create particles
   * @param {Object} options - Emitter options
   * @returns {Object} Emitter instance
   */
  createContinuous: (position, particleFactory, options = {}) => {
    const config = {
      rate: options.rate || 10, // particles per second
      duration: options.duration || Infinity,
      ...options
    };

    let timeAccumulator = 0;
    let totalTime = 0;

    return {
      update: (deltaTime) => {
        if (totalTime >= config.duration) return;

        totalTime += deltaTime;
        timeAccumulator += deltaTime;

        const particlesThisFrame = Math.floor(timeAccumulator * config.rate);
        if (particlesThisFrame > 0) {
          timeAccumulator -= particlesThisFrame / config.rate;
          
          for (let i = 0; i < particlesThisFrame; i++) {
            const particle = particleFactory(position);
            if (config.system) {
              config.system.addParticles(particle);
            }
          }
        }
      },
      position,
      isActive: () => totalTime < config.duration
    };
  },

  /**
   * Creates a burst emitter
   * @param {Vector2D} position - Emitter position
   * @param {Function} particleFactory - Function to create particles
   * @param {number} count - Number of particles to emit
   * @returns {Object} Emitter instance
   */
  createBurst: (position, particleFactory, count = 50) => {
    let hasEmitted = false;

    return {
      update: (deltaTime) => {
        if (hasEmitted) return;
        hasEmitted = true;

        const particles = Array.from({ length: count }, () => particleFactory(position));
        return particles;
      },
      position,
      isActive: () => !hasEmitted
    };
  }
};

// Cool Demo: Interactive Fireworks Display
const createFireworksDemo = (canvasId) => {
  const canvas = document.getElementById(canvasId);
  const particleSystem = ParticleSystem.create(canvas, {
    maxParticles: 2000,
    backgroundColor: '#000011'
  });

  // Add physics forces
  particleSystem.addForce(Forces.gravity(30));
  particleSystem.addForce(Forces.friction(0.02));

  /**
   * Creates a firework explosion at given position
   * @param {Vector2D} position - Explosion position
   * @param {string} color - Firework color
   */
  const createFirework = (position, color = '#ff6600') => {
    const sparkCount = Utils.randomInt(30, 60);
    const stars = Utils.randomInt(10, 20);

    // Create explosion particles
    for (let i = 0; i < sparkCount; i++) {
      const angle = (i / sparkCount) * Math.PI * 2;
      const speed = Utils.random(50, 150);
      const velocity = Vector2D.create(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed
      );

      const particle = ParticleFactory.create(position, {
        velocity,
        maxLife: Utils.random(1, 3),
        size: Utils.random(2, 4),
        color: Utils.lerpColor(color, '#ffffff', Utils.random(0, 0.5)),
        mass: Utils.random(0.5, 1)
      });

      particleSystem.addParticles(particle);
    }

    // Create trailing stars
    for (let i = 0; i < stars; i++) {
      const star = ParticleFactory.createStar(position);
      star.color = color;
      particleSystem.addParticles(star);
    }
  };

  /**
   * Launches a rocket that explodes at target position
   * @param {Vector2D} start - Launch position
   * @param {Vector2D} target - Target position
   * @param {string} color - Rocket color
   */
  const launchRocket = (start, target, color) => {
    const direction = Vector2D.subtract(target, start);
    const distance = Vector2D.magnitude(direction);
    const time = distance / 200; // 200 pixels per second
    
    // Create rocket trail
    const trailEmitter = EmitterFactory.createContinuous(
      start,
      (pos) => ParticleFactory.createSmoke(pos),
      { rate: 20, duration: time }
    );

    // Simulate rocket movement and explosion
    setTimeout(() => {
      createFirework(target, color);
    }, time * 1000);
  };

  // Handle mouse clicks for interactive fireworks
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const clickPos = Vector2D.create(
      event.clientX - rect.left,
      event.clientY - rect.top
    );

    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
    const randomColor = colors[Utils.randomInt(0, colors.length - 1)];
    
    // Launch from bottom of screen
    const launchPos = Vector2D.create(clickPos.x, canvas.height);
    launchRocket(launchPos, clickPos, randomColor);
  });

  // Auto-launch fireworks periodically
  setInterval(() => {
    const randomPos = Vector2D.create(
      Utils.random(100, canvas.width - 100),
      Utils.random(50, canvas.height * 0.6)
    );
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
    const randomColor = colors[Utils.randomInt(0, colors.length - 1)];
    
    createFirework(randomPos, randomColor);
  }, 2000);

  // Start the particle system
  particleSystem.start();

  return particleSystem;
};

// Initialize the demo (assumes canvas element with id 'fireworks-canvas' exists)
document.addEventListener('DOMContentLoaded', () => {
  // Create canvas if it doesn't exist
  if (!document.getElementById('fireworks-canvas')) {
    const canvas = document.createElement('canvas');
    canvas.id = 'fireworks-canvas';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.zIndex = '-1';
    canvas.style.background = '#000011';
    document.body.appendChild(canvas);

    // Handle window resize
    window.addEventListener('resize', () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    });
  }

  // Start the fireworks demo
  const fireworks = createFireworksDemo('fireworks-canvas');
  
  // Add instructions
  const instructions = document.createElement('div');
  instructions.innerHTML = 'Click anywhere to launch fireworks!';
  instructions.style.position = 'fixed';
  instructions.style.top = '20px';
  instructions.style.left = '20px';
  instructions.style.color = 'white';
  instructions.style.fontFamily = 'Arial, sans-serif';
  instructions.style.fontSize = '18px';
  instructions.style.zIndex = '1000';
  document.body.appendChild(instructions);
});

// Export for use in other modules (if using module system)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    Vector2D,
    Utils,
    Forces,
    ParticleFactory,
    ParticleSystem,
    EmitterFactory,
    createFireworksDemo
  };
}