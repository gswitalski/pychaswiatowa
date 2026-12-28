const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isLocalBrowserHost(hostname: string): boolean {
    const host = hostname.trim().toLowerCase();
    if (!host) {
        return false;
    }
    if (LOCAL_HOSTNAMES.has(host)) {
        return true;
    }
    return isPrivateIpv4(host);
}

export function resolveBrowserTabTitlePrefix(hostname: string, staging: boolean): string {
    if (isLocalBrowserHost(hostname)) {
        return 'L - ';
    }
    if (staging === true) {
        return 'S - ';
    }
    return '';
}

function isPrivateIpv4(host: string): boolean {
    const parts = host.split('.');
    if (parts.length !== 4) {
        return false;
    }

    const octets = parts.map((part) => {
        if (!/^\d{1,3}$/.test(part)) {
            return Number.NaN;
        }
        return Number(part);
    });
    if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
        return false;
    }

    const [first, second] = octets;
    if (first === 10) {
        return true;
    }
    if (first === 172 && second >= 16 && second <= 31) {
        return true;
    }
    if (first === 192 && second === 168) {
        return true;
    }
    return false;
}
