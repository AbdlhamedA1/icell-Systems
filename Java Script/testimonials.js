/**
 * iCell Systems - landing page testimonials
 *
 * Shows the newest approved reviews (max 4) from /api/reviews in the
 * "Customer Testimonials" section, with a link to the full reviews page.
 * Reviews only ever come from the approved list, so a submitted review
 * appears here (and on /reviews) only after the owner approves it in the
 * dashboard. While there are no approved reviews (or the API fails), the
 * existing "Every Client Voice Matters" invite card stays untouched.
 */
(function () {
    'use strict';

    var container = document.getElementById('testimonialsContainer');
    if (!container) return;

    var MAX_REVIEWS = 4;

    var DICT = {
        en: {
            see_all: 'See All Reviews',
            share: 'Share Your Review Now',
            anonymous: 'Valued Client',
            no_comment: 'Rated this service with stars.',
            svc_installation: 'Solar Station Installation',
            svc_maintenance: 'Solar Station Maintenance',
            svc_consultation: 'Technical Consultation',
            svc_supply: 'Equipment Supply',
            svc_training: 'Training Program',
            svc_other: 'Other'
        },
        ar: {
            see_all: 'عرض كل الآراء',
            share: 'شاركنا تقييمك الآن',
            anonymous: 'عميل كريم',
            no_comment: 'قيّم الخدمة بالنجوم.',
            svc_installation: 'تركيب محطات الطاقة الشمسية',
            svc_maintenance: 'صيانة محطات الطاقة الشمسية',
            svc_consultation: 'استشارات فنية وهندسية',
            svc_supply: 'توريد مهمات ومعدات',
            svc_training: 'برنامج تدريبي',
            svc_other: 'أخرى'
        }
    };

    var state = { reviews: null };

    function lang() {
        return document.documentElement.getAttribute('lang') === 'ar' ? 'ar' : 'en';
    }

    function t(key) {
        var d = DICT[lang()];
        return (d && d[key]) || DICT.en[key] || key;
    }

    function starsHtml(n) {
        var out = '';
        for (var i = 1; i <= 5; i += 1) {
            out += '<i class="fa-' + (i <= Math.round(n) ? 'solid' : 'regular') + ' fa-star"></i>';
        }
        return out;
    }

    function formatDate(iso) {
        if (!iso) return '';
        try {
            return new Date(iso).toLocaleDateString(lang() === 'ar' ? 'ar-EG' : 'en-GB', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (e) {
            return '';
        }
    }

    function render() {
        if (!state.reviews || state.reviews.length === 0) return; // keep invite card

        var list = state.reviews.slice(0, MAX_REVIEWS);
        container.innerHTML = '';

        list.forEach(function (rv) {
            var col = document.createElement('div');
            col.className = 'col-lg-3 col-md-6 mb-4';

            var card = document.createElement('article');
            card.className = 'testimonial-card';

            var top = document.createElement('div');
            var stars = document.createElement('div');
            stars.className = 'testimonial-stars';
            stars.innerHTML = starsHtml(rv.rating);
            var text = document.createElement('p');
            text.className = 'testimonial-review';
            text.setAttribute('dir', 'auto');
            text.textContent = rv.comment || t('no_comment');
            if (!rv.comment) text.classList.add('text-muted', 'fst-italic');
            top.appendChild(stars);
            top.appendChild(text);

            var meta = document.createElement('div');
            var name = document.createElement('div');
            name.className = 'testimonial-author-name';
            name.setAttribute('dir', 'auto');
            name.textContent = rv.name || t('anonymous');
            var service = document.createElement('div');
            service.className = 'testimonial-service-tag';
            service.textContent = t('svc_' + (rv.service || 'other'));
            var date = document.createElement('div');
            date.className = 'review-date';
            date.textContent = formatDate(rv.publishedAt || rv.createdAt);
            meta.appendChild(name);
            meta.appendChild(service);
            meta.appendChild(date);

            card.appendChild(top);
            card.appendChild(meta);
            col.appendChild(card);
            container.appendChild(col);
        });

        var actionsCol = document.createElement('div');
        actionsCol.className = 'col-12';
        var actions = document.createElement('div');
        actions.className = 'testimonials-actions';

        var seeAll = document.createElement('a');
        seeAll.className = 'btn btn-outline-custom px-4 py-2';
        seeAll.href = './reviews.html';
        seeAll.innerHTML = '<i class="fa-solid fa-star me-2"></i>';
        var seeAllSpan = document.createElement('span');
        seeAllSpan.textContent = t('see_all');
        seeAll.appendChild(seeAllSpan);

        var share = document.createElement('a');
        share.className = 'btn btn-primary-custom px-4 py-2';
        share.href = './reviews.html#write-review';
        share.innerHTML = '<i class="fa-solid fa-pen-to-square me-2"></i>';
        var shareSpan = document.createElement('span');
        shareSpan.textContent = t('share');
        share.appendChild(shareSpan);

        actions.appendChild(seeAll);
        actions.appendChild(share);
        actionsCol.appendChild(actions);
        container.appendChild(actionsCol);
    }

    fetch('/api/reviews', { headers: { Accept: 'application/json' } })
        .then(function (res) {
            if (!res.ok) throw new Error('status ' + res.status);
            return res.json();
        })
        .then(function (data) {
            state.reviews = Array.isArray(data.reviews) ? data.reviews : [];
            render();
        })
        .catch(function () {
            /* keep the invite card on any error */
        });

    new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i += 1) {
            if (mutations[i].attributeName === 'lang') {
                render();
                return;
            }
        }
    }).observe(document.documentElement, { attributes: true });
})();
