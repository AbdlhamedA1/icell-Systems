/* Anonymous visit counter: one request per page load, no cookies, no personal data. */
(function () {
    try {
        var page = document.documentElement.getAttribute('data-visit-page') || 'home';
        var today = new Date().toISOString().slice(0, 10);
        var first = false;
        try {
            if (localStorage.getItem('icell_seen') !== today) {
                localStorage.setItem('icell_seen', today);
                first = true;
            }
        } catch (e) { /* storage blocked: count the view only */ }
        fetch('/api/visit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ page: page, first: first }),
            keepalive: true
        }).catch(function () {});
    } catch (e) { /* never break the page */ }
})();
