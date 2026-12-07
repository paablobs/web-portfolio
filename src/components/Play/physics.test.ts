import { describe, expect, it } from 'vitest'
import { platformUnder, step, type Cat, type Input, type World } from './physics'

const world: World = {
  width: 1000,
  floor: 900,
  ceiling: 70,
  post: 40,
  platforms: [
    { top: 300, left: 60, right: 400 },
    { top: 600, left: 60, right: 940 },
  ],
}
const idle: Input = { direction: 0, up: false, down: false, jumpPressed: false, upPressed: false, downPressed: false }
const standing: Cat = { x: 200, y: 300, vy: 0, facing: 1, mode: 'ground' }

// Holds `held` for a number of frames; `first` applies to the first one only.
function run(cat: Cat, frames: number, held: Partial<Input> = {}, first: Partial<Input> = {}) {
  for (let frame = 0; frame < frames; frame++) {
    cat = step(cat, { ...idle, ...held, ...(frame === 0 ? first : {}) }, world, 1 / 60)
  }
  return cat
}

describe('cat movement', () => {
  it('walks, faces the direction and stops at the edge of the page', () => {
    const walked = run(standing, 6, { direction: -1 })
    expect(walked.x).toBeLessThan(standing.x)
    expect(walked.facing).toBe(-1)
    expect(run(standing, 600, { direction: 1 }).x).toBe(960)
  })

  it('falls off the end of a platform and lands on the one below', () => {
    const fallen = run(run(standing, 60, { direction: 1 }), 60)
    expect(fallen).toMatchObject({ y: 600, mode: 'ground' })
  })

  it('jumps and comes back down on the same platform', () => {
    const airborne = run(standing, 10, {}, { jumpPressed: true })
    expect(airborne.mode).toBe('air')
    expect(airborne.y).toBeLessThan(300)
    expect(run(airborne, 90)).toMatchObject({ y: 300, mode: 'ground' })
  })

  it('never jumps out of the top of the page', () => {
    const top: Cat = { ...standing, y: 70 }
    expect(run(top, 8, {}, { jumpPressed: true }).y).toBeGreaterThanOrEqual(70)
  })

  it('jumps up through a platform from below and lands on top of it', () => {
    const below: Cat = { ...standing, y: 600, x: 200 }
    const high: Cat = { ...below, y: 380 }
    expect(run(high, 90, {}, { jumpPressed: true })).toMatchObject({ y: 300, mode: 'ground' })
  })

  it('drops through a platform with Down, but not through the floor', () => {
    expect(run(standing, 90, {}, { downPressed: true })).toMatchObject({ y: 600, mode: 'ground' })
    const grounded: Cat = { ...standing, y: 900 }
    expect(run(grounded, 10, {}, { downPressed: true })).toMatchObject({ y: 900, mode: 'ground' })
  })

  it('climbs the post from the floor to the ceiling', () => {
    const climbed = run({ ...standing, x: 40, y: 900 }, 180, { up: true }, { upPressed: true })
    expect(climbed).toMatchObject({ y: 70, mode: 'climb' })
    expect(run(climbed, 60)).toMatchObject({ y: 70, mode: 'climb' })
  })

  it('grabs the post with room to spare when it sits against the page edge', () => {
    const narrow: World = { ...world, post: 12 }
    const near: Cat = { ...standing, x: 70, y: 600 }
    expect(step(near, { ...idle, up: true, upPressed: true }, narrow, 1 / 60)).toMatchObject({ mode: 'climb', x: 40 })
  })

  it('keeps hold after a tap of Up on the floor, and stands again on Down', () => {
    const grounded: Cat = { ...standing, x: 40, y: 900 }
    const tapped = run(grounded, 10, {}, { up: true, upPressed: true })
    expect(tapped.mode).toBe('climb')
    expect(run(tapped, 1, { down: true })).toMatchObject({ y: 900, mode: 'ground' })
  })

  it('steps off the post onto a ledge slightly above the cat', () => {
    const hanging: Cat = { x: 40, y: 320, vy: 0, facing: 1, mode: 'climb' }
    const landed = run(run(hanging, 12, { direction: 1 }), 40)
    expect(landed).toMatchObject({ y: 300, mode: 'ground' })
  })

  it('jumps off the post with Space', () => {
    const hanging: Cat = { x: 40, y: 500, vy: 0, facing: 1, mode: 'climb' }
    expect(run(hanging, 1, {}, { jumpPressed: true })).toMatchObject({ mode: 'air' })
  })

  it('reports the platform under the cat', () => {
    expect(platformUnder(world.platforms, 200, 300)).toBe(world.platforms[0])
    expect(platformUnder(world.platforms, 700, 300)).toBeUndefined()
  })
})
