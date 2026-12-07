// Platformer movement as pure functions. `x` is the centre of the cat and `y`
// its feet, both in pixels of the scroll container's content.

export const CAT_WIDTH = 80
export const CAT_HEIGHT = 68
export const WALK_SPEED = 320
export const CLIMB_SPEED = 420
export const JUMP_SPEED = 720
export const HOP_SPEED = 360
export const GRAVITY = 1800
export const MAX_FALL = 900
// How close to the post the cat must be to hold it.
export const POST_REACH = 32
// How far past a platform's edge the cat can still stand.
const FOOT = 16

export interface Platform {
  top: number
  left: number
  right: number
}

export interface World {
  width: number
  floor: number
  // Highest the cat can go.
  ceiling: number
  post: number
  platforms: Platform[]
}

export interface Cat {
  x: number
  y: number
  vy: number
  facing: -1 | 1
  mode: 'ground' | 'air' | 'climb'
}

export interface Input {
  direction: -1 | 0 | 1
  // Held keys.
  up: boolean
  down: boolean
  // True only on the step where the key went down.
  jumpPressed: boolean
  upPressed: boolean
  downPressed: boolean
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const over = (platform: Platform, x: number) => x >= platform.left - FOOT && x <= platform.right + FOOT

export function platformUnder<P extends Platform>(platforms: P[], x: number, y: number): P | undefined {
  return platforms.find(platform => Math.abs(platform.top - y) < 1 && over(platform, x))
}

// Where the cat is when holding the post. On narrow windows the post is closer
// to the edge than the cat can walk.
export const postHold = (world: World) => Math.max(world.post, CAT_WIDTH / 2)

export function step(cat: Cat, input: Input, world: World, dt: number): Cat {
  const x = clamp(cat.x + input.direction * WALK_SPEED * dt, CAT_WIDTH / 2, world.width - CAT_WIDTH / 2)
  const next: Cat = { ...cat, x, facing: input.direction || cat.facing }
  const hold = postHold(world)
  const atPost = Math.abs(x - hold) <= POST_REACH
  const grabs = input.up && atPost && cat.y >= world.ceiling

  if (cat.mode === 'climb') {
    if (input.jumpPressed) return { ...next, mode: 'air', vy: -JUMP_SPEED }
    // Stepping off gives a small hop, which forgives stopping just below a ledge.
    if (!atPost) return { ...next, mode: 'air', vy: -HOP_SPEED }
    const y = clamp(cat.y + (Number(input.down) - Number(input.up)) * CLIMB_SPEED * dt, world.ceiling, world.floor)
    // Only climbing down ends on the floor: a tap of Up there must keep hold.
    return { ...next, y, vy: 0, mode: input.down && y >= world.floor ? 'ground' : 'climb' }
  }

  if (cat.mode === 'ground') {
    if (grabs) return { ...next, x: hold, mode: 'climb', vy: 0 }
    if (input.jumpPressed || input.upPressed) return { ...next, mode: 'air', vy: -JUMP_SPEED }
    const onFloor = cat.y >= world.floor
    // Nudging below the surface lets the cat fall through it.
    if (input.downPressed && !onFloor) return { ...next, mode: 'air', y: cat.y + 1, vy: 0 }
    if (onFloor || platformUnder(world.platforms, x, cat.y)) return next
    return { ...next, mode: 'air', vy: 0 }
  }

  if (grabs && cat.vy >= 0) return { ...next, x: hold, mode: 'climb', vy: 0 }
  const vy = Math.min(cat.vy + GRAVITY * dt, MAX_FALL)
  const y = cat.y + vy * dt
  if (vy >= 0) {
    const landing = world.platforms
      .filter(platform => platform.top >= cat.y && platform.top <= y && over(platform, x))
      .sort((a, b) => a.top - b.top)[0]
    if (landing) return { ...next, y: landing.top, vy: 0, mode: 'ground' }
  }
  if (y >= world.floor) return { ...next, y: world.floor, vy: 0, mode: 'ground' }
  // The top of the page stops the cat, so a jump never takes it out of sight.
  if (y < world.ceiling) return { ...next, y: world.ceiling, vy: 0 }
  return { ...next, y, vy }
}
