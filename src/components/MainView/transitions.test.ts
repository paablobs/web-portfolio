// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { initializeProjectTransitions } from './transitions'

const nameOf = (id: string) =>
  document.querySelector<HTMLElement>(`#${id} img`)!.style.getPropertyValue('view-transition-name')
    || document.querySelector<HTMLElement>(`#${id} img`)!.style.viewTransitionName

describe('project transitions', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <main>
        <a id="shelf-nout" data-project="nout"><img></a>
        <article id="card-nout" data-project="nout"><img><button>Open</button></article>
        <article id="card-nimvo" data-project="nimvo"><img></article>
        <p>Text</p>
      </main>`
    for (const slug of ['nout', 'nimvo']) {
      document.querySelector<HTMLElement>(`#card-${slug} img`)!.style.viewTransitionName = `project-${slug}`
    }
    initializeProjectTransitions(document.querySelector('main')!)
  })

  it('gives the name to the clicked image only', () => {
    document.querySelector<HTMLElement>('#shelf-nout img')!.click()
    expect(nameOf('shelf-nout')).toBe('project-nout')
    expect(nameOf('card-nout')).toBe('none')
    expect(nameOf('card-nimvo')).toBe('project-nimvo')
  })

  it('returns the name when the card is used afterwards', () => {
    document.querySelector<HTMLElement>('#shelf-nout img')!.click()
    document.querySelector<HTMLElement>('#card-nout button')!.click()
    expect(nameOf('shelf-nout')).toBe('none')
    expect(nameOf('card-nout')).toBe('project-nout')
  })

  it('ignores clicks elsewhere', () => {
    document.querySelector<HTMLElement>('p')!.click()
    expect(nameOf('card-nout')).toBe('project-nout')
    expect(nameOf('shelf-nout')).toBeFalsy()
  })
})
