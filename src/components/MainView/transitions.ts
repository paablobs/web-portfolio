// The browser animates a project image between pages when both give it the same
// view-transition-name. A project can appear twice on the homepage and the name
// must be unique, so the image that was clicked takes it from the other one.

export function initializeProjectTransitions(container: HTMLElement) {
  container.addEventListener('click', event => {
    const chosen = (event.target as Element).closest<HTMLElement>('[data-project]')
    if (!chosen) return
    const { project } = chosen.dataset
    container.querySelectorAll<HTMLElement>('[data-project]').forEach(element => {
      const image = element.querySelector('img')
      if (!image || element.dataset.project !== project) return
      image.style.viewTransitionName = element === chosen ? `project-${project}` : 'none'
    })
  })
}
