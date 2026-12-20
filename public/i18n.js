// ==========================================
// BREAD BROS - i18n (FR/EN)
// ==========================================

const LANG_KEY = 'breadbros_lang';

function getCurrentLang() {
    return localStorage.getItem(LANG_KEY) || 'fr';
}

function toggleLanguage() {
    const current = getCurrentLang();
    const next = current === 'fr' ? 'en' : 'fr';
    localStorage.setItem(LANG_KEY, next);
    applyLanguage(next);
}

function applyLanguage(lang) {
    document.querySelectorAll('[data-fr][data-en]').forEach(el => {
        const text = el.getAttribute(`data-${lang}`);
        if (text) el.textContent = text;
    });

    const label = document.getElementById('lang-label');
    const labelMobile = document.getElementById('lang-label-mobile');
    if (label) label.textContent = lang === 'fr' ? 'EN' : 'FR';
    if (labelMobile) labelMobile.textContent = lang === 'fr' ? 'EN' : 'FR';

    document.documentElement.lang = lang;
}

document.addEventListener('DOMContentLoaded', function () {
    applyLanguage(getCurrentLang());
});
