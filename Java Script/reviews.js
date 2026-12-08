/**
 * iCell Systems - Reviews page
 * Language + theme share the same localStorage keys as the main site.
 * Reviews are loaded from /api/reviews (approved only). New reviews are posted
 * to the same endpoint and wait for admin approval.
 */
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const T = {
        en: {
            back_home: 'Back to Home',
            nav_home: 'Home',
            nav_about: 'About',
            nav_services: 'Services',
            nav_projects: 'Real Projects',
            nav_training: 'Training Programs',
            nav_why_us: 'Why Choose Us',
            nav_reviews: 'Reviews',
            nav_faq: 'FAQ',
            nav_contact: 'Contact',
            nav_quote_btn: 'Get Free Quote',
            rv_badge: 'Customer Reviews',
            rv_title: 'What Our Clients Say',
            rv_subtitle: 'Genuine reviews from clients of iCell Systems. Every review is checked by our team before it is published.',
            rv_form_badge: 'Share Your Experience',
            rv_form_title: 'Write a Review',
            rv_form_subtitle: 'We care about our customers, and your feedback is our top priority; please share your thoughts on your experience with us.',
            rv_name_lbl: 'Your Name',
            rv_name_ph: 'Enter your name',
            rv_service_lbl: 'Service Type *',
            rv_rating_lbl: 'Your Rating *',
            rv_comment_lbl: 'Your Review',
            rv_comment_ph: 'Tell us about your experience with our work...',
            rv_submit: 'Submit Review',
            svc_default: 'Select Service Type',
            svc_installation: 'Solar Station Installation',
            svc_maintenance: 'Solar Station Maintenance',
            svc_consultation: 'Technical Consultation',
            svc_supply: 'Equipment Supply',
            svc_training: 'Training Program',
            svc_other: 'Other',
            footer_copy: 'iCell Systems. All Rights Reserved.',
            rv_val_error: 'Please choose the service type and give a star rating.',
            rv_sending: 'Sending...',
            rv_sent_title: 'Thank you',
            rv_err_generic: 'We could not send your review right now. Please try again in a moment.',
            rv_err_rate: 'Too many submissions. Please wait a little and try again.',
            rv_err_comment: 'Please remove extra links from your review.',
            rv_loading: 'Loading reviews...',
            rv_empty_title: 'No reviews yet',
            rv_empty_desc: 'Be the first to share your experience with iCell Systems.',
            rv_load_error: 'Reviews could not be loaded right now. Please refresh the page in a moment.',
            rv_anonymous: 'Valued Client',
            rv_no_comment: 'Rated this service with stars.',
            rv_one: 'review',
            rv_many: 'reviews',
            rv_write_btn: 'Write a Review'
        },
        ar: {
            back_home: 'العودة للرئيسية',
            nav_home: 'الرئيسية',
            nav_about: 'من نحن',
            nav_services: 'خدماتنا',
            nav_projects: 'مشاريعنا',
            nav_training: 'الدورات التدريبية',
            nav_why_us: 'لماذا تختارنا',
            nav_reviews: 'آراء العملاء',
            nav_faq: 'الأسئلة الشائعة',
            nav_contact: 'تواصل معنا',
            nav_quote_btn: 'طلب عرض سعر مجاني',
            rv_badge: 'آراء العملاء',
            rv_title: 'ماذا يقول عملاؤنا',
            rv_subtitle: 'آراء حقيقية من عملاء iCell Systems. يراجع فريقنا كل رأي قبل نشره.',
            rv_form_badge: 'شاركنا تجربتك',
            rv_form_title: 'اكتب رأيك',
            rv_form_subtitle: 'نحن نهتم بعملائنا، ورأيك في بؤرة اهتمامنا، فضلًا اكتب لنا رأيك في التعامل معنا.',
            rv_name_lbl: 'اسمك',
            rv_name_ph: 'أدخل اسمك',
            rv_service_lbl: 'نوع الخدمة *',
            rv_rating_lbl: 'تقييمك *',
            rv_comment_lbl: 'رأيك في العمل',
            rv_comment_ph: 'احكِ لنا عن تجربتك مع عملنا...',
            rv_submit: 'إرسال الرأي',
            svc_default: 'اختر نوع الخدمة',
            svc_installation: 'تركيب محطات الطاقة الشمسية',
            svc_maintenance: 'صيانة محطات الطاقة الشمسية',
            svc_consultation: 'استشارات فنية وهندسية',
            svc_supply: 'توريد مهمات ومعدات',
            svc_training: 'برنامج تدريبي',
            svc_other: 'أخرى',
            footer_copy: 'iCell Systems. جميع الحقوق محفوظة.',
            rv_val_error: 'يرجى اختيار نوع الخدمة وتحديد التقييم بالنجوم.',
            rv_sending: 'جاري الإرسال...',
            rv_sent_title: 'شكراً لك',
            rv_err_generic: 'تعذر إرسال رأيك الآن. حاول مرة أخرى بعد قليل.',
            rv_err_rate: 'محاولات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
            rv_err_comment: 'يرجى حذف الروابط الزائدة من رأيك.',
            rv_loading: 'جاري تحميل الآراء...',
            rv_empty_title: 'لا توجد آراء بعد',
            rv_empty_desc: 'كن أول من يشاركنا تجربته مع iCell Systems.',
            rv_load_error: 'تعذر تحميل الآراء الآن. يرجى تحديث الصفحة بعد قليل.',
            rv_anonymous: 'عميل كريم',
            rv_no_comment: 'قيّم الخدمة بالنجوم.',
            rv_one: 'رأي',
            rv_many: 'آراء',
            rv_write_btn: 'اكتب رأيك'
        }
    };

    let lang = localStorage.getItem('icell_lang') || 'en';
    let theme = localStorage.getItem('icell_theme') ||
        (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    let state = { status: 'loading', reviews: [], summary: null };

    const $ = (id) => document.getElementById(id);
    const t = (key) => (T[lang] && T[lang][key]) || T.en[key] || key;

    function applyLanguage() {
        document.documentElement.setAttribute('lang', lang);
        document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
        document.querySelectorAll('.lang-label').forEach((el) => { el.textContent = lang === 'ar' ? 'English' : 'العربية'; });
        document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')); });
        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
        renderReviews();
    }

    function applyTheme() {
        document.documentElement.setAttribute('data-theme', theme);
        document.querySelectorAll('#themeToggleBtn i, #themeToggleBtnMobile i').forEach((icon) => {
            icon.className = theme === 'dark' ? 'fa-solid fa-sun text-warning' : 'fa-solid fa-moon';
        });
    }

    ['langToggleBtn', 'langToggleBtnMobile'].forEach((id) => {
        const btn = $(id);
        if (btn) btn.addEventListener('click', () => {
            lang = lang === 'en' ? 'ar' : 'en';
            localStorage.setItem('icell_lang', lang);
            applyLanguage();
        });
    });
    ['themeToggleBtn', 'themeToggleBtnMobile'].forEach((id) => {
        const btn = $(id);
        if (btn) btn.addEventListener('click', () => {
            theme = theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('icell_theme', theme);
            applyTheme();
        });
    });
    $('currentYear').textContent = new Date().getFullYear();

    /* ------------------------------------------------------------- stars --- */
    const starBtns = Array.from(document.querySelectorAll('#rvStars .star-btn'));
    const ratingInput = $('rvRating');
    const badge = $('rvBadge');

    function paintStars(value) {
        starBtns.forEach((btn) => {
            const n = parseInt(btn.getAttribute('data-star'), 10);
            const icon = btn.querySelector('i');
            btn.classList.toggle('active', n <= value);
            icon.classList.toggle('fa-solid', n <= value);
            icon.classList.toggle('fa-regular', n > value);
        });
        badge.textContent = value > 0 ? value + '/5 ★' : '0/5';
        badge.classList.toggle('bg-success', value > 0);
        badge.classList.toggle('text-white', value > 0);
        badge.classList.toggle('bg-warning', value === 0);
        badge.classList.toggle('text-dark', value === 0);
    }
    starBtns.forEach((btn) => {
        const n = parseInt(btn.getAttribute('data-star'), 10);
        btn.addEventListener('click', () => {
            ratingInput.value = String(n);
            $('rvRatingBox').classList.remove('has-error');
            paintStars(n);
        });
        btn.addEventListener('mouseenter', () => paintStars(n));
        btn.addEventListener('mouseleave', () => paintStars(parseInt(ratingInput.value, 10) || 0));
    });

    /* ------------------------------------------------------------ render --- */
    function starsHtml(n) {
        let out = '';
        for (let i = 1; i <= 5; i++) out += '<i class="fa-' + (i <= Math.round(n) ? 'solid' : 'regular') + ' fa-star"></i>';
        return out;
    }

    function formatDate(iso) {
        if (!iso) return '';
        try {
            return new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
        } catch (err) { return ''; }
    }

    function renderReviews() {
        const list = $('reviewsList');
        const summaryEl = $('reviewsSummary');
        summaryEl.classList.add('d-none');
        list.innerHTML = '';

        if (state.status === 'loading') {
            for (let i = 0; i < 3; i++) {
                const col = document.createElement('div');
                col.className = 'col-lg-4 col-md-6 mb-4';
                col.innerHTML = '<div class="rv-skeleton"></div>';
                list.appendChild(col);
            }
            const msg = document.createElement('div');
            msg.className = 'col-12 reviews-loading';
            msg.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>';
            msg.appendChild(document.createTextNode(t('rv_loading')));
            list.appendChild(msg);
            return;
        }

        if (state.status === 'error') {
            const col = document.createElement('div');
            col.className = 'col-12 reviews-empty';
            col.textContent = t('rv_load_error');
            list.appendChild(col);
            return;
        }

        if (state.reviews.length === 0) {
            const col = document.createElement('div');
            col.className = 'col-lg-8 col-md-10';
            col.innerHTML = '<div class="testimonial-invite-card text-center p-4 p-md-5"><div class="invite-icon-wrap mb-3 mx-auto"><i class="fa-solid fa-comments"></i></div><h4 class="fw-bold mb-3"></h4><p class="text-muted mb-4 mx-auto max-w-600"></p><a href="#write-review" class="btn btn-primary-custom px-4 py-2"><i class="fa-solid fa-pen-to-square me-2"></i><span></span></a></div>';
            col.querySelector('h4').textContent = t('rv_empty_title');
            col.querySelector('p').textContent = t('rv_empty_desc');
            col.querySelector('a span').textContent = t('rv_write_btn');
            list.appendChild(col);
            return;
        }

        const s = state.summary;
        if (s && s.count > 0) {
            summaryEl.classList.remove('d-none');
            summaryEl.innerHTML = '<span class="testimonial-stars">' + starsHtml(s.average) + '</span>';
            const label = document.createElement('span');
            label.className = 'fw-bold';
            label.textContent = s.average.toFixed(1) + ' / 5 · ' + s.count + ' ' + (s.count === 1 ? t('rv_one') : t('rv_many'));
            summaryEl.appendChild(label);
        }

        state.reviews.forEach((review) => {
            const col = document.createElement('div');
            col.className = 'col-lg-4 col-md-6 mb-4';
            const card = document.createElement('article');
            card.className = 'testimonial-card';

            const top = document.createElement('div');
            const stars = document.createElement('div');
            stars.className = 'testimonial-stars';
            stars.innerHTML = starsHtml(review.rating);
            const text = document.createElement('p');
            text.className = 'testimonial-review';
            text.setAttribute('dir', 'auto');
            text.textContent = review.comment || t('rv_no_comment');
            if (!review.comment) text.classList.add('text-muted', 'fst-italic');
            top.appendChild(stars);
            top.appendChild(text);

            const author = document.createElement('div');
            const name = document.createElement('div');
            name.className = 'testimonial-author-name';
            name.setAttribute('dir', 'auto');
            name.textContent = review.name || t('rv_anonymous');
            const tag = document.createElement('div');
            tag.className = 'testimonial-service-tag';
            tag.textContent = t('svc_' + review.service);
            const date = document.createElement('div');
            date.className = 'review-date';
            date.textContent = formatDate(review.publishedAt || review.createdAt);
            author.appendChild(name);
            author.appendChild(tag);
            author.appendChild(date);

            card.appendChild(top);
            card.appendChild(author);
            col.appendChild(card);
            list.appendChild(col);
        });
    }

    async function loadReviews() {
        state = { status: 'loading', reviews: [], summary: null };
        renderReviews();
        try {
            const res = await fetch('/api/reviews', { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('status ' + res.status);
            const data = await res.json();
            state = { status: 'ready', reviews: Array.isArray(data.reviews) ? data.reviews : [], summary: data.summary || null };
        } catch (err) {
            state = { status: 'error', reviews: [], summary: null };
        }
        renderReviews();
    }

    /* -------------------------------------------------------------- form --- */
    const form = $('reviewForm');
    const alertBox = $('rvAlert');
    const submitBtn = $('rvSubmit');
    const openedAt = Date.now();

    function showAlert(kind, title, desc) {
        alertBox.className = 'form-feedback-alert alert alert-' + kind + ' mt-4 d-block';
        alertBox.innerHTML = '';
        const h = document.createElement('h6');
        h.className = 'alert-heading fw-bold mb-1';
        h.innerHTML = '<i class="fa-solid ' + (kind === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation') + ' me-2"></i>';
        h.appendChild(document.createTextNode(title));
        alertBox.appendChild(h);
        if (desc) {
            const p = document.createElement('p');
            p.className = 'mb-0 small';
            p.textContent = desc;
            alertBox.appendChild(p);
        }
        alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function setSubmitting(on) {
        submitBtn.disabled = on;
        submitBtn.innerHTML = on
            ? '<i class="fa-solid fa-spinner fa-spin me-2"></i><span></span>'
            : '<i class="fa-solid fa-paper-plane me-2"></i><span data-i18n="rv_submit"></span>';
        submitBtn.querySelector('span').textContent = t(on ? 'rv_sending' : 'rv_submit');
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const service = $('rvService').value;
        const rating = parseInt(ratingInput.value, 10) || 0;

        if (!service || !rating) {
            if (!rating) $('rvRatingBox').classList.add('has-error');
            showAlert('danger', t('rv_val_error'));
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch('/api/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: $('rvName').value,
                    service,
                    rating,
                    comment: $('rvComment').value,
                    lang,
                    website: $('rvWebsite').value,
                    elapsedMs: Date.now() - openedAt
                })
            });
            if (res.status === 201) {
                showAlert('success', t('rv_sent_title'));
                form.reset();
                ratingInput.value = '';
                paintStars(0);
            } else if (res.status === 429) {
                showAlert('warning', t('rv_err_rate'));
            } else {
                let data = null;
                try { data = await res.json(); } catch (err) { data = null; }
                showAlert('danger', t(data && data.fields && data.fields.includes('comment') ? 'rv_err_comment' : 'rv_err_generic'));
            }
        } catch (err) {
            showAlert('danger', t('rv_err_generic'));
        }
        setSubmitting(false);
    });

    applyTheme();
    applyLanguage();
    loadReviews();
});
