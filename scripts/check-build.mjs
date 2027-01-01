import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'

const dist = new URL('../dist/', import.meta.url)
const site = 'https://paablobs.github.io'
const base = '/web-portfolio/'
const files = readdirSync(dist, { recursive: true }).filter(file => file.endsWith('.html'))
const slugs = ['nout', 'docvernia', 'nimvo', 'sabotetris', 'web-portfolio', 'what-day-is-next']
const featuredSlugs = ['nout', 'docvernia', 'nimvo', 'sabotetris']
const caseStudySections = ['problem', 'architecture', 'decisions', 'quality', 'limitations']
const privateCvFiles = ['Pablo_Bessone_CV.pdf', 'Pablo_Bessone_CV.txt']
for (const filename of privateCvFiles) {
  assert.ok(!existsSync(new URL(`../public/${filename}`, import.meta.url)), `CV must not be publicly served: ${filename}`)
  assert.ok(!existsSync(new URL(filename, dist)), `CV must not be included in the build: ${filename}`)
}
const catalogs = Object.fromEntries(['en', 'es'].map(locale => [locale,
  JSON.parse(readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), 'utf8')),
]))
const shape = value => Array.isArray(value) ? 'string[]'
  : typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
    : typeof value
assert.deepEqual(shape(catalogs.en), shape(catalogs.es), 'Translation catalogs must have aligned keys and value types')
for (const [locale, catalog] of Object.entries(catalogs)) {
  for (const slug of slugs) {
    for (const section of caseStudySections) {
      const paragraphs = catalog.caseStudies[slug]?.[section]
      assert.ok(Array.isArray(paragraphs) && paragraphs.length > 0 && paragraphs.every(text => typeof text === 'string' && text.length > 20),
        `Missing case-study paragraphs: ${locale}/${slug}/${section}`)
    }
  }
}
const expected = ['index.html', ...['en', 'es'].flatMap(locale => [
  `${locale}/index.html`, ...slugs.map(slug => `${locale}/projects/${slug}/index.html`),
])]
assert.deepEqual([...files].sort(), [...expected].sort())

for (const file of files) {
  const path = file.replace(/index\.html$/, '')
  const { document } = new JSDOM(readFileSync(new URL(file, dist), 'utf8'), { url: `${site}${base}${path}` }).window
  const locale = file.startsWith('es/') ? 'es' : 'en'
  const canonicalPath = file === 'index.html' ? 'en/' : path
  const canonical = `${site}${base}${canonicalPath}`
  assert.equal(document.documentElement.lang, locale, file)
  assert.equal(document.querySelector('link[rel="canonical"]')?.href, canonical, file)
  assert.equal(document.querySelector('meta[property="og:url"]')?.content, canonical, file)
  assert.ok(document.title.includes('Pablo Bessone'), file)
  assert.ok(document.querySelector('meta[name="description"]')?.content.length > 30, file)
  assert.equal(document.querySelectorAll('h1').length, 1, file)
  assert.equal(document.querySelector('astro-island'), null, `Unexpected client hydration: ${file}`)
  assert.equal(document.querySelector('a[download]'), null, `Unexpected download link: ${file}`)
  for (const filename of privateCvFiles) {
    assert.equal(document.querySelector(`a[href*="${filename}"]`), null, `Unexpected public CV link: ${file}`)
  }

  const alternateLanguage = locale === 'es' ? 'en' : 'es'
  const alternatePath = canonicalPath.replace(/^(en|es)\//, `${alternateLanguage}/`)
  assert.equal(document.querySelector('[data-language-link]')?.getAttribute('href'), `${base}${alternatePath}`, file)
  for (const language of ['en', 'es']) {
    assert.equal(document.querySelector(`link[hreflang="${language}"]`)?.href,
      `${site}${base}${canonicalPath.replace(/^(en|es)\//, `${language}/`)}`, file)
  }
  if (!file.includes('/projects/')) {
    assert.ok(document.body.textContent.includes(locale === 'es' ? 'Sobre mí' : 'About'), file)
    assert.equal(document.querySelector('h1')?.textContent, 'Pablo Bessone', file)
    assert.ok(document.body.textContent.includes(catalogs[locale].summary.eyebrow), file)
    assert.ok(document.body.textContent.includes(catalogs[locale].experience.pshPeriod), file)
    assert.ok(document.body.textContent.includes(catalogs[locale].summary.description), file)
    const experience = document.getElementById('experience')
    for (const employer of ['psh', 'futit']) {
      for (const group of ['Responsibilities', 'Highlights']) {
        for (const contribution of catalogs[locale].experience[`${employer}${group}`]) {
          assert.ok(experience?.textContent.includes(contribution), `Missing professional contribution: ${file}/${employer}/${group}`)
        }
      }
    }
    const about = document.getElementById('about')
    assert.ok(about?.textContent.includes(catalogs[locale].about.aiTitle), file)
    for (const skill of ['AI / LLM integration', 'Guardrails', 'PII anonymization', 'LLM evaluations']) {
      assert.ok(about?.textContent.includes(skill), `Missing professional AI skill: ${file}/${skill}`)
    }
    const contact = document.getElementById('contact')
    assert.ok(contact?.textContent.includes(catalogs[locale].contact.tagline), file)
    assert.ok(contact?.querySelector('a[href^="mailto:"]'), `Missing email contact: ${file}`)
    // Revealed by script, since copying needs the clipboard API.
    const copy = contact?.querySelector('[data-copy-email]')
    assert.ok(copy?.hasAttribute('hidden'), `Copy button must be present and hidden: ${file}`)
    assert.equal(`mailto:${copy.dataset.copyEmail}`, contact.querySelector('a[href^="mailto:"]').getAttribute('href'), file)
    assert.ok(contact?.querySelector('a[href="https://www.linkedin.com/in/pablobessone/"]'), `Missing LinkedIn contact: ${file}`)
    const cards = [...document.querySelectorAll('#work article')]
    assert.equal(cards.length, featuredSlugs.length, file)
    for (const [index, slug] of featuredSlugs.entries()) {
      assert.ok(cards[index].querySelector(`h3 a[href="${base}${locale}/projects/${slug}/"]`), `Featured order: ${file}/${slug}`)
      assert.ok(cards[index].querySelector('a').textContent.length > 0, file)
      const caseStudyLink = [...cards[index].querySelectorAll('a')].find(link => link.textContent === catalogs[locale].work.caseStudy)
      assert.equal(caseStudyLink?.getAttribute('href'), `${base}${locale}/projects/${slug}/`, file)
    }
    const shelf = [...document.querySelectorAll(`nav[aria-label="${catalogs[locale].work.featuredLabel}"] a`)]
    assert.deepEqual(shelf.map(link => link.getAttribute('href')), featuredSlugs.map(slug => `${base}${locale}/projects/${slug}/`), `Shelf order: ${file}`)
    // Two elements sharing a name would cancel the page transition.
    assert.deepEqual([...document.querySelectorAll('[style*="view-transition-name"]')].map(image => image.getAttribute('style')),
      featuredSlugs.map(slug => `view-transition-name:project-${slug}`), file)
    for (const slug of slugs.filter(slug => !featuredSlugs.includes(slug))) {
      assert.ok(!document.querySelector(`a[href="${base}${locale}/projects/${slug}/"]`), `Not featured: ${file}/${slug}`)
    }
    // Play mode is revealed by script on desktop only.
    const play = document.querySelector('[data-play-start]')
    assert.ok(play?.hasAttribute('hidden'), `Play button must be present and hidden: ${file}`)
    assert.equal(play.textContent, catalogs[locale].play.start, file)
    assert.equal(document.querySelectorAll('[data-section-title]').length, 4, file)
  } else {
    assert.ok(document.querySelector('a[href$="#work"]'), file)
    assert.equal(document.querySelector('[data-play-start]'), null, `Play is homepage only: ${file}`)
    const slug = file.split('/')[2]
    for (const section of caseStudySections) {
      const heading = document.getElementById(`case-${section}`)
      assert.equal(heading?.tagName, 'H2', file)
      assert.equal(heading?.textContent, catalogs[locale].work[`${section}Title`], file)
      for (const paragraph of catalogs[locale].caseStudies[slug][section]) {
        assert.ok(heading.parentElement.textContent.includes(paragraph), `${file}: ${section}`)
      }
    }
  }

  for (const element of document.querySelectorAll('[href], [src], meta[property="og:image"]')) {
    const raw = element.getAttribute('href') ?? element.getAttribute('src') ?? element.getAttribute('content')
    if (!raw || /^(mailto:|tel:|data:)/.test(raw)) continue
    if (element.getAttribute('target') === '_blank') {
      assert.match(raw, /^https:\/\//, file)
      assert.ok(element.getAttribute('rel')?.includes('noopener'), file)
      assert.ok(element.getAttribute('rel')?.includes('noreferrer'), file)
      continue
    }
    const url = new URL(raw, `${site}${base}${path}`)
    if (url.origin !== site) continue
    assert.ok(url.pathname.startsWith(base), `Missing base path in ${file}: ${url}`)
    const target = url.pathname.slice(base.length)
    const targetFile = target.endsWith('/') ? `${target}index.html` : target
    assert.ok(existsSync(join(dist.pathname, decodeURIComponent(targetFile))), `Broken local URL in ${file}: ${url}`)
    if (url.hash && targetFile.endsWith('.html')) {
      const targetDocument = new JSDOM(readFileSync(new URL(targetFile, dist), 'utf8')).window.document
      assert.ok(targetDocument.getElementById(decodeURIComponent(url.hash.slice(1))), `Broken fragment in ${file}: ${url}`)
    }
  }
}

const css = [...readdirSync(dist, { recursive: true }).filter(file => file.endsWith('.css') || file.endsWith('.html'))]
  .map(file => readFileSync(new URL(file, dist), 'utf8')).join('\n')
assert.match(css, /animation-timeline:\s*scroll\(\)/, 'Missing scroll-driven animation')
assert.doesNotMatch(css, /[{;]\s*animation:[^;}]*\b(scroll|view)\(/, 'The animation shorthand cannot hold a timeline: use longhands')

const sitemap = new JSDOM(readFileSync(new URL('sitemap.xml', dist), 'utf8'), { contentType: 'application/xml' }).window.document
const expectedUrls = ['en', 'es'].flatMap(locale => [
  `${site}${base}${locale}/`, ...slugs.map(slug => `${site}${base}${locale}/projects/${slug}/`),
])
assert.deepEqual([...sitemap.querySelectorAll('loc')].map(loc => loc.textContent).sort(), expectedUrls.sort())
console.log(`Checked ${files.length} static pages: aligned catalogs, localized content, metadata, assets, navigation, CV privacy, contact links, featured order, case studies and sitemap.`)
