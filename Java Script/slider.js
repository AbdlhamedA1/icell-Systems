/**
 * iCell Systems - installation journey slider
 *
 * One photo per view, shown whole. Native horizontal scrolling does the heavy
 * lifting (touch swipe, trackpad, scroll-snap); this file adds arrows, dots,
 * a counter, keyboard support, RTL handling and the language switch for the
 * slide descriptions.
 */
(function () {
    'use strict';

    var root = document.getElementById('projectSlider');
    if (!root) return;

    var viewport = root.querySelector('.pslider-viewport');
    var slides = Array.prototype.slice.call(root.querySelectorAll('.pslide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.pslider-dot'));
    var counter = root.querySelector('.pslider-cur');
    var prevBtn = root.querySelector('.pslider-prev');
    var nextBtn = root.querySelector('.pslider-next');
    if (!viewport || slides.length === 0) return;

    var index = 0;
    var scrollTimer = null;

    function isRtl() {
        return getComputedStyle(viewport).direction === 'rtl';
    }

    function width() {
        return viewport.clientWidth || 1;
    }

    function sync(i) {
        index = Math.max(0, Math.min(slides.length - 1, i));
        dots.forEach(function (dot, n) {
            dot.classList.toggle('is-active', n === index);
            dot.setAttribute('aria-current', n === index ? 'true' : 'false');
        });
        if (counter) counter.textContent = String(index + 1);
        if (prevBtn) prevBtn.disabled = false;
        if (nextBtn) nextBtn.disabled = false;
    }

    function goTo(i, smooth) {
        var target = Math.max(0, Math.min(slides.length - 1, i));
        var left = target * width();
        viewport.scrollTo({
            left: isRtl() ? -left : left,
            behavior: smooth === false ? 'auto' : 'smooth'
        });
        sync(target);
    }

    function current() {
        return Math.round(Math.abs(viewport.scrollLeft) / width());
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', function () {
            goTo(index - 1);
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', function () {
            goTo(index + 1);
        });
    }

    dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
            goTo(parseInt(dot.getAttribute('data-goto'), 10) || 0);
        });
    });

    viewport.addEventListener('scroll', function () {
        window.clearTimeout(scrollTimer);
        scrollTimer = window.setTimeout(function () {
            sync(current());
        }, 90);
    }, { passive: true });

    viewport.addEventListener('keydown', function (event) {
        var key = event.key;
        var rtl = isRtl();
        if (key === 'ArrowRight') {
            goTo(rtl ? index - 1 : index + 1);
            event.preventDefault();
        } else if (key === 'ArrowLeft') {
            goTo(rtl ? index + 1 : index - 1);
            event.preventDefault();
        } else if (key === 'Home') {
            goTo(0);
            event.preventDefault();
        } else if (key === 'End') {
            goTo(slides.length - 1);
            event.preventDefault();
        }
    });

    window.addEventListener('resize', function () {
        goTo(current(), false);
    });

    /* Slide descriptions follow the language toggle without reloading. */
    function applyLanguage() {
        var lang = document.documentElement.getAttribute('lang') === 'ar' ? 'ar' : 'en';
        root.querySelectorAll('.pslide-desc').forEach(function (node) {
            var text = node.getAttribute('data-desc-' + lang);
            if (text) node.textContent = text;
        });
        /* re-align after a direction flip */
        window.setTimeout(function () {
            goTo(current(), false);
        }, 60);
    }

    applyLanguage();

    var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i += 1) {
            if (mutations[i].attributeName === 'lang' || mutations[i].attributeName === 'dir') {
                applyLanguage();
                return;
            }
        }
    });
    observer.observe(document.documentElement, { attributes: true });

    sync(0);
})();
