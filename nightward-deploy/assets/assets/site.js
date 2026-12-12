(function () {
  'use strict'

  var doc = document.documentElement
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /* Same layout unit as the home page: contentWidth / 1440, capped on small screens. */
  function setU() {
    var w = doc.clientWidth
    var U = w <= 820 ? Math.min(w / 390, 1.5) : w / 1440
    doc.style.setProperty('--u', U + 'px')
  }
  setU()
  window.addEventListener('resize', setU)

  /* ---------- smooth scroll (same settings as the home page) ---------- */
  var lenis = null
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.067, wheelMultiplier: 1, smoothWheel: true })
    var loop = function (now) {
      lenis.raf(now)
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }

  function scrollToTop() {
    if (lenis) lenis.scrollTo(0, { offset: -10 })
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  function scrollToEl(el) {
    if (lenis) lenis.scrollTo(el, { offset: -10 })
    else {
      var top = el.getBoundingClientRect().top + window.pageYOffset - 10
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' })
    }
  }

  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href')
      if (href === '#' || href === '#top') {
        e.preventDefault()
        scrollToTop()
        return
      }
      var t = null
      try { t = document.querySelector(href) } catch (err) { return }
      if (!t) return
      e.preventDefault()
      scrollToEl(t)
    })
  })

  /* A shared link like services.html#watch lands on the right row. */
  if (location.hash && location.hash.length > 1) {
    var target = null
    try { target = document.querySelector(location.hash) } catch (err) {}
    if (target) {
      window.setTimeout(function () { scrollToEl(target) }, 80)
    }
  }

  /* ---------- entrances (same shape as the home page) ---------- */
  if (!reduce) {
    doc.classList.add('anims')
    var RV = '.pagehead > *, .band > .eyebrow, .band > h2, .band > h3, .band > p, .band > .hr,' +
      '.srow, .tiers > *, .notes > *, .steps > *, .values > *, .people > *,' +
      '.contactgrid > *, .cta-band > *, .callout'
    var els = Array.prototype.slice.call(document.querySelectorAll(RV))
    els.forEach(function (el) {
      el.classList.add('rv')
      /* Stagger within each group, not across the whole page. */
      var sibs = el.parentElement ? el.parentElement.children : []
      var n = 0
      for (var s = 0; s < sibs.length; s++) {
        if (sibs[s] === el) break
        if (sibs[s].classList && sibs[s].classList.contains('rv')) n++
      }
      el.style.setProperty('--d', String(Math.min(n, 4)))
    })
    /* Same trigger as the home page: an element shows when it reaches 92% of the view. */
    var ticking = false
    function checkReveal() {
      ticking = false
      var line = window.innerHeight * 0.92
      for (var i = 0; i < els.length; i++) {
        var el = els[i]
        if (el.classList.contains('in')) continue
        if (el.getBoundingClientRect().top < line) el.classList.add('in')
      }
    }
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(checkReveal)
    }
    checkReveal()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    window.addEventListener('load', checkReveal)
  }

  /* ---------- page transitions: fold sections away, then draw them back in ---------- */
  document.addEventListener('click', function (e) {
    if (reduce || e.defaultPrevented || e.button !== 0) return
    if (doc.classList.contains('leaving')) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    var a = e.target.closest ? e.target.closest('a') : null
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return
    var href = a.getAttribute('href')
    if (!href || /^(mailto:|tel:|#)/.test(href)) return
    var url
    try { url = new URL(a.href, location.href) } catch (err) { return }
    if (url.origin !== location.origin) return
    if (url.pathname === location.pathname && url.search === location.search) return
    e.preventDefault()

    /* Carry a flag to the next page so it can draw in. */
    try { sessionStorage.setItem('pt', '1') } catch (err) {}

    /* Fold the sections away in the reverse order they were drawn. */
    var leaveEls = Array.prototype.slice.call(document.querySelectorAll('.hero,.panel,.top,.band,.ai-chat,.pagehead,main>section,footer'))
    leaveEls.forEach(function (el, i) { el.style.setProperty('--i', String(leaveEls.length - 1 - i)) })

    doc.classList.add('leaving')
    window.setTimeout(function () { location.href = url.href }, 340 + Math.max(0, leaveEls.length - 1) * 50 + 60)
  })

  window.addEventListener('pageshow', function (e) {
    if (e.persisted) doc.classList.remove('leaving')
  })

  if (doc.classList.contains('pt-in')) {
    var drawEls = Array.prototype.slice.call(document.querySelectorAll('.hero,.panel,.top,.band,.ai-chat,.pagehead,main>section,footer'))
    drawEls.forEach(function (el, i) { el.style.setProperty('--i', String(i)) })
    window.requestAnimationFrame(function () { doc.classList.add('pt-draw') })

    /* Release after the 450ms draw and the 60ms stagger have finished. */
    var released = false
    function release() {
      if (released) return; released = true
      drawEls.forEach(function (el) { el.classList.add('in') })
      doc.classList.remove('pt-draw')
      doc.classList.remove('pt-in')
    }
    window.setTimeout(release, 450 + drawEls.length * 60 + 150)
  }

  /* Contact form: check the fields, then show a clear next step. */
  var form = document.querySelector('form[data-contact]')
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault()
      var status = form.querySelector('[data-status]')
      if (!form.checkValidity()) {
        form.reportValidity()
        if (status) {
          status.setAttribute('data-tone', 'warn')
          status.textContent = 'Please fill in your name, work email and a short message.'
        }
        return
      }
      var nameField = form.querySelector('#name')
      var first = nameField && nameField.value ? nameField.value.trim().split(/\s+/)[0] : ''
      if (status) {
        status.removeAttribute('data-tone')
        status.textContent =
          'Thanks' + (first ? ', ' + first : '') +
          '. This page is a preview, so the note was not sent. Email hello@wardn.io and we will reply within one working day.'
      }
      form.reset()
    })
  }
})()
