// Źródła list domen do zablokowania (CERT Polska + listy z projektu StevenBlack/hosts).
const DOMAIN_LIST_URLS = [
    'https://hole.cert.pl/domains/v2/domains.txt',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/Badd-Boyz-Hosts/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/KADhosts/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/StevenBlack/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/URLHaus/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/UncheckyAds/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/adaway.org/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/add.2o7Net/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/add.Dead/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/add.Risk/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/add.Spam/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/hostsVN/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/minecraft-hosts/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/mvps.org/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/someonewhocares.org/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/tiuxo/hosts',
    'https://raw.githubusercontent.com/StevenBlack/hosts/refs/heads/master/data/yoyo.org/hosts'
];

// Wpisy występujące w plikach hosts, których NIE wolno blokować (m.in. localhost).
const EXCLUDED_HOSTS = new Set([
    'localhost',
    'localhost.localdomain',
    'local',
    'broadcasthost',
    'ip6-localhost',
    'ip6-loopback',
    'ip6-localnet',
    'ip6-mcastprefix',
    'ip6-allnodes',
    'ip6-allrouters',
    'ip6-allhosts',
    '0.0.0.0',
    '127.0.0.1',
    '255.255.255.255',
    '::1'
]);

// Poprawna nazwa domeny (z TLD). Odrzuca adresy IP, symbole wieloznaczne i błędne wpisy.
const DOMAIN_REGEX = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// Domeny dzielimy na porcje – jedna reguła declarativeNetRequest może zawierać wiele domen.
const DOMAINS_PER_RULE = 1000;

const REFRESH_ALARM_NAME = 'refresh-blocklist';
const REFRESH_PERIOD_MINUTES = 24 * 60;

function isBlockableDomain(domain) {
    if (!domain || EXCLUDED_HOSTS.has(domain)) {
        return false;
    }
    return DOMAIN_REGEX.test(domain);
}

// Parsuje zarówno format pliku hosts ("0.0.0.0 domena"), jak i zwykłą listę domen.
function parseDomains(text) {
    const domains = [];
    for (const rawLine of text.split('\n')) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) {
            continue;
        }
        const parts = line.split(/\s+/);
        const candidate = (parts.length > 1 ? parts[1] : parts[0]).trim().toLowerCase();
        if (isBlockableDomain(candidate)) {
            domains.push(candidate);
        }
    }
    return domains;
}

async function fetchBlockedDomains() {
    const results = await Promise.allSettled(
        DOMAIN_LIST_URLS.map(async (url) => {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} dla ${url}`);
            }
            return parseDomains(await response.text());
        })
    );

    const uniqueDomains = new Set();
    for (const result of results) {
        if (result.status === 'fulfilled') {
            for (const domain of result.value) {
                uniqueDomains.add(domain);
            }
        } else {
            console.warn('Nie udało się pobrać listy domen:', result.reason);
        }
    }
    return [...uniqueDomains];
}

function buildRedirectRules(domains) {
    const rules = [];
    let ruleId = 1;
    for (let i = 0; i < domains.length; i += DOMAINS_PER_RULE) {
        const chunk = domains.slice(i, i + DOMAINS_PER_RULE);
        rules.push({
            id: ruleId++,
            priority: 1,
            action: {
                type: 'redirect',
                redirect: { extensionPath: '/popup.html' }
            },
            condition: {
                // requestDomains dopasowuje dokładną domenę oraz jej subdomeny,
                // dzięki czemu "evil.com" nie zablokuje "notevil.com".
                requestDomains: chunk,
                resourceTypes: ['main_frame']
            }
        });
    }
    return rules;
}

async function updateBlockingRules() {
    const domains = await fetchBlockedDomains();
    if (domains.length === 0) {
        console.warn('Lista zablokowanych domen jest pusta – pomijam aktualizację reguł.');
        return;
    }

    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existingRules.map((rule) => rule.id);
    const addRules = buildRedirectRules(domains);

    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
    console.log(
        `Zaktualizowano blokadę: ${domains.length} domen w ${addRules.length} regułach.`
    );
}

chrome.runtime.onInstalled.addListener(() => {
    updateBlockingRules();
    chrome.alarms.create(REFRESH_ALARM_NAME, { periodInMinutes: REFRESH_PERIOD_MINUTES });
});

chrome.runtime.onStartup.addListener(() => {
    updateBlockingRules();
});

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === REFRESH_ALARM_NAME) {
        updateBlockingRules();
    }
});
