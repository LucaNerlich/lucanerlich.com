---
title: "content-visibility & Rendering Performance"
sidebar_label: "content-visibility"
description: Skip rendering off-screen content with content-visibility and contain-intrinsic-size - when it helps, accessibility caveats, and how it pairs with general web performance advice.
slug: /css/content-visibility-and-perf
tags: [css, performance]
keywords:
    - css content-visibility
    - contain-intrinsic-size
    - css containment
    - lazy rendering css
order: 13
---

# content-visibility & Rendering Performance

`content-visibility: auto` lets the browser **skip rendering work** for off-screen subtrees until they approach the
viewport - similar in spirit to lazy rendering, without an `IntersectionObserver` for that specific optimisation.

For the broader performance checklist (images, fonts, JS), see
[Web performance](../building-for-the-web/web-performance.md). This page is the CSS-focused deep dive.

## The API

```css
.section {
    content-visibility: auto;
    contain-intrinsic-size: auto 500px;
}
```

| Property | Role |
|----------|------|
| `content-visibility: auto` | Browser may skip painting/layout of contents when far off-screen |
| `content-visibility: hidden` | Force-skip (also used for app-like hide without wiping state in some patterns) |
| `content-visibility: visible` | Default - always render |
| `contain-intrinsic-size` | Placeholder size while contents are not rendered, so scrollbars stay sane |

`auto` also applies relevant **CSS containment** so skipped subtrees do not invalidate the whole document as often.

## Why `contain-intrinsic-size` matters

Without an intrinsic size hint, skipped sections can collapse to zero height, making the scrollbar jump as you scroll.
Provide a reasonable estimate:

```css
.article-block {
    content-visibility: auto;
    contain-intrinsic-size: auto 720px;
}
```

`auto` as the first keyword allows the browser to remember the last rendered size when available (improving accuracy
after the first visit to that section). Check MDN for the exact syntax your baseline supports.

## Good candidates

- Long article bodies with distinct sections
- Below-the-fold dashboard widgets
- Comment threads / activity feeds far down the page
- Large static marketing pages with many independent blocks

## Poor candidates

- Above-the-fold hero and primary navigation
- Content that affects **SEO-critical** first paint in subtle ways you have not measured
- Elements whose size you cannot estimate at all (prefer measuring once, then tuning)
- UI that must participate in page-wide search / find-in-page quirks you have not tested

## Accessibility and UX notes

- Keyboard users and find-in-page should still reach content - test before rolling out site-wide.
- Do not use `content-visibility: hidden` as a substitute for proper `hidden` / `display` semantics without checking
  focus and AT behaviour.
- Combine with responsive images and modern image formats; this property does not replace image lazy-loading.

## Progressive enhancement

Unsupported browsers ignore the property - the page still works, just without the optimisation. Ship it as an
additive improvement after measuring (Chrome Performance panel, Interaction to Next Paint, etc.).

```css
/* Safe additive */
.long-form > section {
    content-visibility: auto;
    contain-intrinsic-size: auto 480px;
}
```

## Related containment

`content-visibility` ties into CSS **containment** (`contain: layout paint style size`). Prefer `content-visibility:
auto` over hand-tuning every `contain` value unless you know you need finer control.

## Related reading

- [Web performance](../building-for-the-web/web-performance.md) - site-wide performance practices
- [Container Queries](./container-queries.md) - different kind of "containment" (query containers)
- [MDN: `content-visibility`](https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility)
- Inspiration: [modern-css.com lazy rendering](https://modern-css.com/lazy-rendering-without-intersection-observer/)
